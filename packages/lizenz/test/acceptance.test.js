import assert from 'node:assert/strict';
import test from 'node:test';
import { acceptLicense, createInitialLicenseAcceptance, createLicenseDefinition, createLicenseGateDecision, isLicenseAccepted, markLicenseRead, revokeLicense } from '../src/index.js';

const clock = () => new Date('2026-09-04T10:00:00.000Z');
const license = createLicenseDefinition({ id: 'lopsta-timesheet-v002', version: 'v001', text: 'Terms.' });

test('a matching read and acceptance unlocks the license gate', () => {
  const read = markLicenseRead(license, createInitialLicenseAcceptance(), clock);
  const accepted = acceptLicense(license, read, clock);
  assert.equal(isLicenseAccepted(license, accepted), true);
  assert.deepEqual(createLicenseGateDecision(license, accepted), { accepted: true, reason: null });
});

test('a changed license and a revocation block use', () => {
  const accepted = acceptLicense(license, markLicenseRead(license, {}, clock), clock);
  assert.equal(createLicenseGateDecision(createLicenseDefinition({ ...license, version: 'v002' }), accepted).reason, 'LICENSE_CHANGED');
  assert.equal(createLicenseGateDecision(license, revokeLicense(accepted, clock)).reason, 'LICENSE_REVOKED');
});

test('acceptance requires a matching read record', () => {
  assert.throws(() => acceptLicense(license, createInitialLicenseAcceptance(), clock));
});
