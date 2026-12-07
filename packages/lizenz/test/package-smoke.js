import assert from 'node:assert/strict';
import { createLicenseDefinition } from '../src/index.js';

assert.equal(createLicenseDefinition({ id: 'x', version: '1', text: 'x' }).id, 'x');
