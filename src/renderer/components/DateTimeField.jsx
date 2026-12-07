import React,{useRef} from 'react';
import {TextField,InputAdornment,IconButton,Tooltip,Box} from '@mui/material';
import {AccessTime,CalendarMonth,Schedule} from './icons';
import {parseDate,parseTimestamp,formatDate,formatTimestamp,localTimestamp} from '@lopsta/timesheet';
export default function DateTimeField({label,value='',onChange,kind='date',date,disabled,...props}) {
 const datePicker=useRef(null),timePicker=useRef(null);
 const now=()=>localTimestamp(new Date());
 const canonical=kind==='date'?parseDate(value):parseTimestamp(value,date).canonicalValue;
 const pickDate=v=>{if(!v)return;onChange(kind==='date'?formatDate(v):formatTimestamp(v+'T'+(canonical?.slice(11)||now().slice(11))));};
 const pickTime=v=>{if(!v)return;onChange(kind==='time'?v:formatTimestamp((canonical?.slice(0,10)||now().slice(0,10))+'T'+v));};
 const normalize=()=>{if(kind==='date'){const d=parseDate(value);if(d)onChange(formatDate(d));}else if(kind==='timestamp'){const d=parseDate(value);if(d)onChange(formatTimestamp(d+'T'+now().slice(11)));}};
 return <TextField {...props} label={label} value={value} disabled={disabled} onChange={e=>onChange(e.target.value)} onBlur={normalize} fullWidth slotProps={{inputLabel:{shrink:true},input:{endAdornment:<InputAdornment position="end">
  {kind!=='time'&&<Tooltip title="Datum auswählen"><IconButton disabled={disabled} size="small" aria-label={label+' – Datum auswählen'} onClick={()=>datePicker.current.showPicker()}><CalendarMonth fontSize="small"/></IconButton></Tooltip>}
  {kind!=='date'&&<Tooltip title="Uhrzeit auswählen"><IconButton disabled={disabled} size="small" aria-label={label+' – Uhrzeit auswählen'} onClick={()=>timePicker.current.showPicker()}><Schedule fontSize="small"/></IconButton></Tooltip>}
  <Tooltip title="Jetzt"><IconButton disabled={disabled} size="small" aria-label={label+' – Jetzt'} onClick={()=>onChange(kind==='date'?formatDate(now().slice(0,10)):kind==='time'&&parseDate(date)===now().slice(0,10)?now().slice(11):formatTimestamp(now()).replace(' ','T'))}><AccessTime fontSize="small"/></IconButton></Tooltip>
  <Box component="input" ref={datePicker} type="date" tabIndex={-1} aria-hidden="true" value={kind==='date'?canonical??'':canonical?.slice(0,10)??''} onChange={e=>pickDate(e.target.value)} sx={{position:'absolute',width:0,height:0,opacity:0,p:0,border:0}}/>
  <Box component="input" ref={timePicker} type="time" tabIndex={-1} aria-hidden="true" value={canonical?.slice(11)??''} onChange={e=>pickTime(e.target.value)} sx={{position:'absolute',width:0,height:0,opacity:0,p:0,border:0}}/>
 </InputAdornment>}}}/>;
}
