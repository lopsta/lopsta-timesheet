import {call} from './client';import {actions} from '../state/store';
export const perform=(action,payload={})=>async(dispatch,getState)=>{
 if(getState().app.pending)return null;dispatch(actions.app.pending(true));
 try{
  if(action==='save')dispatch(actions.timesheet.status('pending'));
  const result=await call(action,payload);if(result.canceled)return result;
  if(['status','accept','revoke'].includes(action)){dispatch(actions.license.receive(result));if(result.gate.accepted){const settings=await call('settings');dispatch(actions.settings.receive(settings));if(!getState().workspace.context&&settings.baseDirectory?.available){const opened=await call('openDefault');dispatch(actions.workspace.changed(opened.context));dispatch(actions.workspace.receive(await call('list')));}}}
  if(['settings','behavior','clearLibrary','exportSettings'].includes(action))dispatch(actions.settings.receive(result));
  if(action==='selectLibrary')dispatch(actions.settings.receive(result.settings));
  if(action==='library')dispatch(actions.workspace.receive({library:result}));
  if(['openFolder','openFile','openLibraryFolder','openDefault'].includes(action)){dispatch(actions.workspace.changed(result.context));dispatch(actions.timesheet.close());dispatch(actions.workspace.receive(await call('list')));dispatch(actions.app.route('workspace'));if(result.document){dispatch(actions.timesheet.loaded(result.document));dispatch(actions.app.route('timesheet'));}}
  if(action==='list')dispatch(actions.workspace.receive(result));
  if(['get','create','save','rename'].includes(action)){dispatch(actions.timesheet.loaded(result));dispatch(actions.app.route('timesheet'));if(action!=='get')dispatch(actions.workspace.receive(await call('list')));}
  if(['renameFile','renameFolder'].includes(action)){if(getState().timesheet.documentId===result.documentId)dispatch(actions.timesheet.loaded(await call('get',{documentId:result.documentId})));dispatch(actions.workspace.receive(await call('list')));}
  if(action==='removeFolder'){if(result.removedDocumentIds.includes(getState().timesheet.documentId))dispatch(actions.timesheet.close());dispatch(actions.workspace.receive(await call('list')));}
  if(action==='newFolder')dispatch(actions.workspace.receive(await call('list')));
  if(['delete','trash'].includes(action)){if(getState().timesheet.documentId===payload.documentId)dispatch(actions.timesheet.close());dispatch(actions.workspace.receive(await call('list')));dispatch(actions.app.route('workspace'));}
  if(action==='export'){dispatch(actions.export.output(result));dispatch(actions.app.notice('Ausgabe erstellt: '+result.filename));}
  return result;
 }catch(e){const error={code:e.code??'OPERATION_FAILED',message:e.message??'Vorgang fehlgeschlagen. Ihre Änderungen bleiben erhalten. Bitte erneut versuchen.',status:e.status??'ERROR'};dispatch(actions.app.error(error));if(e.code==='LICENSE_NOT_ACCEPTED')dispatch(actions.license.lock());if(action==='save')dispatch(actions.timesheet.status('error'));return {error};}
 finally{dispatch(actions.app.pending(false));}
};

