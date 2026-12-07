import { assertLicenseDefinition } from './definition.js';

function toIso(clock) {
  const value = typeof clock === 'function' ? clock() : new Date();
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError('clock must return a valid date.');
  return date.toISOString();
}

function nullableString(value) {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function createInitialLicenseAcceptance() {
  return Object.freeze({ licenseId: null, licenseVersion: null, licenseContentHash: null, readAt: null, acceptedAt: null, revokedAt: null });
}

export function normalizeLicenseAcceptance(value) {
  return Object.freeze({
    licenseId: nullableString(value?.licenseId),
    licenseVersion: nullableString(value?.licenseVersion),
    licenseContentHash: nullableString(value?.licenseContentHash),
    readAt: nullableString(value?.readAt),
    acceptedAt: nullableString(value?.acceptedAt),
    revokedAt: nullableString(value?.revokedAt),
  });
}

function matches(definition, acceptance) {
  return acceptance.licenseId === definition.id
    && acceptance.licenseVersion === definition.version
    && acceptance.licenseContentHash === definition.contentHash;
}

export function markLicenseRead(definition, acceptance, clock) {
  const license = assertLicenseDefinition(definition);
  normalizeLicenseAcceptance(acceptance);
  return Object.freeze({ licenseId: license.id, licenseVersion: license.version, licenseContentHash: license.contentHash, readAt: toIso(clock), acceptedAt: null, revokedAt: null });
}

export function acceptLicense(definition, acceptance, clock) {
  const license = assertLicenseDefinition(definition);
  const current = normalizeLicenseAcceptance(acceptance);
  if (!matches(license, current) || current.readAt === null) {
    throw new TypeError('A matching license must be marked as read before acceptance.');
  }
  return Object.freeze({ ...current, acceptedAt: toIso(clock), revokedAt: null });
}

export function revokeLicense(acceptance, clock) {
  const current = normalizeLicenseAcceptance(acceptance);
  if (current.acceptedAt === null) return current;
  return Object.freeze({ ...current, revokedAt: toIso(clock) });
}

export function isLicenseAccepted(definition, acceptance) {
  const license = assertLicenseDefinition(definition);
  const current = normalizeLicenseAcceptance(acceptance);
  return matches(license, current) && current.readAt !== null && current.acceptedAt !== null && current.revokedAt === null;
}

export function createLicenseGateDecision(definition, acceptance) {
  const license = assertLicenseDefinition(definition);
  const current = normalizeLicenseAcceptance(acceptance);
  if (!matches(license, current)) return Object.freeze({ accepted: false, reason: current.licenseId === null ? 'LICENSE_NOT_READ' : 'LICENSE_CHANGED' });
  if (current.readAt === null) return Object.freeze({ accepted: false, reason: 'LICENSE_NOT_READ' });
  if (current.revokedAt !== null) return Object.freeze({ accepted: false, reason: 'LICENSE_REVOKED' });
  if (current.acceptedAt === null) return Object.freeze({ accepted: false, reason: 'LICENSE_NOT_ACCEPTED' });
  return Object.freeze({ accepted: true, reason: null });
}
