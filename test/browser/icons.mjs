import {_electron as electron} from 'playwright';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createTimesheetDocument,createTimesheetEntry} from '@lopsta/timesheet';

const require=createRequire(import.meta.url),root=process.cwd();
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'lopsta-icons-'));
const results=path.join(root,'test-results');await fs.mkdir(results,{recursive:true});
const manifest=JSON.parse(await fs.readFile('assets/icons/line-md/source.json','utf8'));
const document=createTimesheetDocument({STUNDENSATZ:120});
document.DATA=['Erster Eintrag','Zweiter Eintrag'].map(BESCHREIBUNG=>createTimesheetEntry({BESCHREIBUNG,DATUM:'2026-09-07',ANFANG:'2026-09-07T09:00',ENDE:'2026-09-07T10:00'},{date:'2026-09-07',rate:120}));
const file=path.join(temp,'Icons.json');await fs.writeFile(file,JSON.stringify(document));
delete process.env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:require('electron'),args:[root],cwd:root,env:{...process.env,LOPSTA_TEST_USER_DATA:path.join(temp,'settings')},timeout:60000});
const errors=[],remote=[],failed=[],aborted=[],sandboxMessages=[];let page;
async function audit(scope=page){
  assert.equal(await scope.locator('svg').count(),0,'Keine Inline-SVG-Icons im DOM');
  const icons=await scope.locator('[data-icon]').evaluateAll(nodes=>nodes.map(node=>{
    const css=getComputedStyle(node),box=node.getBoundingClientRect();
    return {name:node.dataset.icon,mask:css.maskImage,width:box.width,height:box.height,hidden:node.getAttribute('aria-hidden')};
  }));
  assert.ok(icons.length>0,'Icons vorhanden');
  for(const icon of icons){assert.match(icon.name,/^line-md:/);assert.match(icon.mask,/^url\("app:\/\/lopsta\//);assert.ok(icon.width>0&&icon.height>0,JSON.stringify(icon));assert.equal(icon.hidden,'true');}
}
try{
  page=await app.firstWindow();page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if(m.type()!=='error')return;
    // Chromium reports Playwright's injected helpers in the intentionally script-free preview.
    if(m.text()==="Blocked script execution in 'about:srcdoc' because the document's frame is sandboxed and the 'allow-scripts' permission is not set.")sandboxMessages.push(m.text());
    else errors.push(m.text());
  });
  page.on('request',request=>{if(/^https?:/.test(request.url()))remote.push(request.url());});
  page.on('requestfailed',request=>{
    const failure={url:request.url(),error:request.failure()?.errorText};
    // Reloading the srcdoc preview can cancel an in-flight icon from its previous document.
    if(failure.error==='net::ERR_ABORTED'&&failure.url.startsWith('app://lopsta/assets/'))aborted.push(failure);
    else failed.push(failure);
  });
  await page.getByRole('heading',{name:'Lizenz für Lopsta Timesheet'}).waitFor();
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_details,callback)=>callback({cancel:true})));
  await page.context().setOffline(true);
  await page.reload();
  await page.getByRole('heading',{name:'Lizenz für Lopsta Timesheet'}).waitFor();
  for(let i=0;i<4;i++)await page.getByRole('switch').nth(i).check();
  await page.getByRole('heading',{name:'Workspace',exact:true}).waitFor();await audit();
  // Check every emitted SVG from disk while the renderer is offline.
  const assets=await fs.readdir('dist/renderer/assets');
  const names=manifest.icons.map(name=>{const found=assets.find(f=>f.startsWith(name+'-')&&f.endsWith('.svg'));assert.ok(found,name+' im Build');return found;});
  const loaded=await page.evaluate(async files=>Promise.all(files.map(file=>new Promise(resolve=>{
    const img=new Image();img.onload=()=>resolve({file,width:img.naturalWidth,height:img.naturalHeight});img.onerror=()=>resolve({file,error:true});img.src=new URL('./assets/'+file,location.href).href;
  }))),names);
  for(const result of loaded)assert.ok(!result.error&&result.width>0&&result.height>0,JSON.stringify(result));
  await page.screenshot({path:path.join(results,'icons-workspace.png')});
  await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},file);
  await page.getByRole('button',{name:'Datei öffnen',exact:true}).click();
  await page.getByRole('table',{name:'Arbeitszeiteinträge'}).waitFor();await audit();
  await page.getByRole('button',{name:'Mehrfachauswahl',exact:true}).click();
  const boxes=page.getByRole('table').getByRole('checkbox');
  assert.equal(await page.locator('.MuiCheckbox-root [data-icon="line-md:square"]').count(),3);
  await boxes.nth(1).check();
  assert.equal(await page.locator('.MuiCheckbox-root [data-icon="line-md:minus-square"]').count(),1);
  assert.equal(await page.locator('.MuiCheckbox-root [data-icon="line-md:confirm-square"]').count(),1);
  await boxes.nth(0).check();
  assert.equal(await page.locator('.MuiCheckbox-root [data-icon="line-md:confirm-square"]').count(),3);
  const sort=page.getByRole('button',{name:'Datum: absteigend sortieren',exact:true});
  const transform=()=>page.locator('.MuiTableSortLabel-icon').evaluate(node=>getComputedStyle(node).transform);
  await page.locator('.MuiTableSortLabel-icon').evaluate(node=>node.style.transition='none');
  const before=await transform();await sort.click();assert.notEqual(await transform(),before);
  await page.screenshot({path:path.join(results,'icons-editor.png')});
  await page.getByRole('button',{name:'Eintrag hinzufügen',exact:true}).click();
  await audit();await page.screenshot({path:path.join(results,'icons-entry.png')});
  await page.getByRole('dialog').getByRole('button',{name:'Abbrechen',exact:true}).click();
  await page.getByRole('button',{name:'Auswertung',exact:true}).click();
  const preview=page.frameLocator('iframe');await preview.locator('#sort-date [data-icon]').waitFor();
  await audit(preview);
  await preview.getByRole('button',{name:'Datum: aufsteigend sortieren',exact:true}).click();
  await preview.locator('[data-icon="line-md:arrow-up"]').waitFor();await audit(preview);
  await page.screenshot({path:path.join(results,'icons-preview.png')});
  await page.getByRole('button',{name:'Einstellungen',exact:true}).click();
  await page.getByRole('tab',{name:'Ausgabe / Export',exact:true}).click();await audit();
  assert.equal(await page.locator('.MuiSelect-icon[data-icon="line-md:chevron-down"]').count(),2);
  await page.getByRole('combobox',{name:'Ausrichtung',exact:true}).click();
  await page.getByRole('option',{name:'Querformat',exact:true}).click();
  await page.getByRole('button',{name:'Ausgabeeinstellungen speichern',exact:true}).click();
  await page.getByText('Ausgabeeinstellungen gespeichert.',{exact:true}).waitFor();
  assert.equal(await page.locator('.MuiAlert-icon [data-icon="line-md:confirm-circle"]').count(),1);
  await audit();await page.screenshot({path:path.join(results,'icons-settings.png')});
  assert.deepEqual(remote,[]);assert.deepEqual(failed,[]);assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(results,'icons-report.json'),JSON.stringify({passed:true,checkedAt:new Date().toISOString(),offline:true,assets:loaded,remoteRequests:remote,failedRequests:failed,pageErrors:errors,sandboxMessages,aborted},null,2));
  console.log('Icons: Offline-Desktop-Prüfung erfolgreich ('+names.length+' lokale Assets).');
}catch(error){
  if(page)await page.screenshot({path:path.join(results,'icons-failure.png')}).catch(()=>{});
  await fs.writeFile(path.join(results,'icons-report.json'),JSON.stringify({passed:false,error:error.message,pageErrors:errors,remoteRequests:remote,failedRequests:failed},null,2));throw error;
}finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});
  await app.close();await fs.rm(temp,{recursive:true,force:true});
}
