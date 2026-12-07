import { createHash } from 'node:crypto';

function assertNonEmptyString(value, field) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${field} must be a non-empty string.`);
  }
}

export function createLicenseDefinition({ id, version, text } = {}) {
  assertNonEmptyString(id, 'id');
  assertNonEmptyString(version, 'version');
  assertNonEmptyString(text, 'text');
  return Object.freeze({
    id,
    version,
    text,
    contentHash: `sha256-${createHash('sha256').update(text, 'utf8').digest('hex')}`,
  });
}

export function assertLicenseDefinition(value) {
  const expected = createLicenseDefinition(value);
  if (value?.contentHash !== expected.contentHash) {
    throw new TypeError('contentHash does not match the license text.');
  }
  return expected;
}
