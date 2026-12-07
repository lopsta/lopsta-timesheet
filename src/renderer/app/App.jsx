import React,{useState,useEffect,useRef} from 'react';
import {useDispatch,useSelector} from 'react-redux';
import {Box,Typography,Button,Dialog,DialogTitle,DialogContent,DialogActions,TextField,Menu,MenuItem,Divider,Alert,Snackbar,LinearProgress} from '@mui/material';
import {createTimesheetEntry,object,applyCorrection,localTimestamp,parseAmount,parseDate} from '@lopsta/timesheet';
import {actions,store} from '../state/store';import {perform} from '../ipc/thunks';import {subscribe} from '../ipc/client';
import LopstaAppShell from '../layout/LopstaAppShell';import LicensePage from '../features/license/LicensePage';import WorkspacePane from '../features/workspace/WorkspacePane';import Editor from '../features/timesheet/Editor';import EntryDialog from '../features/timesheet/EntryDialog';import LinterPanel from '../features/timesheet/LinterPanel';import ExportPage from '../features/export/ExportPage';import SettingsPage from '../features/settings/SettingsPage';import {ConfirmDialog,ErrorState,EmptyState,LopstaPanel} from '../components/primitives';

export default function App(){
 const dispatch=useDispatch(),s=useSelector(x=>x),doc=s.timesheet,busy=s.app.pending;
 const [entry,setEntry]=useState(null),[form,setForm]=useState(null),[confirm,setConfirm]=useState(null),[anchor,setAnchor]=useState(null),[formError,setFormError]=useState('');
 const resolver=useRef(null),panelRef=useRef(null);
 const op=(name,payload)=>dispatch(perform(name,payload));const edit=value=>dispatch(actions.timesheet.edit(value));
 const ask=(title,text,options)=>new Promise(resolve=>{resolver.current=resolve;setConfirm({title,text,options});});
 const resolve=value=>{setConfirm(null);const done=resolver.current;resolver.current=null;done?.(value);};
 const cancel={label:'Abbrechen',value:'cancel'};
 useEffect(()=>{op('status');return subscribe(context=>dispatch(actions.workspace.receive({context})),()=>{});},[]);
 async function save(){
  const current=store.getState().timesheet;if(!current.documentId)return false;if(!current.dirty)return true;
  const n=current.lint.issues.filter(i=>i.code==='DURATION_ONLY').length;
  if(n&&store.getState().settings.warnDurationOnly){const result=await ask('Dauer ohne Anfang und Ende',n+' Einträge enthalten nur eine Dauer. Die Dauer wird verwendet; ein konkreter Zeitraum ist nicht dokumentiert.',[cancel,{label:'Trotzdem speichern',value:'save',primary:true}]);if(result!=='save')return false;}
  const request={documentId:current.documentId,document:current.workingDocument,expectedRevision:current.revision};
  let result=await op('save',request);
  if(result?.error?.code==='EXTERNAL_MODIFICATION_CONFLICT'){
   const decision=await ask('Datei wurde außerhalb der App verändert','Ihre lokalen Änderungen sind weiterhin vorhanden. Neu laden verwirft sie zugunsten des Dateistands.',[cancel,{label:'Neu laden',value:'reload'},{label:'Trotzdem ersetzen',value:'replace',danger:true}]);
   if(decision==='reload'){await op('get',{documentId:current.documentId});return false;}
   if(decision==='replace'){const second=await ask('Externen Stand ersetzen?','Der aktuelle Dateistand wird durch Ihre Arbeitskopie ersetzt. Diese Entscheidung überschreibt die externe Änderung.',[cancel,{label:'Ersetzen bestätigen',value:'replace',danger:true}]);if(second==='replace')result=await op('save',{...request,conflictDecision:'replace'});}
  }
  return !!result&&!result.error&&!store.getState().timesheet.dirty;
 }
 async function guard(action){
  if(store.getState().app.pending)return;
  if(store.getState().timesheet.dirty){const answer=await ask('Ungespeicherte Änderungen','Vor dem Fortfahren die Änderungen speichern oder bewusst verwerfen?',[{label:'Speichern',value:'save',primary:true},{label:'Verwerfen',value:'discard'},cancel]);if(answer==='cancel')return;if(answer==='save'&&!await save())return;if(answer==='discard')edit(structuredClone(store.getState().timesheet.persistedDocument));}
  await action();
 }
 const route=next=>guard(()=>dispatch(actions.app.route(next)));
 const newEntry=(index,focusField)=>{
  if(index!==undefined&&!object(doc.workingDocument?.DATA?.[index])){setForm({type:'json',text:JSON.stringify(doc.workingDocument,null,2),title:'Dokument als JSON bearbeiten'});return;}
  const initial=index!==undefined?structuredClone(doc.workingDocument.DATA[index]):createTimesheetEntry({}, {date:localTimestamp(new Date()).slice(0,10),rate:doc.workingDocument?.META?.STUNDENSATZ??0,existingIds:(doc.workingDocument?.DATA??[]).map(e=>e?.ID)});
  setEntry({initial,index,focusField,key:crypto.randomUUID()});
 };
 const applyEntry=(value,again)=>{const next=structuredClone(store.getState().timesheet.workingDocument);if(entry.index===undefined)next.DATA.push(value);else next.DATA[entry.index]=value;edit(next);setEntry(null);if(again)setTimeout(()=>newEntry(),0);};
 const showForm=type=>{setFormError('');if(type==='newDocument')setForm({type,title:'Neues Timesheet',name:'',date:localTimestamp(new Date()).slice(0,10),rate:'550',interval:'5'});if(type==='newFolder')setForm({type,title:'Neuer Unterordner',name:''});if(type==='rename')setForm({type,title:'Timesheet umbenennen',name:doc.workingDocument?.META?.NAME??''});if(type==='json')setForm({type,title:'Dokument als JSON bearbeiten',text:JSON.stringify(doc.workingDocument,null,2)});};
 async function submitForm(){
  try{
   if(form.type==='json'){edit(JSON.parse(form.text));setForm(null);return;}
   if(!form.name.trim()||[...form.name].length>120){setFormError('Bitte einen Namen mit 1 bis 120 Zeichen eingeben.');return;}
   if(['renameFile','renameFolder'].includes(form.type)){const result=await op(form.type,{name:form.name,...(form.type==='renameFile'?{documentId:form.item.documentId}:{folderId:form.item.folderId})});if(result&&!result.error)setForm(null);else setFormError(result?.error?.message??'Vorgang läuft bereits.');return;}if(form.type==='rename'){const next=structuredClone(doc.workingDocument);if(!object(next?.META)){setFormError('META zuerst über „JSON bearbeiten“ korrigieren.');return;}next.META.NAME=form.name;edit(next);setForm(null);return;}
   const r=await op(form.type==='newDocument'?'create':'newFolder',form.type==='newDocument'?{name:form.name,startDate:parseDate(form.date),meta:{STUNDENSATZ:parseAmount(form.rate),TAKTUNG:Number(form.interval)}}:{name:form.name});
   if(r&&!r.error)setForm(null);else setFormError(r?.error?.message??'Vorgang läuft bereits.');
  }catch{setFormError('Das JSON ist syntaktisch ungültig. Bitte Klammern, Anführungszeichen und Kommas prüfen.');}
 }
 const removeEntries=async indices=>{
  const selected=[...new Set(indices)].filter(i=>Number.isInteger(i)&&i>=0&&i<(store.getState().timesheet.workingDocument?.DATA?.length??0));
  if(!selected.length)return;
  const answer=await ask(selected.length===1?'Arbeitszeiteintrag löschen':'Arbeitszeiteinträge löschen',selected.length+' Einträge werden aus der Arbeitskopie entfernt. Erst Speichern ändert die Datei.',[cancel,{label:selected.length===1?'Eintrag löschen':'Einträge löschen',value:'remove',danger:true}]);
  if(answer==='remove'){const next=structuredClone(store.getState().timesheet.workingDocument);next.DATA=next.DATA.filter((_e,i)=>!selected.includes(i));edit(next);dispatch(actions.ui.set({selectedEntry:null}));}
 };
 const removeEntry=()=>removeEntries([store.getState().ui.selectedEntry]);
 const renameItem=(item,type)=>guard(()=>{setFormError('');setForm({type:type==='folder'?'renameFolder':'renameFile',title:type==='folder'?'Ordner umbenennen':'Datei umbenennen',name:item.name??item.filename,item});});
 const removeItem=(item,type)=>guard(async()=>{
  const name=item.name??item.filename;
  const answer=await ask(type==='folder'?'Ordner löschen':'Datei löschen',name+(type==='folder'?': Alle enthaltenen Unterordner, Timesheets und sonstigen Dateien werden mit entfernt.':': Alle Inhalte dieser Datei werden entfernt.')+' Wählen Sie den Papierkorb oder endgültiges Löschen.',[cancel,{label:'In den Papierkorb',value:'trash'},{label:'Endgültig löschen',value:'delete',danger:true}]);
  if(!['trash','delete'].includes(answer))return;
  if(type==='folder')await op('removeFolder',{folderId:item.folderId,mode:answer,confirmation:true});
  else await op(answer,{documentId:item.documentId,...(answer==='delete'?{confirmation:true}:{})});
 });
 const exportFile=async format=>{if(doc.dirty&&!await save())return;await op('export',{documentId:store.getState().timesheet.documentId,format,filter:s.export.filter,columns:s.export.columns,sortDirection:s.ui.sortDirection});};
 const revoke=()=>op('revoke');
 const onAction=name=>{if(name==='quit')guard(()=>op('quit'));else if(name==='lint'){dispatch(actions.ui.set({lintOpen:true}));setTimeout(()=>document.getElementById('linter-heading')?.focus(),0);}else guard(()=>showForm(name));};
 useEffect(()=>{const handler=e=>{if(!store.getState().license.gate.accepted)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!entry&&!form&&!confirm)save();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='n'&&doc.documentId&&s.app.route==='timesheet'){e.preventDefault();if(!entry&&!form&&!confirm)newEntry();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();document.getElementById(s.app.route==='workspace'?'workspace-search':'entry-search')?.focus();}if(e.key==='Delete'&&e.target.tagName==='TR')removeEntry();};window.addEventListener('keydown',handler);const unload=e=>{if(store.getState().timesheet.dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',unload);return ()=>{window.removeEventListener('keydown',handler);window.removeEventListener('beforeunload',unload);};},[doc,entry,form,confirm,s.app.route]);
 const workspaceProps={workspace:s.workspace,settings:s.settings,busy,onOpenFolder:()=>guard(()=>op('openFolder')),onOpenFile:()=>guard(()=>op('openFile')),onDefault:()=>guard(()=>op('openDefault')),onNew:()=>guard(()=>showForm('newDocument')),onGet:id=>guard(()=>op('get',{documentId:id})),onList:()=>op('list'),onSelectFolder:folderId=>op('list',{folderId,anchorFolderId:folderId}),onFolder:folderId=>op('list',{folderId}),onNewFolder:()=>guard(()=>showForm('newFolder')),onRename:renameItem,onRemove:removeItem};
 const overlays=<><ConfirmDialog dialog={confirm} onResolve={resolve} busy={busy}/>{entry&&<EntryDialog key={entry.key} {...entry} meta={doc.workingDocument?.META} busy={busy} onClose={()=>setEntry(null)} onApply={applyEntry}/>}<Dialog open={!!form} onClose={()=>!busy&&setForm(null)} fullWidth maxWidth={form?.type==='json'?'md':'sm'} aria-labelledby="form-title"><DialogTitle id="form-title">{form?.title}</DialogTitle><DialogContent><Box component="form" id="details-form" onSubmit={e=>{e.preventDefault();submitForm();}} sx={{display:'flex',flexDirection:'column',gap:2,pt:1}}>{form?.type==='json'?<><Alert severity="info">Alle Originalwerte bleiben erhalten. Änderungen werden in die Arbeitskopie übernommen und können anschließend gespeichert werden.</Alert><TextField label="JSON-Dokument" multiline minRows={14} maxRows={22} value={form.text} onChange={e=>setForm({...form,text:e.target.value})} slotProps={{input:{className:'mono'}}}/></>:<><TextField autoFocus label="Name" value={form?.name??''} onChange={e=>setForm({...form,name:e.target.value})}/>{form?.type==='newDocument'&&<><TextField label="Anfangsdatum" type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} slotProps={{inputLabel:{shrink:true}}}/><Box sx={{display:'flex',gap:2}}><TextField label="Stundensatz (€)" value={form.rate} onChange={e=>setForm({...form,rate:e.target.value})}/><TextField label="Taktung (Min.)" value={form.interval} onChange={e=>setForm({...form,interval:e.target.value})}/></Box></>}</>}{formError&&<Alert severity="error">{formError}</Alert>}</Box></DialogContent><DialogActions><Button disabled={busy} onClick={()=>setForm(null)}>Abbrechen</Button><Button type="submit" form="details-form" variant="contained" disabled={busy}>{['json','rename','renameFile','renameFolder'].includes(form?.type)?'Übernehmen':'Anlegen'}</Button></DialogActions></Dialog><Snackbar open={!!s.app.notice} autoHideDuration={5000} onClose={()=>dispatch(actions.app.notice(null))} message={s.app.notice}/></>;
 if(!s.license.gate.accepted)return <><LicensePage license={s.license} error={s.app.error} busy={busy} onAccept={payload=>op('accept',payload)} onQuit={()=>op('quit')}/>{overlays}</>;
 return <LopstaAppShell route={s.app.route} context={s.workspace.context} doc={doc} onRoute={route} onAction={onAction}>{busy&&<LinearProgress aria-label="Vorgang läuft" sx={{flexShrink:0}}/>}<ErrorState error={s.app.error} onClose={()=>dispatch(actions.app.error(null))}/>
 {s.app.route==='settings'?<SettingsPage settings={s.settings} license={s.license} busy={busy} onBehavior={warnDurationOnly=>op('behavior',{warnDurationOnly})} onSelect={()=>op('selectLibrary')} onClear={()=>op('clearLibrary')} onRevoke={revoke} onAccept={payload=>op("accept",payload)} onQuit={()=>op("quit")} onExportSettings={exportLayout=>op('exportSettings',{exportLayout})}/>:
 s.app.route==='export'&&doc.documentId?<ExportPage sortDirection={s.ui.sortDirection} onSortDirection={sortDirection=>dispatch(actions.ui.set({sortDirection}))} layout={s.settings.exportLayout} doc={doc} options={s.export} busy={busy} onFilter={f=>dispatch(actions.export.filter(f))} onColumns={c=>dispatch(actions.export.columns(c))} onExport={exportFile} onOpen={outputId=>op('openOutput',{outputId})}/>:
 s.app.route==='timesheet'&&doc.documentId?<Box sx={{flex:1,minHeight:0,display:'flex',flexDirection:'column',gap:1}}><Editor sortDirection={s.ui.sortDirection} onSortDirection={sortDirection=>dispatch(actions.ui.set({sortDirection}))} doc={doc} busy={busy} search={s.ui.search} onSearch={search=>dispatch(actions.ui.set({search}))} onEdit={edit} onEntry={newEntry} onSave={save} onJson={()=>showForm('json')} selected={s.ui.selectedEntry} onSelect={selectedEntry=>dispatch(actions.ui.set({selectedEntry}))} onDeleteEntries={removeEntries} onLint={()=>dispatch(actions.ui.set({lintOpen:!s.ui.lintOpen}))}/>{s.ui.lintOpen&&<LinterPanel issues={doc.lint.issues} onFocus={i=>{const m=/^\/DATA\/(\d+)/.exec(i.path);if(m)newEntry(+m[1],i.field);else showForm('json');}} onApply={suggestion=>edit(applyCorrection(doc.workingDocument,suggestion))} onClose={()=>dispatch(actions.ui.set({lintOpen:false}))}/>}</Box>:
 s.app.route==='workspace'?<WorkspacePane {...workspaceProps}/>:
 <LopstaPanel sx={{flex:1}}><EmptyState title="Kein Timesheet geöffnet" actions={<Button variant="contained" onClick={()=>route('workspace')}>Zur Bibliothek</Button>}>Öffnen Sie ein Timesheet in der Bibliothek.</EmptyState></LopstaPanel>}
 {overlays}</LopstaAppShell>;
}

