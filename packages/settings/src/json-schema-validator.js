import { deepEqual } from './json.js';
import { SettingsError } from './errors.js';

const ANNOTATION_KEYWORDS = new Set([
  '$schema', '$id', 'title', 'description', 'default', 'examples', '$comment',
  'deprecated', 'readOnly', 'writeOnly',
]);
const SUPPORTED_KEYWORDS = new Set([
  ...ANNOTATION_KEYWORDS, '$ref', 'type', 'const', 'enum', 'required', 'properties',
  'additionalProperties', 'unevaluatedProperties', 'propertyNames', 'items',
  'minItems', 'maxItems', 'uniqueItems', 'minLength', 'maxLength', 'pattern', 'format',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf',
  'minProperties', 'maxProperties', 'allOf', 'anyOf', 'oneOf', 'not',
]);

function typeMatches(value, type) {
  switch (type) {
    case 'null': return value === null;
    case 'object': return value !== null && typeof value === 'object' && !Array.isArray(value);
    case 'array': return Array.isArray(value);
    case 'string': return typeof value === 'string';
    case 'number': return typeof value === 'number' && Number.isFinite(value);
    case 'integer': return Number.isInteger(value);
    case 'boolean': return typeof value === 'boolean';
    default: return false;
  }
}
function pointer(path, segment) { return `${path}/${String(segment).replaceAll('~', '~0').replaceAll('/', '~1')}`; }
function dateTime(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value)); }

export class JsonSchemaValidator {
  #schemas = new Map();
  constructor({ schemas = [] } = {}) { for (const schema of schemas) this.addSchema(schema); }
  addSchema(schema) {
    if (!schema || typeof schema !== 'object' || Array.isArray(schema) || typeof schema.$id !== 'string') {
      throw new SettingsError('Every registered schema must be an object with a string $id.', { code: 'SETTINGS_SCHEMA_ID_REQUIRED' });
    }
    this.#assertSupported(schema, schema.$id);
    const prior = this.#schemas.get(schema.$id);
    if (prior && !deepEqual(prior, schema)) throw new SettingsError(`Schema id conflict: ${schema.$id}`, { code: 'SETTINGS_SCHEMA_ID_CONFLICT' });
    this.#schemas.set(schema.$id, schema); return this;
  }
  validate(schemaOrId, value) {
    const schema = typeof schemaOrId === 'string' ? this.#schemas.get(schemaOrId) : schemaOrId;
    if (!schema) throw new SettingsError(`Unknown schema: ${schemaOrId}`, { code: 'SETTINGS_SCHEMA_NOT_FOUND' });
    const errors = []; this.#validateNode(schema, value, '', errors, new Set()); return { valid: errors.length === 0, errors };
  }
  #assertSupported(schema, location) {
    if (schema === true || schema === false) return;
    if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return;
    for (const key of Object.keys(schema)) {
      if (!SUPPORTED_KEYWORDS.has(key)) throw new SettingsError(`Unsupported JSON Schema keyword "${key}" at ${location}.`, { code: 'SETTINGS_SCHEMA_KEYWORD_UNSUPPORTED' });
    }
    if (schema.properties) for (const [name, child] of Object.entries(schema.properties)) this.#assertSupported(child, `${location}/properties/${name}`);
    for (const key of ['additionalProperties', 'unevaluatedProperties', 'propertyNames', 'items', 'not']) if (schema[key] && typeof schema[key] === 'object') this.#assertSupported(schema[key], `${location}/${key}`);
    for (const key of ['allOf', 'anyOf', 'oneOf']) if (Array.isArray(schema[key])) schema[key].forEach((child, i) => this.#assertSupported(child, `${location}/${key}/${i}`));
  }
  #resolve(ref) { const schema = this.#schemas.get(ref); if (!schema) throw new SettingsError(`Unresolved schema $ref: ${ref}`, { code: 'SETTINGS_SCHEMA_REF_UNRESOLVED' }); return schema; }
  #evaluated(schema, stack) {
    const keys = new Set(Object.keys(schema?.properties ?? {}));
    if (schema?.$ref && !stack.has(schema.$ref)) { const next = new Set(stack); next.add(schema.$ref); for (const key of this.#evaluated(this.#resolve(schema.$ref), next)) keys.add(key); }
    for (const child of schema?.allOf ?? []) for (const key of this.#evaluated(child, stack)) keys.add(key);
    return keys;
  }
  #validateNode(schema, value, path, errors, refs) {
    if (schema === true) return;
    if (schema === false) { errors.push({ path, keyword: 'falseSchema', message: 'Value is not allowed.' }); return; }
    if (!schema || typeof schema !== 'object') return;
    if (schema.$ref) { if (refs.has(schema.$ref)) throw new SettingsError(`Circular $ref is unsupported: ${schema.$ref}`, { code: 'SETTINGS_SCHEMA_REF_CIRCULAR' }); const next = new Set(refs); next.add(schema.$ref); this.#validateNode(this.#resolve(schema.$ref), value, path, errors, next); }
    for (const child of schema.allOf ?? []) this.#validateNode(child, value, path, errors, refs);
    if (schema.anyOf) { const count = schema.anyOf.filter((child) => { const local=[]; this.#validateNode(child,value,path,local,refs); return local.length===0; }).length; if (count < 1) errors.push({ path, keyword:'anyOf', message:'Value does not match any allowed schema.' }); }
    if (schema.oneOf) { const count = schema.oneOf.filter((child) => { const local=[]; this.#validateNode(child,value,path,local,refs); return local.length===0; }).length; if (count !== 1) errors.push({ path, keyword:'oneOf', message:`Value must match exactly one schema; matched ${count}.` }); }
    if (schema.not) { const local=[]; this.#validateNode(schema.not,value,path,local,refs); if (local.length===0) errors.push({ path, keyword:'not', message:'Value matches a forbidden schema.' }); }
    if (schema.type !== undefined) { const allowed = Array.isArray(schema.type) ? schema.type : [schema.type]; if (!allowed.some((type)=>typeMatches(value,type))) { errors.push({ path, keyword:'type', message:`Expected type ${allowed.join('|')}.` }); return; } }
    if (schema.const !== undefined && !deepEqual(value, schema.const)) errors.push({ path, keyword:'const', message:'Value differs from const.' });
    if (schema.enum && !schema.enum.some((entry)=>deepEqual(value,entry))) errors.push({ path, keyword:'enum', message:'Value is not in enum.' });
    if (typeof value === 'string') {
      if (schema.minLength !== undefined && [...value].length < schema.minLength) errors.push({ path, keyword:'minLength', message:'String is too short.' });
      if (schema.maxLength !== undefined && [...value].length > schema.maxLength) errors.push({ path, keyword:'maxLength', message:'String is too long.' });
      if (schema.pattern !== undefined && !(new RegExp(schema.pattern,'u')).test(value)) errors.push({ path, keyword:'pattern', message:'String does not match pattern.' });
      if (schema.format === 'date-time' && !dateTime(value)) errors.push({ path, keyword:'format', message:'String is not a valid date-time.' });
      if (schema.format && schema.format !== 'date-time') throw new SettingsError(`Unsupported format: ${schema.format}`, { code:'SETTINGS_SCHEMA_FORMAT_UNSUPPORTED' });
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      if (schema.minimum !== undefined && value < schema.minimum) errors.push({ path, keyword:'minimum', message:'Number is below minimum.' });
      if (schema.maximum !== undefined && value > schema.maximum) errors.push({ path, keyword:'maximum', message:'Number is above maximum.' });
      if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) errors.push({ path, keyword:'exclusiveMinimum', message:'Number is not above exclusive minimum.' });
      if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) errors.push({ path, keyword:'exclusiveMaximum', message:'Number is not below exclusive maximum.' });
      if (schema.multipleOf !== undefined && Math.abs(value/schema.multipleOf-Math.round(value/schema.multipleOf))>1e-12) errors.push({ path, keyword:'multipleOf', message:'Number is not a multipleOf value.' });
    }
    if (Array.isArray(value)) {
      if (schema.minItems !== undefined && value.length < schema.minItems) errors.push({ path, keyword:'minItems', message:'Array has too few items.' });
      if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push({ path, keyword:'maxItems', message:'Array has too many items.' });
      if (schema.uniqueItems && value.some((entry,i)=>value.slice(0,i).some((prior)=>deepEqual(entry,prior)))) errors.push({ path, keyword:'uniqueItems', message:'Array contains duplicate items.' });
      if (schema.items && typeof schema.items === 'object') value.forEach((entry,i)=>this.#validateNode(schema.items,entry,pointer(path,i),errors,refs));
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const keys = Object.keys(value);
      if (schema.minProperties !== undefined && keys.length < schema.minProperties) errors.push({ path, keyword:'minProperties', message:'Object has too few properties.' });
      if (schema.maxProperties !== undefined && keys.length > schema.maxProperties) errors.push({ path, keyword:'maxProperties', message:'Object has too many properties.' });
      for (const key of schema.required ?? []) if (!Object.hasOwn(value,key)) errors.push({ path:pointer(path,key), keyword:'required', message:'Required property is missing.' });
      if (schema.propertyNames) for (const key of keys) this.#validateNode(schema.propertyNames,key,pointer(path,key),errors,refs);
      const known = new Set(Object.keys(schema.properties ?? {}));
      if (schema.unevaluatedProperties !== undefined) for (const key of this.#evaluated(schema,new Set())) known.add(key);
      for (const [key, child] of Object.entries(schema.properties ?? {})) if (Object.hasOwn(value,key)) this.#validateNode(child,value[key],pointer(path,key),errors,refs);
      const extra = keys.filter((key)=>!known.has(key));
      const policy = schema.additionalProperties ?? schema.unevaluatedProperties;
      if (policy === false) for (const key of extra) errors.push({ path:pointer(path,key), keyword:schema.additionalProperties===false?'additionalProperties':'unevaluatedProperties', message:'Additional property is not allowed.' });
      else if (policy && typeof policy === 'object') for (const key of extra) this.#validateNode(policy,value[key],pointer(path,key),errors,refs);
    }
  }
}
