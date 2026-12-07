import {_electron as electron} from 'playwright';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createTimesheetDocument,createTimesheetEntry} from '@lopsta/timesheet';

const require=createRequire(import.meta.url),root=process.cwd();
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'lopsta-sort-ui-'));
const file=path.join(temp,'Sortierung.json'),results=path.join(root,'test-results');
await fs.mkdir(results,{recursive:true});
const document=createTimesheetDocument({STUNDENSATZ:120,MANDAT:'KASSEBOHM, Nils',REGNR:'26-0001',TEXT:'Abschließende Erläuterung.\nZweite Zeile.',ZEITRAUM:{ANFANG:'2026-09-01T18:36',ENDE:'2026-09-06T23:35'}});
document.DATA=[['C','2026-09-06','10:00','10:30'],['A','2026-09-05','09:00','09:30'],['B','2026-09-06','08:00','08:30']].map(([BESCHREIBUNG,DATUM,ANFANG,ENDE])=>createTimesheetEntry({BESCHREIBUNG,DATUM,ANFANG:DATUM+'T'+ANFANG,ENDE:DATUM+'T'+ENDE},{date:DATUM,rate:120}));
await fs.writeFile(file,JSON.stringify(document));
delete process.env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:require('electron'),args:[root],cwd:root,env:{...process.env,LOPSTA_TEST_USER_DATA:path.join(temp,'settings')},timeout:60000});
const errors=[];let page;
try{
  page=await app.firstWindow();page.setDefaultTimeout(20000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.getByRole('heading',{name:'Lizenz für Lopsta Timesheet'}).waitFor();
  for(let i=0;i<4;i++)await page.getByRole('switch').nth(i).check();
  await page.getByRole('heading',{name:'Workspace',exact:true}).waitFor();
  await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},file);
  await page.getByRole('button',{name:'Datei öffnen',exact:true}).click();
  const table=page.getByRole('table',{name:'Arbeitszeiteinträge'});
  const descriptions=()=>table.locator('tbody tr td:nth-child(5)').allTextContents();
  const direction=async(label,scope=page)=>{await scope.getByRole('button',{name:label.startsWith('Aufsteigend')?'Datum: aufsteigend sortieren':'Datum: absteigend sortieren',exact:true}).click();};
  await table.waitFor();assert.deepEqual(await descriptions(),['A','B','C']);
  assert.equal(await page.getByRole('combobox',{name:'Reihenfolge'}).count(),0);
  const search=page.getByRole('textbox',{name:'Datum suchen',exact:true});
  for(const query of ['06.09.2026','2026-09-06','20260906']){await search.fill(query);assert.deepEqual(await descriptions(),['B','C']);}
  await search.fill('09.2026');assert.deepEqual(await descriptions(),['A','B','C']);
  for(const query of ['B','120','10:00']){await search.fill(query);assert.deepEqual(await descriptions(),[]);}
  await search.fill('');
  // The sortable column header also works from the keyboard.
  await table.getByRole('button',{name:'Datum: absteigend sortieren'}).press('Enter');
  assert.deepEqual(await descriptions(),['C','B','A']);
  assert.equal(await table.locator('th[aria-sort]').getAttribute('aria-sort'),'descending');
  assert.equal(await page.getByRole('button',{name:'Speichern',exact:true}).isDisabled(),true);
  // Visual row 2 is source entry 3: editing must preserve that identity.
  await table.locator('tbody tr').nth(1).getByRole('button',{name:/bearbeiten$/}).click();
  assert.equal(await page.getByLabel('Eintrags-ID',{exact:true}).inputValue(),document.DATA[2].ID);
  await page.getByLabel('Beschreibung',{exact:true}).fill('B bearbeitet');
  await page.getByRole('button',{name:'Übernehmen',exact:true}).click();
  await page.getByRole('button',{name:'Speichern',exact:true}).click();
  await page.getByText('Gespeichert',{exact:true}).waitFor();
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')).DATA.map(e=>e.BESCHREIBUNG),['C','A','B bearbeitet']);
  await page.screenshot({path:path.join(results,'sorting-editor.png')});
  await page.getByRole('button',{name:'Auswertung',exact:true}).click();
  const preview=page.frameLocator('iframe');
  await preview.getByRole('heading',{name:'Timesheet',exact:true}).waitFor();
  assert.equal(await preview.locator('h1').textContent(),'Timesheet');
  assert.equal(await preview.getByText('Bearbeitungszeitraum: 01.09.2026 – 06.09.2026',{exact:true}).count(),1);
  assert.equal(await preview.getByText('Referenznummer: 26-0001',{exact:true}).count(),1);
  assert.equal(await preview.getByRole('columnheader',{name:'Honorar €',exact:true}).count(),1);
  assert.equal(await preview.locator('footer').count(),0);
  assert.equal(await preview.getByText(/Auswertung:|nicht berechenbare Einträge/).count(),0);
  assert.equal(await preview.locator('section.summary + p.text').textContent(),'Abschließende Erläuterung.\nZweite Zeile.');
  const previewRows=()=>preview.locator('tbody tr td:nth-child(5)').allTextContents();
  assert.deepEqual(await previewRows(),['C','B bearbeitet','A']);
  await direction('Aufsteigend (älteste zuerst)',preview);
  await preview.locator('tbody tr').first().getByRole('cell',{name:'A',exact:true}).waitFor();
  assert.deepEqual(await previewRows(),['A','B bearbeitet','C']);
  await direction('Absteigend (neueste zuerst)',preview);
  await preview.locator('tbody tr').first().getByRole('cell',{name:'C',exact:true}).waitFor();
  const bytesBefore=await fs.readFile(file,'utf8');
  for(const format of ['html','pdf','docx','json','xml']){
    const output=path.join(temp,'sorted.'+format);
    await app.evaluate(({dialog},output)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:output});},output);
    await page.getByRole('button',{name:format.toUpperCase()+' exportieren',exact:true}).click();
    await page.getByText(format.toUpperCase()+' · sorted.'+format,{exact:true}).waitFor();
    const data=await fs.readFile(output);
    if(format==='json')assert.deepEqual(JSON.parse(data).Eintraege.map(e=>e.Beschreibung),['C','B bearbeitet','A']);
    if(format==='xml')assert.ok(data.toString().indexOf('<Beschreibung>C</Beschreibung>')<data.toString().indexOf('<Beschreibung>B bearbeitet</Beschreibung>'));
    if(format==='pdf')assert.equal(data.subarray(0,4).toString(),'%PDF');
    await fs.copyFile(output,path.join(results,'sorting-sample.'+format));
  }
  assert.equal(await fs.readFile(file,'utf8'),bytesBefore);
  await page.screenshot({path:path.join(results,'sorting-export.png')});
  await page.getByRole('button',{name:'Aktives Timesheet',exact:true}).click();
  assert.deepEqual(await descriptions(),['C','B bearbeitet','A']);
  // Bulk selection must also address original indices after sorting.
  await page.getByRole('button',{name:'Mehrfachauswahl',exact:true}).click();
  for(const width of [1024,1280,1440]){
    await app.evaluate(({BrowserWindow},width)=>BrowserWindow.getAllWindows()[0].setContentSize(width,900),width);
    const geometry=await table.locator('tr').evaluateAll(rows=>rows.map(row=>{
      const cell=row.cells[0],box=cell.querySelector('.MuiCheckbox-root').getBoundingClientRect(),bounds=cell.getBoundingClientRect(),date=row.cells[1].getBoundingClientRect();
      return {width:bounds.width,inside:box.left>=bounds.left&&box.right<=bounds.right,dateClear:date.left>=bounds.right-1};
    }));
    assert.ok(geometry.every(g=>g.width>=47&&g.inside&&g.dateClear),JSON.stringify(geometry));
    await page.screenshot({path:path.join(results,'checkbox-table-'+width+'.png')});
  }
  await table.locator('tbody tr').first().getByRole('checkbox').check();
  await page.getByRole('button',{name:'Auswahl löschen (1)',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Eintrag löschen',exact:true}).click();
  await page.getByRole('button',{name:'Speichern',exact:true}).click();await page.getByText('Gespeichert',{exact:true}).waitFor();
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')).DATA.map(e=>e.BESCHREIBUNG),['A','B bearbeitet']);
  assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(results,'sorting-report.json'),JSON.stringify({passed:true,checkedAt:new Date().toISOString(),flows:['date-only search','date header sorting with keyboard','ascending/descending preview header','shared direction','edit original source row','all five export formats','unchanged source order on sort/export','checkbox geometry at 1024/1280/1440','bulk deletion after sorting'],pageErrors:errors},null,2));
  console.log('Sortierung: Desktop-Prüfung erfolgreich.');
}catch(error){
  if(page)await page.screenshot({path:path.join(results,'sorting-failure.png')}).catch(()=>{});
  await fs.writeFile(path.join(results,'sorting-report.json'),JSON.stringify({passed:false,checkedAt:new Date().toISOString(),error:error.message,pageErrors:errors},null,2));
  throw error;
}finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});
  await app.close();await fs.rm(temp,{recursive:true,force:true});
}
