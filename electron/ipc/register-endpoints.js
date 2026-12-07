import {EndpointRegistry,IpcPublicError} from '@lopsta/electron-ipc';
import {TimesheetError} from '@lopsta/timesheet';
import {contracts} from './contracts.js';
const messages={
DEFAULT_WORKSPACE_MISSING:'Bitte in den Einstellungen einen Standard-Workspace festlegen.',
EXPORT_LAYOUT_INVALID:'Bitte Ausrichtung, Schrift und Seitenränder prüfen.',

PATH_NOT_ALLOWED:'Die Datei liegt außerhalb des freigegebenen Kontextes. Bitte den gewünschten Ordner oder die Datei erneut öffnen.',
DOCUMENT_NOT_FOUND:'Die Datei ist nicht mehr verfügbar. Bitte die Liste aktualisieren oder erneut öffnen.',
TIMESHEET_CONTEXT_NOT_OPEN:'Bitte zuerst einen Timesheet-Ordner oder eine Timesheet-Datei öffnen.',
EXTERNAL_MODIFICATION_CONFLICT:'Die Datei wurde außerhalb der App verändert. Ihre Änderungen bleiben erhalten. Neu laden oder das Ersetzen ausdrücklich bestätigen.',
JSON_SYNTAX_INVALID:'Die Datei enthält ungültiges JSON. Bitte die JSON-Syntax in einem Texteditor korrigieren und erneut öffnen.',
EXPORT_TARGET_EXISTS:'Die Ausgabe existiert bereits. Bitte einen anderen Dateinamen wählen.',
DOCUMENT_BUSY:'Die Datei wird gerade geschrieben. Ihre Änderungen bleiben erhalten. Bitte erneut speichern.',
TARGET_EXISTS:'Dieser Name ist bereits vergeben. Bitte einen anderen Namen wählen.',
NAME_INVALID:'Bitte einen gültigen Namen mit 1 bis 120 Zeichen eingeben.',
META_INVALID:'Stundensatz und Taktung prüfen. Ihre Änderungen bleiben erhalten.',
EXPORT_PERIOD_INVALID:'Bitte einen gültigen Zeitraum eingeben. Beginn darf nicht nach Ende liegen.'
};
export function registerEndpoints({license,settings,workspace,timesheet,exports,quit,contact}){
const handlers={
'app.contact':contact,'app.quit':quit,'license.getText':()=>license.definition,'license.getStatus':()=>license.status(),'license.accept':p=>license.accept(p.conditions),'license.revoke':()=>license.revoke(),
'settings.get':()=>settings.safe(),'settings.saveExport':async p=>{await settings.set('exportLayout',p.exportLayout);return settings.safe();},'workspace.openDefault':()=>workspace.openDefault(),'timesheet.file.rename':p=>timesheet.renameFile(p),'timesheet.folder.rename':p=>timesheet.renameFolder(p),'timesheet.folder.remove':p=>timesheet.removeFolder(p),'settings.saveBehavior':async p=>{await settings.set('warnDurationOnly',p.warnDurationOnly);return settings.safe();},
'timesheet.library.select':()=>workspace.selectLibrary(),'timesheet.library.clear':()=>workspace.clearLibrary(),'timesheet.library.list':p=>workspace.listLibrary(p.parentFolderId),'timesheet.library.openFolder':p=>workspace.openLibraryFolder(p.folderId),
'timesheet.folder.open':()=>workspace.choose('folder'),'timesheet.document.open':()=>workspace.choose('file'),'timesheet.folder.create':p=>timesheet.createFolder(p),
'timesheet.document.list':p=>workspace.list(p.folderId,p.anchorFolderId),'timesheet.document.get':p=>timesheet.get(p),'timesheet.document.create':p=>timesheet.create(p),'timesheet.document.save':p=>timesheet.save(p),'timesheet.document.rename':p=>timesheet.rename(p),'timesheet.document.trash':p=>timesheet.trash(p),'timesheet.document.delete':p=>timesheet.delete(p),'timesheet.export.create':p=>exports.create(p),'timesheet.export.open':p=>exports.open(p)
};
const registry=new EndpointRegistry();let writing=false;
for(const [route,c] of Object.entries(contracts))registry.register({route,types:[c.type],validateRequest:c.validateRequest,validateResponse:c.validateResponse,handler:async ({message})=>{
 if(!route.startsWith('license.')&&route!=='app.quit')await license.require();
 if(c.type==='COMMAND'&&writing)throw new IpcPublicError('OPERATION_PENDING','Ein Vorgang läuft bereits. Bitte kurz warten.');
 if(c.type==='COMMAND')writing=true;
 try{return await handlers[route](message.PAYLOAD);}catch(e){if(e instanceof IpcPublicError)throw e;const code=e instanceof TimesheetError?e.code:'OPERATION_FAILED';throw new IpcPublicError(code,messages[code]??'Der Vorgang konnte nicht abgeschlossen werden. Ihre lokalen Änderungen bleiben erhalten. Bitte Zugriffsrechte prüfen und erneut versuchen.');}finally{if(c.type==='COMMAND')writing=false;}
}});
return registry;
}

