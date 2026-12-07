import React,{useState} from 'react';
import {Dialog,DialogTitle,DialogContent,DialogActions,Button,TextField,MenuItem,Box,Typography,Alert,FormControlLabel,Checkbox} from '@mui/material';
import {deriveEntryView,lintTimesheetDocument,factors,parseAmount,parseDuration,durationMinutes,formatDuration,formatDate,formatTimestamp,formatAmount,canonicalizeEntry} from '@lopsta/timesheet';
import DateTimeField from '../../components/DateTimeField';
export default function EntryDialog({initial,meta,onClose,onApply,busy,focusField}){
 const [draft,setDraft]=useState(()=>{
  const copy={...initial,DATUM:formatDate(initial.DATUM),DAUER:initial.DAUER==null?'':typeof initial.DAUER==='number'?formatDuration(durationMinutes(initial.DAUER)):initial.DAUER,STUNDENSATZ:String(initial.STUNDENSATZ??'').replace('.',',')};
  for(const key of ['ANFANG','ENDE'])if(/^\d{4}-\d{2}-\d{2}T/.test(copy[key]))copy[key]=copy[key].slice(0,10)===initial.DATUM?copy[key].slice(11):formatTimestamp(copy[key]).replace(' ','T');
  return copy;
 }),[again,setAgain]=useState(false);
 const normalized=canonicalizeEntry(draft),view=deriveEntryView(normalized,{...meta,TAKTUNG:1});
 const issues=lintTimesheetDocument({META:meta,DATA:[normalized]}).issues.filter(i=>i.path.startsWith('/DATA/')&&i.code!=='TIME_NORMALIZABLE');
 const set=(f,v)=>setDraft(s=>({...s,[f]:v}));
 const problem=f=>issues.find(i=>i.field===f&&i.severity==='error');
 const field=(f,label,props={})=><TextField key={f} label={label} value={draft[f]??''} onChange={e=>set(f,e.target.value)} error={!!problem(f)} helperText={problem(f)?.message??' '} fullWidth slotProps={{inputLabel:{shrink:true}}} {...props}/>;
 const dateField=(f,label,kind)=><DateTimeField label={label} kind={kind} date={normalized.DATUM} value={draft[f]} onChange={v=>set(f,v)} error={!!problem(f)} helperText={problem(f)?.message??' '} disabled={busy} autoFocus={focusField?focusField===f:f==='DATUM'} placeholder={kind==='date'?'TT.MM.JJJJ':'HH:MM'}/>;
 const invalid=issues.some(i=>i.severity==='error')||parseAmount(draft.STUNDENSATZ)===null||(draft.DAUER!==''&&parseDuration(draft.DAUER)===null);
 return <Dialog open onClose={()=>!busy&&onClose()} fullWidth maxWidth="md" aria-labelledby="entry-title"><DialogTitle id="entry-title">Arbeitszeiteintrag</DialogTitle><DialogContent>
 <Box sx={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:2,pt:1}}>
 {dateField('DATUM','Datum','date')}{field('DAUER','Dauer',{placeholder:'HH:MM oder Minuten',onBlur:()=>{const m=parseDuration(draft.DAUER);if(m!==null)set('DAUER',formatDuration(m));}})}
 {dateField('ANFANG','Anfang','time')}{dateField('ENDE','Ende','time')}
 {field('STUNDENSATZ','Stundensatz (€)',{onBlur:()=>{const v=parseAmount(draft.STUNDENSATZ);if(v!==null)set('STUNDENSATZ',v.toFixed(2).replace('.',','));}})}
 <TextField select label="Satz" value={factors.includes(draft.SATZ)?draft.SATZ:'invalid'} onChange={e=>set('SATZ',Number(e.target.value))} error={!factors.includes(draft.SATZ)} slotProps={{inputLabel:{shrink:true}}}>{!factors.includes(draft.SATZ)&&<MenuItem value="invalid">Ungültiger Satz</MenuItem>}{factors.map(x=><MenuItem key={x} value={x}>{x.toFixed(2).replace('.',',')}</MenuItem>)}</TextField>
 <Box sx={{gridColumn:'1/-1'}}>{field('BESCHREIBUNG','Beschreibung',{multiline:true,minRows:2,maxRows:6})}</Box>
 <Box sx={{gridColumn:'1/-1'}}>{field('ID','Eintrags-ID',{slotProps:{inputLabel:{shrink:true},input:{readOnly:true}}})}</Box>
 <Box sx={{gridColumn:'1/-1',p:2,bgcolor:'background.default',borderRadius:1}}><Typography variant="h3">Berechnung</Typography><Typography>Dauer: {formatDuration(view.actualMinutes)} · Honorar: {formatAmount(deriveEntryView(normalized,{...meta,TAKTUNG:1}).amountDisplay)} €</Typography></Box>
 </Box>
 <Box sx={{display:'flex',flexDirection:'column',gap:1,mt:2}}>{issues.filter(i=>i.severity==='error').map(i=><Alert key={i.id} severity="error">{i.message}</Alert>)}</Box>
 <Typography variant="caption" color="text.secondary">Übernehmen ändert die Arbeitskopie. Gespeichert wird erst mit „Speichern“.</Typography>
 </DialogContent><DialogActions><FormControlLabel sx={{mr:'auto'}} control={<Checkbox checked={again} onChange={e=>setAgain(e.target.checked)}/>} label="Danach weiterer Eintrag"/><Button onClick={onClose}>Abbrechen</Button><Button variant="contained" disabled={busy||invalid} onClick={()=>onApply({...normalized,ID:initial.ID},again)}>Übernehmen</Button></DialogActions></Dialog>;
}
