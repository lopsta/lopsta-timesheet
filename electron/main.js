import {app,BrowserWindow,ipcMain,protocol,net,dialog,shell,Menu} from 'electron';
import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';import fs from 'node:fs/promises';
import {LopstaIpcMainRuntime,TrustedRendererRegistry,EventRegistry,EventPublisher} from '@lopsta/electron-ipc';
import {SettingsService} from './services/settings-service.js';import {LicenseService} from './services/license-service.js';import {WorkspaceService} from './services/workspace-service.js';import {TimesheetService} from './services/timesheet-service.js';import {ExportService} from './services/export-service.js';import {registerEndpoints} from './ipc/register-endpoints.js';import {events} from './ipc/contracts.js';import {webPreferences,allowedAppUrl} from './main-config.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const stdio=process.argv.includes('--mcp-stdio');
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
if(!app.isPackaged&&process.env.LOPSTA_TEST_USER_DATA)app.setPath('userData',process.env.LOPSTA_TEST_USER_DATA);else app.setPath('userData',path.join(app.getPath('appData'),'Lopsta','timesheet-review003'));
if(process.platform==='win32')app.setAppUserModelId('de.lopsta.timesheet.v002');
let win,allowQuit=false;
app.whenReady().then(async()=>{Menu.setApplicationMenu(null);
const rendererRoot=await fs.realpath(path.join(root,'dist/renderer'));
protocol.handle('app',async request=>{try{const url=new URL(request.url);if(url.hostname!=='lopsta'||url.search||!['GET','HEAD'].includes(request.method))return new Response('Not found',{status:404});const relative=decodeURIComponent(url.pathname).replace(/^\/+/, '')||'index.html';const resolved=await fs.realpath(path.resolve(rendererRoot,relative));const rel=path.relative(rendererRoot,resolved);if(rel.startsWith('..')||path.isAbsolute(rel))return new Response('Forbidden',{status:403});return net.fetch(pathToFileURL(resolved).href);}catch{return new Response('Not found',{status:404});}});
const settings=new SettingsService(app.getPath('userData')),license=new LicenseService(settings);await license.initialize(path.join(root,'assets/LICENSE.md'));
const trusted=new TrustedRendererRegistry(),eventRegistry=new EventRegistry();for(const [route,validatePayload] of Object.entries(events))eventRegistry.register({route,validatePayload});
const publisher=new EventPublisher({eventRegistry,trustedRenderers:trusted});const publish=async(route,payload)=>{if(win&&!win.isDestroyed())await publisher.publish(win.webContents,{route,payload});};
const workspace=new WorkspaceService({settings,dialog,window:()=>win,publish});const timesheet=new TimesheetService(workspace,publish,shell);const exports=new ExportService({workspace,dialog,window:()=>win,BrowserWindow,shell});
const endpointRegistry=registerEndpoints({license,settings,workspace,timesheet,exports,contact:async({name,email,message})=>{await shell.openExternal('mailto:kassebohm@lopst.de?subject='+encodeURIComponent('lopsta Timesheet – Rückmeldung von '+name)+'&body='+encodeURIComponent('Name: '+name+'\nE-Mail: '+email+'\n\n'+message));return {opened:true};},quit:async()=>{allowQuit=true;setTimeout(()=>{win?.destroy();app.quit();},0);return {quitting:true};}});
new LopstaIpcMainRuntime({ipcMain,endpointRegistry,trustedRenderers:trusted}).register();
win=new BrowserWindow({width:1440,height:900,minWidth:1024,minHeight:640,title:'Lopsta Timesheet',icon:path.join(root,'assets/lopsta.ico'),show:!stdio,backgroundColor:'#bfbfbf',webPreferences:{...webPreferences,preload:path.join(root,'dist/preload/index.cjs'),devTools:!app.isPackaged}});
trusted.register(win.webContents,{urlPredicate:(url,ctx)=>allowedAppUrl(url)&&(ctx.direction!=='incoming'||ctx.event.senderFrame===ctx.webContents.mainFrame)});
win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',(e,url)=>{if(!allowedAppUrl(new URL(url)))e.preventDefault();});win.webContents.on('will-attach-webview',e=>e.preventDefault());win.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
win.webContents.on('will-prevent-unload',async event=>{const r=await dialog.showMessageBox(win,{type:'warning',message:'Ungespeicherte Änderungen',detail:'Zurück zur App, um zu speichern, oder Änderungen beim Beenden verwerfen.',buttons:['Zurück zur App','Änderungen verwerfen und beenden'],defaultId:0,cancelId:0});if(r.response===1){allowQuit=true;win.destroy();app.quit();}});
app.on('before-quit',event=>{if(!allowQuit&&win&&!win.isDestroyed()){event.preventDefault();win.close();}});
app.on('window-all-closed',()=>{allowQuit=true;app.quit();});
await win.loadURL('app://lopsta/index.html');
if(stdio){const {startMcp}=await import('./services/mcp-bridge-service.js');win.show();startMcp({license,workspace}).catch(()=>app.quit());}
if(!app.isPackaged&&process.env.LOPSTA_TEST_USER_DATA)globalThis.lopstaTest={workspace,license,settings,exports,win};



}).catch(error=>{console.error(error);dialog.showErrorBox('Lopsta Timesheet konnte nicht starten','Die App-Dateien oder Einstellungen konnten nicht geladen werden. Bitte die Installation prüfen.');app.exit(1);});

