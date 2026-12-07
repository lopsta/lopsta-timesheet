import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import * as a from '@lopsta/timesheet/node';import * as d from '@lopsta/timesheet';import Ajv from 'ajv';import {SettingsService} from '../../electron/services/settings-service.js';import {WorkspaceService} from '../../electron/services/workspace-service.js';
test('Explorer lists arbitrary and invalid JSON without inspecting contents; nested navigation is bounded',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lopsta-review003-'));
 try{
  await fs.mkdir(path.join(dir,'A','nested','deep'),{recursive:true});await fs.mkdir(path.join(dir,'B'));await fs.writeFile(path.join(dir,'A','plain.json'),'{"unrelated":true}');await fs.writeFile(path.join(dir,'A','broken.JSON'),'{broken');await fs.writeFile(path.join(dir,'A','ignored.txt'),'text');
  const ctx=await a.openFolder(dir),root=a.contextView(ctx).folderId,folders=await a.listFolders(ctx),anchor=folders.find(f=>f.name==='A').folderId;
  const listed=await a.listTimesheets(ctx,anchor);assert.equal(listed.length,2);assert.ok(listed.every(x=>!Object.hasOwn(x,'errors')&&!Object.hasOwn(x,'name')));
  let view=await a.browseWorkspace(ctx,{folderId:anchor,anchorFolderId:anchor});assert.equal(view.navigation.parent,null);const nested=view.folders[0].folderId;
  view=await a.browseWorkspace(ctx,{folderId:nested,anchorFolderId:anchor});assert.equal(view.navigation.parent.folderId,anchor);assert.equal(view.workspaceFolders.length,2);
  await assert.rejects(a.browseWorkspace(ctx,{folderId:root,anchorFolderId:anchor}),{code:'PATH_NOT_ALLOWED'});await assert.rejects(a.browseWorkspace(ctx,{folderId:folders.find(f=>f.name==='B').folderId,anchorFolderId:anchor}),{code:'PATH_NOT_ALLOWED'});
  await assert.rejects(a.browseWorkspace(ctx,{folderId:nested,anchorFolderId:nested}),{code:'PATH_NOT_ALLOWED'});
  const broken=listed.find(x=>x.filename==='broken.JSON');await a.renameFile(ctx,{documentId:broken.documentId,name:'renamed.json'});assert.equal(await fs.readFile(path.join(dir,'A','renamed.json'),'utf8'),'{broken');
  await assert.rejects(a.renameFile(ctx,{documentId:broken.documentId,name:'plain.json'}),{code:'TARGET_EXISTS'});
  for(const name of ['../escape','CON','name.',' name','bad:name'])await assert.rejects(a.createFolder(ctx,{name}),{code:'NAME_INVALID'});
  await a.renameFolder(ctx,{folderId:anchor,name:'Renamed'});assert.equal((await a.browseWorkspace(ctx,{folderId:nested,anchorFolderId:anchor})).navigation.relativePath,path.join('Renamed','nested'));
  await assert.rejects(a.removeFolder(ctx,{folderId:root,mode:'delete',confirmation:true}),{code:'PATH_NOT_ALLOWED'});
  await assert.rejects(a.removeFolder(ctx,{folderId:anchor,mode:'delete'}),{code:'CONFIRMATION_REQUIRED'});
  const result=await a.removeFolder(ctx,{folderId:anchor,mode:'delete',confirmation:true});assert.ok(result.removedDocumentIds.includes(broken.documentId));assert.deepEqual((await a.listFolders(ctx)).map(f=>f.name),['B']);
  const b=(await a.listFolders(ctx))[0];let trashed;await a.removeFolder(ctx,{folderId:b.folderId,mode:'trash',confirmation:true,trash:async p=>{trashed=p;await fs.rename(p,path.join(dir,'recycled'));}});assert.equal(trashed,path.join(dir,'B'));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('New metadata, legacy compatibility, schema and linter agree on supported fields',async()=>{
 const one=d.createTimesheetDocument({MANDAT:'Mandant',REGNR:'R-123',ZEITRAUM:{ANFANG:'2026-09-01T00:00',ENDE:'2026-09-30T23:59'}}),two=d.createTimesheetDocument();assert.notEqual(one.META.ID,two.META.ID);assert.equal(d.lintTimesheetDocument(one).issues.length,0);
 const validate=new Ajv({strict:false}).compile(JSON.parse(await fs.readFile(new URL('../../packages/timesheet/schemas/timesheet-document.schema.json',import.meta.url))));
 assert.equal(validate(one),true,JSON.stringify(validate.errors));
 const old={META:{NAME:'Alt',STUNDENSATZ:1,TAKTUNG:5},DATA:[]};const original=JSON.stringify(old);assert.equal(validate(old),true);assert.equal(d.lintTimesheetDocument(old).issues.length,0);assert.equal(JSON.stringify(old),original);
 for(const [key,value,code] of [['MANDAT',123,'META_TEXT_INVALID'],['REGNR',null,'META_TEXT_INVALID'],['ID','','META_ID_INVALID'],['ZEITRAUM',{ANFANG:'2026-02-30T00:00',ENDE:''},'META_PERIOD_TIME_INVALID'],['ZEITRAUM',{ANFANG:'2026-09-30T00:00',ENDE:'2026-09-01T00:00'},'META_PERIOD_ORDER_INVALID']])assert.ok(d.lintTimesheetDocument({...one,META:{...one.META,[key]:value}}).issues.some(x=>x.code===code));
});
test('Output settings persist, invalid margins are rejected, temporary workspace leaves default intact',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lopsta-review003-settings-'));
 try{
  const settings=new SettingsService(dir);assert.equal((await settings.safe()).exportLayout.orientation,'portrait');
  const layout={orientation:'landscape',fontFamily:'Georgia',margins:{top:10,right:11,bottom:12,left:13}};await settings.set('exportLayout',layout);assert.deepEqual((await new SettingsService(dir).safe()).exportLayout,layout);
  await assert.rejects(settings.set('exportLayout',{...layout,margins:{...layout.margins,top:-1}}));
  const standard=path.join(dir,'standard'),temporary=path.join(dir,'temporary');await fs.mkdir(standard);await fs.mkdir(temporary);await settings.set('baseDirectory',standard);
  const workspace=new WorkspaceService({settings,dialog:{showOpenDialog:async()=>({canceled:false,filePaths:[temporary]})},window:()=>null,publish:async()=>{}});
  await workspace.choose('folder');assert.equal(workspace.view().label,'temporary');assert.equal((await settings.values()).baseDirectory,standard);await workspace.openDefault();assert.equal(workspace.view().label,'standard');
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('Exports preserve fixed column order, metadata and A4 layout',async()=>{
 const document=d.createTimesheetDocument({MANDAT:'A < B',REGNR:'Az. 123'}),layout={orientation:'landscape',fontFamily:'Georgia',margins:{top:10,right:11,bottom:12,left:13}};
 const view=d.createExportView({document,layout});assert.deepEqual(d.exportCells(view).headers,['Datum','Anfang','Ende','Dauer','Beschreibung','Stundensatz','Satz','Honorar €']);
 assert.deepEqual(d.exportCells(d.createExportView({document,columns:{showStart:false,showEnd:false}})).headers,['Datum','Dauer','Beschreibung','Stundensatz','Satz','Honorar €']);
 assert.throws(()=>d.createExportView({document,columns:{showRate:false}}),{code:'EXPORT_COLUMNS_INVALID'});
 const html=d.createHtmlExport(view);assert.ok(html.includes('size:A4 landscape;margin:10mm 11mm 12mm 13mm'));assert.ok(html.includes('A &lt; B'));assert.ok(html.includes('"Georgia"'));
 const schema=JSON.parse(await fs.readFile(new URL('../../packages/timesheet/schemas/export-result.schema.json',import.meta.url)));const validate=new Ajv({strict:false}).compile(schema);assert.equal(validate(view),true,JSON.stringify(validate.errors));
});

test('DOCX uses A4 dimensions, selected orientation, margins and font',async()=>{
 const {default:JSZip}=await import('jszip');
 for(const orientation of ['portrait','landscape']){
  const layout={orientation,fontFamily:'Georgia',margins:{top:10,right:11,bottom:12,left:13}},view=d.createExportView({document:d.createTimesheetDocument({MANDAT:'Mandat ABC',REGNR:'Az. XYZ'}),layout});
  const zip=await JSZip.loadAsync(await d.createDocxExport(view)),xml=await zip.file('word/document.xml').async('string'),styles=await zip.file('word/styles.xml').async('string');
  const size=/<w:pgSz\b[^>]*>/.exec(xml)?.[0]??'';
  assert.ok(size.includes('w:w="'+(orientation==='portrait'?11906:16838)+'"'),size);
  assert.ok(size.includes('w:h="'+(orientation==='portrait'?16838:11906)+'"'),size);
  assert.ok(xml.includes('w:top="567"'));assert.ok(xml.includes('w:left="737"'));assert.ok(styles.includes('Georgia'));assert.ok(xml.includes('Mandat ABC'));assert.ok(xml.includes('Az. XYZ'));
 }
});
