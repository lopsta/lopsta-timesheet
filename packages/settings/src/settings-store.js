import fs from 'node:fs/promises';
import path from 'node:path';
import { JsonSchemaValidator } from './json-schema-validator.js';
import { assertSafeStorageId } from './path-provider.js';
import { atomicCopyFile, atomicWriteJson, ensurePrivateDir, exists } from './storage.js';
import { withFileLock } from './lock.js';
import { assertJsonSafe, cloneJson, deepEqual, deepMerge, deleteAtPath, getAtPath, isPlainObject, setAtPath } from './json.js';
import {
  SettingsCorruptError, SettingsRevisionConflictError, SettingsScopeError,
  SettingsUnsupportedVersionError, SettingsValidationError,
} from './errors.js';

const FORMAT = 'lopsta-settings';
const FORMAT_VERSION = 1;

function normalizeValidatorResult(result) {
  if (result === true) return { valid: true, errors: [] };
  if (result && typeof result === 'object' && result.valid === true) return { valid: true, errors: result.errors ?? [] };
  if (result === false) return { valid: false, errors: [] };
  if (result && typeof result === 'object' && result.valid === false) return { valid: false, errors: result.errors ?? [] };
  return { valid: false, errors: [{ path: '', keyword: 'validator', message: 'Validator did not explicitly approve the value.' }] };
}

export class SettingsStore {
  #root; #scopes = new Map(); #validator; #backup; #lockOptions; #clock;
  constructor({ pathProvider, rootDir, scopes = {}, validator = null, backup = true, lock = {}, clock = () => new Date() } = {}) {
    const resolvedRoot = rootDir ?? pathProvider?.settingsRoot?.();
    if (!resolvedRoot || !path.isAbsolute(resolvedRoot)) throw new TypeError('SettingsStore requires an absolute rootDir or pathProvider.');
    this.#root = path.resolve(resolvedRoot); this.#validator = validator ?? new JsonSchemaValidator(); this.#backup = backup !== false; this.#lockOptions = lock; this.#clock = clock;
    for (const [scope, definition] of Object.entries(scopes)) this.registerScope(scope, definition);
  }
  get rootDir() { return this.#root; }
  registerScope(scope, { schema, schemaVersion = 1, defaults = {} } = {}) {
    assertSafeStorageId(scope, 'scope');
    if (!schema || typeof schema !== 'object' || Array.isArray(schema) || typeof schema.$id !== 'string') throw new TypeError(`Scope ${scope} requires a schema with $id.`);
    if (!Number.isInteger(schemaVersion) || schemaVersion < 1) throw new TypeError('schemaVersion must be an integer >= 1.');
    assertJsonSafe(defaults);
    if (typeof this.#validator.addSchema === 'function') this.#validator.addSchema(schema);
    const validation = this.#validate(schema, defaults);
    if (!validation.valid) throw new SettingsValidationError(`Defaults for scope ${scope} do not satisfy its schema.`, { errors: validation.errors, scope });
    this.#scopes.set(scope, Object.freeze({ scope, schema, schemaId: schema.$id, schemaVersion, defaults: cloneJson(defaults) })); return this;
  }
  listScopes() { return [...this.#scopes.keys()]; }
  async readScope(scope, options = {}) { return this.#read(scope, options); }
  async getValue(scope, settingPath, options = {}) { const record = await this.#read(scope, options); return { ...record, value: getAtPath(record.values, settingPath) }; }
  async setValue(scope, settingPath, value, options = {}) {
    assertJsonSafe(value);
    return this.#mutate(scope, options, (overrides) => { setAtPath(overrides, settingPath, value); });
  }
  async deleteValue(scope, settingPath, options = {}) { return this.#mutate(scope, options, (overrides) => { deleteAtPath(overrides, settingPath); }); }
  async patchScope(scope, patch, options = {}) {
    if (!isPlainObject(patch)) throw new TypeError('patch must be a plain object.'); assertJsonSafe(patch);
    return this.#mutate(scope, options, (overrides) => Object.assign(overrides, cloneJson(patch)));
  }
  async replaceScope(scope, values, options = {}) {
    if (!isPlainObject(values)) throw new TypeError('values must be a plain object.'); assertJsonSafe(values);
    return this.#mutate(scope, options, (_overrides, control) => { control.replace(cloneJson(values)); });
  }
  async resetScope(scope, options = {}) {
    const def = this.#definition(scope); const paths = this.#paths(scope, options.subjectId); await ensurePrivateDir(path.dirname(paths.file));
    return withFileLock(paths.lock, async () => {
      const current = await this.#readUnlocked(def, paths, options.subjectId);
      this.#assertRevision(scope, options.expectedRevision, current.revision);
      await fs.unlink(paths.file).catch((e)=>{ if (e.code !== 'ENOENT') throw e; });
      await fs.unlink(paths.backup).catch((e)=>{ if (e.code !== 'ENOENT') throw e; });
      return this.#record(def, options.subjectId, {}, 0, false, true);
    }, this.#lockOptions);
  }
  async readBackup(scope, options = {}) {
    const def = this.#definition(scope); const paths = this.#paths(scope, options.subjectId);
    if (!(await exists(paths.backup))) return null;
    const envelope = await this.#parseEnvelope(paths.backup, def, options.subjectId);
    return this.#record(def, options.subjectId, envelope.overrides, envelope.revision, true, false);
  }
  async #mutate(scope, options, mutator) {
    const def = this.#definition(scope); const paths = this.#paths(scope, options.subjectId); await ensurePrivateDir(path.dirname(paths.file));
    return withFileLock(paths.lock, async () => {
      const current = await this.#readUnlocked(def, paths, options.subjectId); this.#assertRevision(scope, options.expectedRevision, current.revision);
      let overrides = cloneJson(current.overrides); const control = { replace(value) { overrides = value; } }; mutator(overrides, control); assertJsonSafe(overrides);
      const effective = deepMerge(def.defaults, overrides); const validation = this.#validate(def.schema, effective);
      if (!validation.valid) throw new SettingsValidationError(`Settings for scope ${scope} do not satisfy the schema.`, { errors: validation.errors, scope });
      if (deepEqual(overrides, current.overrides)) return { ...current, changed: false };
      if (this.#backup && current.persisted) await atomicCopyFile(paths.file, paths.backup);
      const revision = current.revision + 1;
      const envelope = { format: FORMAT, formatVersion: FORMAT_VERSION, scope, subjectId: options.subjectId ?? null, schemaId: def.schemaId, schemaVersion: def.schemaVersion, revision, updatedAt: this.#clock().toISOString(), overrides };
      await atomicWriteJson(paths.file, envelope);
      return { ...this.#record(def, options.subjectId, overrides, revision, true, false), changed: true };
    }, this.#lockOptions);
  }
  async #read(scope, options) { const def = this.#definition(scope); const paths = this.#paths(scope, options.subjectId); return this.#readUnlocked(def, paths, options.subjectId); }
  async #readUnlocked(def, paths, subjectId) {
    if (!(await exists(paths.file))) return this.#record(def, subjectId, {}, 0, false, false);
    const envelope = await this.#parseEnvelope(paths.file, def, subjectId);
    return this.#record(def, subjectId, envelope.overrides, envelope.revision, true, false);
  }
  async #parseEnvelope(file, def, subjectId) {
    let envelope;
    try { envelope = JSON.parse(await fs.readFile(file, 'utf8')); }
    catch (cause) { throw new SettingsCorruptError('Settings file is not valid JSON.', { path: file, backupAvailable: await exists(`${file}.bak`), cause }); }
    try { assertJsonSafe(envelope); } catch (cause) { throw new SettingsCorruptError('Settings file is not JSON-safe.', { path: file, backupAvailable: await exists(`${file}.bak`), cause }); }
    if (!isPlainObject(envelope) || envelope.format !== FORMAT || envelope.formatVersion !== FORMAT_VERSION || envelope.scope !== def.scope || (envelope.subjectId ?? null) !== (subjectId ?? null) || envelope.schemaId !== def.schemaId || !Number.isInteger(envelope.revision) || envelope.revision < 1 || typeof envelope.updatedAt !== 'string' || !isPlainObject(envelope.overrides)) {
      throw new SettingsCorruptError('Settings envelope is structurally invalid.', { path: file, backupAvailable: await exists(`${file}.bak`) });
    }
    if (envelope.schemaVersion !== def.schemaVersion) throw new SettingsUnsupportedVersionError('Settings schema version is not supported.', { detectedVersion: envelope.schemaVersion, supportedVersion: def.schemaVersion, scope: def.scope });
    const effective = deepMerge(def.defaults, envelope.overrides); const validation = this.#validate(def.schema, effective);
    if (!validation.valid) throw new SettingsValidationError(`Persisted settings for scope ${def.scope} do not satisfy the schema.`, { errors: validation.errors, scope: def.scope });
    return envelope;
  }
  #record(def, subjectId, overrides, revision, persisted, reset) { return Object.freeze({ scope: def.scope, subjectId: subjectId ?? null, schemaId: def.schemaId, schemaVersion: def.schemaVersion, revision, persisted, reset, overrides: cloneJson(overrides), values: deepMerge(def.defaults, overrides) }); }
  #definition(scope) { const def = this.#scopes.get(scope); if (!def) throw new SettingsScopeError(`Unknown settings scope: ${scope}`, { scope }); return def; }
  #paths(scope, subjectId) {
    assertSafeStorageId(scope, 'scope');
    if (subjectId !== undefined && subjectId !== null) assertSafeStorageId(subjectId, 'subjectId');
    const dir = subjectId == null ? this.#root : path.join(this.#root, scope);
    const file = subjectId == null ? path.join(dir, `${scope}.settings.json`) : path.join(dir, `${subjectId}.settings.json`);
    return { file, backup: `${file}.bak`, lock: `${file}.lock` };
  }
  #assertRevision(scope, expected, actual) { if (expected !== undefined && expected !== actual) throw new SettingsRevisionConflictError('Settings revision conflict.', { expectedRevision: expected, actualRevision: actual, scope }); }
  #validate(schema, value) { try { return normalizeValidatorResult(this.#validator.validate ? this.#validator.validate(schema.$id ?? schema, value) : this.#validator(schema, value)); } catch (error) { if (error?.code === 'SETTINGS_SCHEMA_NOT_FOUND' && this.#validator.addSchema) { this.#validator.addSchema(schema); return normalizeValidatorResult(this.#validator.validate(schema.$id, value)); } throw error; } }
}

export function createSettingsStore(options) { return new SettingsStore(options); }
export const SETTINGS_FORMAT = FORMAT;
export const SETTINGS_FORMAT_VERSION = FORMAT_VERSION;
