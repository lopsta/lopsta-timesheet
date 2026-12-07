import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
import {_electron as electron} from 'playwright';import AxeBuilder from '@axe-core/playwright';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const root=process.cwd(),resultDir=path.join(root,'test-results');await fs.mkdir(resultDir,{recursive:true});const temp=await fs.mkdtemp(path.join(os.tmpdir(),'lopsta-ui-'));await fs.mkdir(path.join(temp,'work'));const executable=process.env.LOPSTA_ELECTRON??require('electron');
delete process.env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({executablePath:executable,args:[root],cwd:root,env:{...process.env,LOPSTA_TEST_USER_DATA:path.join(temp,'settings')},timeout:60000});
const errors=[];let page;
async function shot(name){await page.screenshot({path:path.join(resultDir,name+'.png')});}
try{
 page=await app.firstWindow();page.setDefaultTimeout(20000);page.on('pageerror',e=>{errors.push(e.message);console.error('Renderer:',e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.getByRole('heading',{name:'Lizenz für Lopsta Timesheet'}).waitFor();
 for(let i=0;i<3;i++)await page.getByRole('switch').nth(i).check();assert.equal(await page.getByRole('button',{name:'Programm jetzt verlassen',exact:true}).count(),1);
 await shot('01-license');await page.getByRole('switch').nth(3).check();
 await page.getByRole('heading',{name:'Workspace',exact:true}).waitFor();await shot('02-workspace-empty');
 await app.evaluate(({dialog},folder)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});},path.join(temp,'work'));
 await page.getByRole('button',{name:'Workspace öffnen',exact:true}).click();await page.getByRole('button',{name:'Neues Timesheet',exact:true}).first().click();
 await page.getByRole('textbox',{name:'Name',exact:true}).fill('Nils');await page.getByLabel('Anfangsdatum',{exact:true}).fill('2026-09-04');await page.getByRole('button',{name:'Anlegen',exact:true}).click();
 await page.getByRole('button',{name:'Eintrag hinzufügen',exact:true}).waitFor();
 await page.getByRole('tab',{name:'Metadaten',exact:true}).click();
 assert.ok(await page.getByLabel('Dokument-ID',{exact:true}).inputValue());
 await page.getByLabel('Mandat',{exact:true}).fill('Muster GmbH');
 await page.getByLabel('Registernummer / Aktenzeichen',{exact:true}).fill('123/26');
 await page.getByLabel('Anfang',{exact:true}).fill('2026-09-01T00:00');
 await page.getByLabel('Ende',{exact:true}).fill('2026-09-30T23:59');
 await page.getByRole('button',{name:'Speichern',exact:true}).click();await page.getByText('Gespeichert',{exact:true}).waitFor();
 await shot('03-metadata');await page.getByRole('tab',{name:'Timesheet-Einträge',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Workspace öffnen',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Umbenennen',exact:true}).count(),0);

 await page.getByRole('button',{name:'Eintrag hinzufügen',exact:true}).click();await page.getByLabel('Datum',{exact:true}).fill('2026-09-04');await page.getByLabel('Anfang',{exact:true}).fill('09:00');await page.getByLabel('Ende',{exact:true}).fill('09:12');await page.getByLabel('Beschreibung',{exact:true}).fill('Besprechung mit dem Mandanten');await shot('08-entry-dialog');
 await page.getByRole('button',{name:'Übernehmen',exact:true}).click();await page.getByText('Ungespeichert',{exact:true}).waitFor();await shot('07-dirty');
 await page.keyboard.press('Control+s');await page.getByText('Gespeichert',{exact:true}).waitFor();
 const files=await fs.readdir(path.join(temp,'work'));let document=JSON.parse(await fs.readFile(path.join(temp,'work',files.find(x=>x.endsWith('.json'))),'utf8'));assert.equal(document.META.MANDAT,'Muster GmbH');assert.equal(document.META.REGNR,'123/26');assert.equal(document.DATA[0].BESCHREIBUNG,'Besprechung mit dem Mandanten');assert.equal(document.DATA[0].ANFANG,'2026-09-04T09:00');assert.ok(!Object.hasOwn(document.DATA[0],'BETRAG'));
 await page.getByRole('button',{name:'Linter prüfen',exact:true}).click();await shot('10-linter');assert.equal(await page.getByRole('button',{name:'Anfang → 2026-09-04T09:00',exact:true}).count(),0);
 for(const [w,h] of [[1024,720],[1280,840],[1440,900]]){await app.evaluate(({BrowserWindow},{w,h})=>BrowserWindow.getAllWindows()[0].setContentSize(w,h),{w,h});await shot('05-editor-'+w);}
 await page.getByRole('button',{name:'Linter schließen',exact:true}).click();
 const axe=await new AxeBuilder({page}).setLegacyMode().withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();await fs.writeFile(path.join(resultDir,'accessibility.json'),JSON.stringify(axe.violations,null,2));assert.equal(axe.violations.filter(v=>['critical','serious'].includes(v.impact)).length,0,JSON.stringify(axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))));
 await page.getByRole('button',{name:'Auswertung',exact:true}).click();await page.frameLocator('iframe').getByRole('heading',{name:'work__Nils__ab_2026-09-04',exact:true}).waitFor();await shot('14-export-preview');
 for(const format of ['html','pdf','docx','json','xml']){const output=path.join(temp,'report.'+format);await app.evaluate(({dialog},out)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:out});},output);await page.getByRole('button',{name:format.toUpperCase()+' exportieren',exact:true}).click();await page.getByText(format.toUpperCase()+' · report.'+format,{exact:true}).waitFor();const data=await fs.readFile(output);if(format==='pdf')assert.equal(data.subarray(0,4).toString(),'%PDF');if(format==='docx')assert.equal(data.subarray(0,2).toString(),'PK');await fs.copyFile(output,path.join(resultDir,'sample.'+format));}
 await page.getByRole('button',{name:'Einstellungen',exact:true}).click();await shot('15-settings-license');await page.getByRole('tab',{name:'Allgemein'}).click();await shot('15-settings-storage');await page.getByRole('tab',{name:'Allgemein'}).click();await shot('15-settings-behavior');
 await page.getByRole('button',{name:'Aktives Timesheet',exact:true}).click();await page.getByRole('button',{name:'Eintrag hinzufügen',exact:true}).click();await page.getByLabel('Dauer (Std.)',{exact:true}).fill('30');await page.getByLabel('Beschreibung',{exact:true}).fill('Aktenprüfung');await page.getByRole('button',{name:'Übernehmen',exact:true}).click();await page.keyboard.press('Control+s');await page.getByRole('heading',{name:'Dauer ohne Anfang und Ende',exact:true}).waitFor();await shot('11-save-warning');await page.getByRole('button',{name:'Trotzdem speichern',exact:true}).click();await page.getByText('Gespeichert',{exact:true}).waitFor();

 await page.getByRole('button',{name:'Eintrag 2 löschen',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Abbrechen',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});
 assert.equal(await page.getByRole('row',{name:/Eintrag \d/}).count(),2);
 await page.getByRole('button',{name:'Eintrag 2 löschen',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Eintrag löschen',exact:true}).click();
 await page.getByRole('button',{name:'Mehrfachauswahl',exact:true}).click();await page.getByRole('checkbox',{name:'Eintrag 1 auswählen',exact:true}).check();await shot('18-multiselect');
 await page.getByRole('button',{name:'Auswahl löschen (1)',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Eintrag löschen',exact:true}).click();
 await page.getByText('Noch keine Arbeitszeit erfasst.',{exact:true}).waitFor();await page.getByRole('button',{name:'Speichern',exact:true}).click();await page.getByText('Gespeichert',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Workspace / Bibliothek',exact:true}).click();
 const filename=files.find(x=>x.endsWith('.json'));
 await page.getByRole('button',{name:'Datei umbenennen: '+filename,exact:true}).click();await page.getByRole('textbox',{name:'Name',exact:true}).fill('review.json');await page.getByRole('button',{name:'Übernehmen',exact:true}).click();await page.getByText('review.json',{exact:true}).last().waitFor();
 const addFolder=async name=>{await page.getByRole('button',{name:'Ordner hinzufügen',exact:true}).click();await page.getByRole('textbox',{name:'Name',exact:true}).fill(name);await page.getByRole('button',{name:'Anlegen',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});};
 await addFolder('Mandate');await page.getByRole('list',{name:'Workspace-Ordner'}).getByText('Mandate',{exact:true}).click();await addFolder('Unterordner');await page.getByRole('list',{name:'Ordner und JSON-Dateien'}).getByRole('button',{name:'Unterordner Unterordner',exact:true}).click();await addFolder('Tief');
 assert.equal(await page.getByRole('button',{name:'Eine Ordnerebene höher',exact:true}).isEnabled(),true);
 await page.getByRole('button',{name:'Eine Ordnerebene höher',exact:true}).click();await page.getByRole('button',{name:'Eine Ordnerebene höher',exact:true}).locator('xpath=self::*[@disabled]').waitFor();
 assert.equal(await page.getByRole('button',{name:'Eine Ordnerebene höher',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Ordner umbenennen: Unterordner',exact:true}).click();await page.getByRole('textbox',{name:'Name',exact:true}).fill('Archiv');await page.getByRole('button',{name:'Übernehmen',exact:true}).click();
 await page.getByRole('dialog').waitFor({state:'hidden'});await shot('19-explorer');await page.getByRole('button',{name:'Ordner löschen: Archiv',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Endgültig löschen',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});
 assert.equal((await fs.readdir(path.join(temp,'work','Mandate'))).length,0);
 await page.getByRole('button',{name:'Workspace-Inhalt',exact:true}).click();
 await fs.writeFile(path.join(temp,'work','unrelated.json'),'{invalid json');await fs.writeFile(path.join(temp,'work','ignored.txt'),'text');
 await page.getByRole('button',{name:'Aktuellen Ordner aktualisieren',exact:true}).click();await page.getByText('unrelated.json',{exact:true}).waitFor();assert.equal(await page.getByText('ignored.txt',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Datei löschen: unrelated.json',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Endgültig löschen',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Einstellungen',exact:true}).click();await page.getByRole('tab',{name:'Ausgabe / Export',exact:true}).click();
 await page.getByRole('combobox',{name:'Ausrichtung',exact:true}).click();await page.getByRole('option',{name:'Querformat',exact:true}).click();
 await page.getByRole('combobox',{name:'Schriftart',exact:true}).click();await page.getByRole('option',{name:'Georgia',exact:true}).click();
 await page.getByLabel('Seitenrand Oben (mm)',{exact:true}).fill('20');
 await page.getByRole('button',{name:'Ausgabeeinstellungen speichern',exact:true}).click();await page.getByText('Ausgabeeinstellungen gespeichert.',{exact:true}).waitFor();await shot('20-output-settings');
 await page.getByRole('button',{name:'Auswertung',exact:true}).click();assert.equal(await page.getByRole('checkbox').count(),2);
 const landscape=path.join(temp,'landscape.pdf');await app.evaluate(({dialog},out)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:out});},landscape);await page.getByRole('button',{name:'PDF exportieren',exact:true}).click();await page.getByText('PDF · landscape.pdf',{exact:true}).waitFor();const pdf=await fs.readFile(landscape,'latin1');const box=/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(pdf);assert.ok(box&&Number(box[1])>Number(box[2]));await fs.copyFile(landscape,path.join(resultDir,'landscape.pdf'));
 await page.getByRole('button',{name:'Einstellungen',exact:true}).click();await page.getByRole('tab',{name:'Allgemein',exact:true}).click();
 await app.evaluate(({dialog},folder)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});},path.join(temp,'work'));
 await page.getByRole('button',{name:'Standard-Workspace festlegen',exact:true}).click();await page.getByRole('button',{name:'Standard-Workspace ersetzen',exact:true}).waitFor();
 await fs.mkdir(path.join(temp,'temporary'));await app.evaluate(({dialog},folder)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});},path.join(temp,'temporary'));
 await page.getByRole('button',{name:'Workspace / Bibliothek',exact:true}).click();await page.getByRole('button',{name:'Workspace öffnen',exact:true}).click();await page.getByText('temporary',{exact:true}).waitFor();await page.getByRole('button',{name:'Standard-Workspace',exact:true}).click();await page.getByText('work',{exact:true}).waitFor();

 const single=path.join(temp,'work','review.json');await app.evaluate(({dialog},f)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[f]});},single);await page.getByRole('button',{name:'Workspace / Bibliothek',exact:true}).click();await page.getByRole('button',{name:'Datei öffnen',exact:true}).click();await page.getByRole('button',{name:'Eintrag hinzufügen',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Neuer Unterordner',exact:true}).count(),0);await shot('17-file-only');

 // Verify the new forms without sending email or touching user data.
 await page.getByRole('button',{name:'Einstellungen',exact:true}).click();
 const tabs=await page.getByRole('tab').allTextContents();assert.deepEqual(tabs,['Allgemein','Ausgabe / Export','Lizenz','Über lopsta']);
 await page.getByRole('tab',{name:'Über lopsta',exact:true}).click();
 await page.getByText('Telefon: +49 (0)170 7900096',{exact:false}).waitFor();
 await app.evaluate(({shell})=>{shell.openExternal=async url=>{globalThis.testMailto=url;};});
 await page.getByLabel('Ihr Name',{exact:true}).fill('Test Name');
 await page.getByLabel('Ihre E-Mail-Adresse',{exact:true}).fill('test@example.invalid');
 await page.getByLabel('Nachricht',{exact:true}).fill('Test & Rückmeldung');
 await page.getByRole('button',{name:'E-Mail vorbereiten',exact:true}).click();
 await page.getByRole('button',{name:'Aktives Timesheet',exact:true}).click();
 assert.ok((await app.evaluate(()=>globalThis.testMailto)).startsWith('mailto:kassebohm@lopst.de?'));
 await page.getByRole('button',{name:'Eintrag hinzufügen',exact:true}).click();
 const newId=await page.getByLabel('Eintrags-ID',{exact:true}).inputValue();
 assert.match(newId,/^X[lopstaLOPSTA0-9]{8}-[lopstaLOPSTA0-9]{4}-[lopstaLOPSTA0-9]{4}-[lopstaLOPSTA0-9]{4}-[lopstaLOPSTA0-9]{12}X$/);
 assert.equal(await page.getByLabel('Eintrags-ID',{exact:true}).getAttribute('readonly'),'');
 assert.equal(await page.getByLabel('Dauer',{exact:true}).inputValue(),'');
 await page.getByLabel('Dauer',{exact:true}).fill('95');
 await page.getByLabel('Beschreibung',{exact:true}).click();
 assert.equal(await page.getByLabel('Dauer',{exact:true}).inputValue(),'01:35');
 await page.getByLabel('Stundensatz (€)',{exact:true}).fill('1.012,00');
 assert.equal(await page.getByRole('button',{name:'Übernehmen',exact:true}).isDisabled(),true);
 await page.getByLabel('Stundensatz (€)',{exact:true}).fill('312,00');
 await page.getByLabel('Beschreibung',{exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Übernehmen',exact:true}).isEnabled(),true);
 await shot('21-minute-entry');await page.getByRole('button',{name:'Abbrechen',exact:true}).click();
 await page.getByRole('button',{name:'Einstellungen',exact:true}).click();await page.getByRole('tab',{name:'Lizenz',exact:true}).click();await page.getByRole('switch').first().uncheck();await page.getByRole('heading',{name:'Lizenz für Lopsta Timesheet'}).waitFor();
 assert.deepEqual(errors,[]);await fs.writeFile(path.join(resultDir,'electron-report.json'),JSON.stringify({passed:true,flows:['license','open folder','create','entry','save','lint correction','export html/pdf/docx','settings','duration warning','metadata','single and bulk entry deletion','file rename','nested navigation','folder rename and delete','arbitrary JSON listing','output settings','landscape PDF','default and temporary workspace','single file','revoke'],viewports:[[1024,720],[1280,840],[1440,900]],pageErrors:errors},null,2));console.log('Electron E2E erfolgreich: Nutzerreisen, drei Exportformate, drei Viewports, axe.');
}catch(e){if(page)await shot('failure');console.error(e);throw e;}finally{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close();await fs.rm(temp,{recursive:true,force:true});}



