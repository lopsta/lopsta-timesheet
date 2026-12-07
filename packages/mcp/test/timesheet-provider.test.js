import assert from 'node:assert/strict';
import test from 'node:test';
import { TimesheetProvider } from '../src/providers/timesheet-provider.js';

function fixtureAdapter() {
  const document = { META: { NAME: 'Kassebohm', TAKTUNG: 5 }, DATA: [{ ID: 'entry-1', DATUM: '2026-09-04', ANFANG: '2026-09-04T09:00', ENDE: '2026-09-04T09:12', DAUER: null, STUNDENSATZ: 300, SATZ: 1, BESCHREIBUNG: 'Pruefung' }] };
  return {
    async listTimesheets() { return [{ documentId: 'Kassebohm.json', fileName: 'Kassebohm.json' }]; },
    async readTimesheet(_folder, documentId) { if (documentId !== 'Kassebohm.json') throw new Error('DOCUMENT_NOT_FOUND'); return { document, lint: { issues: [] } }; },
    async openFolder(root) { return { root }; },
    selectEntries(value, filter) { return value.DATA.filter((entry) => (!filter.from || entry.DATUM >= filter.from) && (!filter.to || entry.DATUM <= filter.to)); },
    deriveEntryView(entry) { return { entry, actualMinutes: 12, billableMinutes: 15, amount: 75 }; },
    summarizeEntries(entries) { return { actualMinutes: entries.length * 12, billableMinutes: entries.length * 15, amount: entries.length * 75 }; },
    createHtmlExport() { return '<html>preview</html>'; },
    createPdfTemplate() { return '<html>print</html>'; },
  };
}

function provider(state) { return new TimesheetProvider({ getContext: async () => state, adapter: fixtureAdapter() }); }

test('TimesheetProvider only exposes read-only tools and calculates a query', async () => {
  const subject = provider({ licenseAccepted: true, context: { kind: 'library', folder: { root: 'C:\\authorised' } } });
  assert.deepEqual(subject.listTools().map((tool) => tool.name), ['timesheet_documents_list', 'timesheet_document_get', 'timesheet_entries_query', 'timesheet_export_preview']);
  const result = await subject.startCall('timesheet_entries_query', { documentId: 'Kassebohm.json', from: '2026-09-01', to: '2026-09-30' }).promise;
  assert.equal(result.summary.billableMinutes, 15);
  assert.equal(result.entries[0].amount, 75);
});

test('TimesheetProvider denies unaccepted licenses, paths, and other documents in a file context', async () => {
  await assert.rejects(provider({ licenseAccepted: false, context: { kind: 'library', folder: { root: 'C:\\authorised' } } }).startCall('timesheet_documents_list', {}).promise, { code: 'LICENSE_NOT_ACCEPTED' });
  await assert.rejects(provider({ licenseAccepted: true, context: { kind: 'file', folder: { root: 'C:\\authorised' }, documentId: 'Kassebohm.json' } }).startCall('timesheet_document_get', { documentId: '../outside.json' }).promise, { code: 'TIMESHEET_DOCUMENT_ID_INVALID' });
  await assert.rejects(provider({ licenseAccepted: true, context: { kind: 'file', folder: { root: 'C:\\authorised' }, documentId: 'Kassebohm.json' } }).startCall('timesheet_document_get', { documentId: 'other.json' }).promise, { code: 'TIMESHEET_CONTEXT_FILE_ONLY' });
});
