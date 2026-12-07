import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import * as d from '@lopsta/timesheet';
import * as files from '@lopsta/timesheet/node';
import {createLopstaGuid,isLopstaGuid} from '@lopsta/lopsta-guid';
import {LicenseService} from '../../electron/services/license-service.js';
import {SettingsService} from '../../electron/services/settings-service.js';
import {contracts} from '../../electron/ipc/contracts.js';
const entry={ID:createLopstaGuid(),DATUM:'2026-09-06',ANFANG:'',ENDE:'',DAUER:'01:30',STUNDENSATZ:312,SATZ:1,BESCHREIBUNG:'Zeile 1\nZeile 2'};
const meta={NAME:'Test',TAKTUNG:5,STUNDENSATZ:312};
test('Minute and date inputs are exact, including durations above 24 hours',()=>{
 for(const [input,min] of [['01:30',90],['95',95],['00:00',0],['123:59',7439]])assert.equal(d.parseDuration(input),min);
 for(const input of ['1,5','1.5','01:60','-1','null','',null])assert.equal(d.parseDuration(input),null);
 assert.equal(d.formatDuration(95),'01:35');assert.equal(d.formatDuration(1500),'25:00');
 for(const input of ['2026-09-06','06.09.2026','20260906'])assert.equal(d.parseDate(input),'2026-09-06');
 for(const input of ['20260230','31.04.2026','2026-13-01'])assert.equal(d.parseDate(input),null);
 const normalized=d.canonicalizeEntry({...entry,DATUM:'20260906',ANFANG:'23:00',ENDE:'07.09.2026T01:00',DAUER:''});
 assert.equal(normalized.ANFANG,'2026-09-06T23:00');assert.equal(normalized.ENDE,'2026-09-07T01:00');
 assert.equal(d.deriveEntryView(normalized,meta).actualMinutes,120);
});
test('Every entry is rounded up independently and source stays unchanged',()=>{
 for(const [min,billed] of [[1,5],[3,5],[4,5],[6,10],[8,10],[11,15],[14,15],[18,20]]) {
  const source={...entry,DAUER:d.formatDuration(min)},before=structuredClone(source);
  assert.equal(d.deriveEntryView(source,meta).billableMinutes,billed);
  assert.deepEqual(source,before);
 }
 const source={META:meta,DATA:[{...entry,DAUER:'00:01'},{...entry,ID:createLopstaGuid(),DAUER:'00:01'}]},before=structuredClone(source);
 const view=d.createExportView({document:source});
 assert.equal(view.summary.actualMinutes,2);assert.equal(view.summary.billableMinutes,10);
 assert.equal(view.summary.amountDisplay,'52.00');assert.deepEqual(source,before);
});
test('Amounts reject grouping, round half up and display German cents',()=>{
 for(const input of ['312','312,00','312.00'])assert.equal(d.parseAmount(input),312);
 for(const input of ['1.012,00','2,345.50','1e3','0x10','-1',''])assert.equal(d.parseAmount(input),null);
 assert.equal(d.parseAmount('1.005'),1.01);assert.equal(d.parseAmount('1.004'),1);
 assert.equal(d.formatAmount('1246.76'),'1.246,76');
 assert.equal(d.deriveEntryView({...entry,STUNDENSATZ:0.03,DAUER:'00:10'},{...meta,TAKTUNG:1}).amountDisplay,'0.01');
 assert.equal(d.deriveEntryView({...entry,STUNDENSATZ:0.024,DAUER:'00:10'},{...meta,TAKTUNG:1}).amountDisplay,'0.00');
});
test('Structured exports match localized cells and XML escapes content',()=>{
 const view=d.createExportView({document:{META:{...meta,TEXT:'**Notiz** < &'},DATA:[{...entry,ANFANG:'2026-09-06T23:00',ENDE:'2026-09-07T01:00',DAUER:''}]}});
 const {headers,rows}=d.exportCells(view);
 assert.deepEqual(rows[0].slice(0,4),['06.09.2026','23:00','01:00','02:00']);
 const data=JSON.parse(d.createJsonExport(view));
 for(let i=0;i<headers.length;i++)assert.equal(data.Eintraege[0][headers[i]],rows[0][i]);
 const xml=d.createXmlExport(view);assert.ok(xml.includes('<Honorar>624,00</Honorar>'));assert.ok(xml.includes('&lt; &amp;'));assert.ok(xml.includes('<Gesamtdauer>02:00</Gesamtdauer>'));
});
test('New IDs are generated; files retain actual duration; names follow filenames',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lopsta-new-contract-'));
 try{
  const ctx=await files.openFolder(dir);
  let created=await files.createTimesheet(ctx,{name:'Prüfung',startDate:'2026-09-06'});
  assert.ok(isLopstaGuid(created.document.META.ID));assert.ok(d.parseTimestamp(created.document.META.ZEITRAUM.ANFANG).canonicalValue);
  assert.equal(created.document.META.NAME,created.filename.slice(0,-5));
  created=await files.saveTimesheet(ctx,{documentId:created.documentId,expectedRevision:created.revision,document:{...created.document,DATA:[{...entry,DAUER:'14',ANFANG:'09:00',ENDE:'',DATUM:'06092026'}]}});
  // Invalid date input is preserved for repair; supported compact input is YYYYMMDD.
  const changed={...created.document,DATA:[{...entry,DAUER:'14',DATUM:'20260906',ANFANG:'09:00'}]};
  const saved=await files.saveTimesheet(ctx,{documentId:created.documentId,expectedRevision:created.revision,document:changed});
  assert.equal(saved.document.DATA[0].DAUER,'00:14');assert.equal(saved.document.DATA[0].ANFANG,'2026-09-06T09:00');
  for(const format of ['json','xml'])await files.createExport(ctx,{documentId:created.documentId,format,target:path.join(dir,'output.'+format)});
  const disk=JSON.parse(await fs.readFile(path.join(dir,created.filename),'utf8'));assert.equal(disk.DATA[0].DAUER,'00:14');assert.equal(disk.DATA[0].ENDE,'');
  assert.equal(disk.META.NAME,created.filename.slice(0,-5));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('All four consents are mandatory in IPC and persisted license gate',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lopsta-license-four-'));
 try{
  const service=new LicenseService(new SettingsService(dir));await service.initialize(path.resolve('assets/LICENSE.md'));
  for(const conditions of [true,[],[true,true,true],[true,true,false,true]]){assert.equal(contracts['license.accept'].validateRequest({conditions}),false);await assert.rejects(service.accept(conditions));}
  assert.equal((await service.status()).gate.accepted,false);
  assert.equal((await service.accept([true,true,true,true])).gate.accepted,true);
  const restarted=new LicenseService(new SettingsService(dir));await restarted.initialize(path.resolve('assets/LICENSE.md'));
  assert.equal((await restarted.status()).gate.accepted,true);
  assert.equal((await restarted.revoke()).gate.accepted,false);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
