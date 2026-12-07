import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '@lopsta/timesheet';
import {contracts} from '../../electron/ipc/contracts.js';

const entry=(ID,DATUM,ANFANG)=>({ID,DATUM,ANFANG,ENDE:'',DAUER:'00:30',STUNDENSATZ:120,SATZ:1,BESCHREIBUNG:'SORT_ENTRY_'+ID+'_END'});
const entries=[entry('late','2026-10-01','12:00'),entry('early','2025-12-31','16:00'),entry('morning','2026-10-01','08:00'),entry('tie','2026-10-01','2026-10-01T08:00')];
const meta={NAME:'Sortierung',STUNDENSATZ:120,TAKTUNG:5,MANDAT:'Mandant',REGNR:'26-0001',ZEITRAUM:{ANFANG:'2026-09-01T18:36',ENDE:'2026-09-06T23:35'},TEXT:'Abschlusstext < &\nZweite Zeile'};

test('Date search matches only DATUM in supported date formats and partial dates',()=>{
  const value={...entry('some-id','2026-09-06','10:00'),BESCHREIBUNG:'2025-01-01',STUNDENSATZ:120};
  for(const query of ['','  ','06.09.2026','2026-09-06','20260906','09.2026','2026-09','06.09',' 06.09.2026 '])assert.equal(d.matchesEntryDate(value,query),true,query);
  for(const query of ['2025-01-01','10:00','some-id','120','2026-09-07'])assert.equal(d.matchesEntryDate(value,query),false,query);
  assert.equal(d.matchesEntryDate(null,'2026'),false);
});

test('Only the interactive preview has a date sorting button; exports stay static',()=>{
  const view=d.createExportView({document:{META:meta,DATA:entries}});
  const preview=d.createHtmlExport(view,{sortDirection:'desc'});
  assert.ok(preview.includes('aria-sort="descending"'));
  assert.ok(preview.includes('aria-label="Datum: aufsteigend sortieren"'));
  assert.ok(!preview.includes('<script'));
  assert.ok(!d.createHtmlExport(view).includes('<button'));
  assert.ok(!d.createPdfTemplate(view).includes('<button'));
});

test('Chronological order uses calendar dates and times, preserves ties and source indices',()=>{
  const before=structuredClone(entries);
  assert.deepEqual(d.sortEntryItems(entries).map(({i})=>i),[1,2,3,0]);
  assert.deepEqual(d.sortEntries(entries).map(e=>e.ID),['early','morning','tie','late']);
  assert.deepEqual(d.sortEntries(entries,'desc').map(e=>e.ID),['late','morning','tie','early']);
  assert.deepEqual(entries,before);
  const target=d.sortEntryItems(entries,'desc')[1];
  assert.equal(entries[target.i],entries[2]);
  assert.throws(()=>d.sortEntries(entries,'unexpected'),{code:'SORT_DIRECTION_INVALID'});
});

test('Missing times stay last within a day; invalid dates stay last; derived starts are sortable',()=>{
  const list=[entry('missing','2026-09-06',''),entry('invalid','bad',''),entry('nine','2026-09-06','09:00'),{...entry('derived','2026-09-06',''),ENDE:'2026-09-06T08:30'}];
  assert.deepEqual(d.sortEntries(list).map(e=>e.ID),['derived','nine','missing','invalid']);
  assert.deepEqual(d.sortEntries(list,'desc').map(e=>e.ID),['nine','derived','missing','invalid']);
  assert.doesNotThrow(()=>d.sortEntries([null,1,{},...list]));
});

test('All export generators share filtered chronological ordering without mutating DATA',async()=>{
  const document={META:meta,DATA:entries},before=structuredClone(document);
  for(const sortDirection of ['asc','desc']){
    const view=d.createExportView({document,sortDirection,filter:{from:'2026-01-01'}});
    const expected=sortDirection==='asc'?['morning','tie','late']:['late','morning','tie'];
    assert.deepEqual(view.rows.map(v=>v.entry.ID),expected);
    assert.deepEqual(JSON.parse(d.createJsonExport(view)).Eintraege.map(e=>e.ID),expected);
    const markers=expected.map(id=>'SORT_ENTRY_'+id+'_END');
    for(const text of [d.createHtmlExport(view),d.createPdfTemplate(view),d.createXmlExport(view)])
      assert.ok(text.indexOf(markers[0])<text.indexOf(markers[1])&&text.indexOf(markers[1])<text.indexOf(markers[2]));
    const {default:JSZip}=await import('jszip');
    const zip=await JSZip.loadAsync(await d.createDocxExport(view));
    const xml=await zip.file('word/document.xml').async('string');
    assert.ok(xml.indexOf(markers[0])<xml.indexOf(markers[1])&&xml.indexOf(markers[1])<xml.indexOf(markers[2]));
    for(const output of [d.createHtmlExport(view),d.createPdfTemplate(view),xml]){
      assert.ok(output.includes('Timesheet'));
      assert.ok(!output.includes('Sortierung'));
      assert.ok(output.includes('Referenznummer: 26-0001'));
      assert.ok(output.includes('Bearbeitungszeitraum: 01.09.2026 – 06.09.2026'));
      assert.ok(output.includes('Honorar €'));
      assert.ok(output.indexOf('Honorar insgesamt')<output.indexOf('Abschlusstext &lt; &amp;'));
      for(const removed of ['Auswertung:','Dauer je Eintrag nach Taktung','nicht berechenbare Einträge','18:36','23:35'])assert.ok(!output.includes(removed),removed);
    }
    const structured=JSON.parse(d.createJsonExport(view));
    assert.deepEqual(structured.Bearbeitungszeitraum,{Anfang:'01.09.2026',Ende:'06.09.2026'});
    assert.equal(Object.hasOwn(structured,'Auswertung'),false);
    assert.ok(d.createXmlExport(view).indexOf('</Ergebnis>')<d.createXmlExport(view).indexOf('<TEXT>'));
  }
  assert.deepEqual(document,before);
});

test('Export IPC accepts both directions and retains compatibility when omitted',()=>{
  const request={documentId:'d-00000000-0000-0000-0000-000000000000',format:'json',filter:{},columns:{}};
  const validate=contracts['timesheet.export.create'].validateRequest;
  assert.equal(validate(request),true);
  for(const sortDirection of ['asc','desc'])assert.equal(validate({...request,sortDirection}),true);
  assert.equal(validate({...request,sortDirection:'invalid'}),false);
});
