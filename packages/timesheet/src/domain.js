import Decimal from 'decimal.js';
import {isDate,parseDate,parseTimestamp,toMinutes,addMinutes,localTimestamp,parseDuration,formatDuration} from './time.js';
import {createLopstaGuid,isLopstaGuid} from '@lopsta/lopsta-guid';
export const D = Decimal.clone({precision:80,rounding:Decimal.ROUND_HALF_UP});
export const object = v => v!==null && typeof v==='object' && !Array.isArray(v);
export const nonnegative = v => typeof v==='number' && Number.isFinite(v) && v>=0;
export const factors = Array.from({length:11},(_,i)=>i/10);
export const fields = ['ID','DATUM','ANFANG','ENDE','DAUER','STUNDENSATZ','SATZ','BESCHREIBUNG'];
export class TimesheetError extends Error { constructor(code){super(code);this.code=code;} }
export function createTimesheetDocument(meta={}) {return {META:{ID:createLopstaGuid(),NAME:meta.NAME??'Timesheet',MANDAT:meta.MANDAT??'',REGNR:meta.REGNR??'',TEXT:meta.TEXT??'',ZEITRAUM:meta.ZEITRAUM??{ANFANG:localTimestamp(new Date()),ENDE:''},STUNDENSATZ:meta.STUNDENSATZ??0,TAKTUNG:meta.TAKTUNG??5},DATA:[]};}
export function createTimesheetEntry(input={}, options={}) {
  const date=options.date ?? input.DATUM;
  if(!isDate(date)) throw new TimesheetError('DATE_INVALID');
  let id; const existing=new Set(options.existingIds??[]);let tries=0;
  do {id=(options.randomId??createLopstaGuid)();if(!isLopstaGuid(id))throw new TimesheetError('ID_SOURCE_INVALID');if(++tries>100)throw new TimesheetError('ID_COLLISION');}while(existing.has(id));
  return {ID:id,DATUM:input.DATUM??date,ANFANG:input.ANFANG??'',ENDE:input.ENDE??'',DAUER:input.DAUER??'',STUNDENSATZ:input.STUNDENSATZ??options.rate??0,SATZ:input.SATZ??1,BESCHREIBUNG:input.BESCHREIBUNG??''};
}
export function deriveEntryView(entry,meta={}) {
  const e=object(entry)?entry:{};
  const start=parseTimestamp(e.ANFANG,e.DATUM), end=parseTimestamp(e.ENDE,e.DATUM);
  const s=start.canonicalValue,t=end.canonicalValue;
  let actual=null,derivedStart=null,derivedEnd=null,issue=null;
  const minutes=durationMinutes(e.DAUER),explicit=minutes!==null?new D(minutes):null;
  const hasStart=e.ANFANG!=='' && e.ANFANG!==undefined, hasEnd=e.ENDE!=='' && e.ENDE!==undefined;
  if(hasStart && hasEnd) {
    if(s&&t) { const difference=toMinutes(t)-toMinutes(s);const simple=/^\d{2}:\d{2}$/.test(e.ANFANG)||/^\d{2}:\d{2}$/.test(e.ENDE);
      if(difference<=0) issue=simple?'SIMPLE_END_NOT_AFTER_START':'FULL_END_BEFORE_START'; else actual=new D(difference);
    } else issue='TIME_INVALID';
  } else if((hasStart&&!s)||(hasEnd&&!t)) issue='TIME_INVALID';
  else if(explicit!==null) { actual=explicit;if(s)derivedEnd=addMinutes(s,actual.toNumber());else if(t)derivedStart=addMinutes(t,actual.negated().toNumber()); }
  else issue='TIME_INSUFFICIENT';
  const billable=actual!==null && Number.isInteger(meta?.TAKTUNG) && meta.TAKTUNG>0 ? actual.div(meta.TAKTUNG).ceil().times(meta.TAKTUNG):null;
  const amount=billable!==null && nonnegative(e.STUNDENSATZ) && factors.includes(e.SATZ) ? new D(e.STUNDENSATZ).times(e.SATZ).times(billable).div(60):null;
  const safe=d=>d!==null&&Number.isFinite(d.toNumber())?d.toNumber():null;
  return {entry:entry??null,canonicalStart:s,canonicalEnd:t,derivedStart,derivedEnd,actualMinutes:safe(actual),billableMinutes:safe(billable),durationDisplay:actual===null?null:formatDuration(safe(actual)),billableDurationDisplay:billable===null?null:formatDuration(safe(billable)),amountDisplay:amount?.toFixed(2)??null,timeState:{start:start.classification,end:end.classification,issue}};
}
export function lintTimesheetDocument(value,options={}) {
  const issues=[];
  const add=(code,path,message,severity='error',suggestion=null)=>{const index=/^\/DATA\/(\d+)/.exec(path);const entry=index && value?.DATA?.[+index[1]];issues.push({id:`${code}:${path}`,severity,code,path,entryId:typeof entry?.ID==='string'?entry.ID:null,field:path.split('/').at(-1)||null,message,suggestion});};
  const suggest=(path,value,label,operation='replace')=>({label,operation,path,value});
  if(!object(value)){add('DOCUMENT_TYPE_INVALID','','Das Dokument muss ein JSON-Objekt sein. Über „JSON bearbeiten“ korrigieren.');return {issues};}
  for(const key of ['META','DATA'])if(!Object.hasOwn(value,key))add('DOCUMENT_FIELD_REQUIRED',`/${key}`,`${key} fehlt.`, 'error',suggest(`/${key}`,key==='META'?createTimesheetDocument().META:[],`${key} ergänzen`,'add'));
  for(const key of Object.keys(value))if(!['META','DATA'].includes(key)){const path='/'+key.replaceAll('~','~0').replaceAll('/','~1');add('DOCUMENT_FIELD_UNKNOWN',path,`Unbekanntes Feld „${key}“ bleibt erhalten.`,'warning',suggest(path,null,`Feld „${key}“ entfernen`,'remove'));}
  const meta=value.META;
  if(!object(meta)) add('META_TYPE_INVALID','/META','META muss ein Objekt sein.');
  else {
    if(typeof meta.NAME!=='string'||!meta.NAME.trim()||[...meta.NAME].length>120)add('META_NAME_INVALID','/META/NAME','Name mit 1 bis 120 Zeichen eingeben.');
    if(!nonnegative(meta.STUNDENSATZ))add('META_RATE_INVALID','/META/STUNDENSATZ','Nicht negativen Stundensatz eingeben.');
    if(!Number.isInteger(meta.TAKTUNG)||meta.TAKTUNG<=0)add('META_TAKTUNG_INVALID','/META/TAKTUNG','Taktung als positive ganze Minutenanzahl eingeben.');
    if(Object.hasOwn(meta,'ID')&&(typeof meta.ID!=='string'||!meta.ID.trim()||meta.ID.length>128))add('META_ID_INVALID','/META/ID','Eine nicht leere Dokument-ID mit höchstens 128 Zeichen verwenden.');
    for(const key of ['MANDAT','REGNR','TEXT'])if(Object.hasOwn(meta,key)&&typeof meta[key]!=='string')add('META_TEXT_INVALID','/META/'+key,key+' muss ein Text sein.');
    if(Object.hasOwn(meta,'ZEITRAUM')){
      if(!object(meta.ZEITRAUM))add('META_PERIOD_INVALID','/META/ZEITRAUM','ZEITRAUM muss ein Objekt mit ANFANG und ENDE sein.');
      else {
        for(const key of ['ANFANG','ENDE']){const parsed=parseTimestamp(meta.ZEITRAUM[key]);if(!['empty','canonical'].includes(parsed.classification))add('META_PERIOD_TIME_INVALID','/META/ZEITRAUM/'+key,'Vollständigen lokalen Zeitpunkt JJJJ-MM-TTTHH:mm verwenden oder die Grenze leer lassen.');}
        for(const key of Object.keys(meta.ZEITRAUM))if(!['ANFANG','ENDE'].includes(key))add('META_PERIOD_FIELD_UNKNOWN','/META/ZEITRAUM/'+key,'Unbekanntes Zeitraumfeld bleibt erhalten.','warning');
        const a=parseTimestamp(meta.ZEITRAUM.ANFANG).canonicalValue,b=parseTimestamp(meta.ZEITRAUM.ENDE).canonicalValue;
        if(a&&b&&a>b)add('META_PERIOD_ORDER_INVALID','/META/ZEITRAUM/ENDE','Das Ende des Bearbeitungszeitraums darf nicht vor dem Anfang liegen.');
      }
    }
    for(const key of Object.keys(meta))if(!['ID','NAME','MANDAT','REGNR','TEXT','ZEITRAUM','STUNDENSATZ','TAKTUNG'].includes(key))add('META_FIELD_UNKNOWN',`/META/${key.replaceAll('~','~0').replaceAll('/','~1')}`,`Unbekanntes Metafeld „${key}“ bleibt erhalten.`,'warning');
  }
  if(!Array.isArray(value.DATA))add('DATA_TYPE_INVALID','/DATA','DATA muss eine Liste sein. Über „JSON bearbeiten“ korrigieren.');
  else {
    if(value.DATA.length>50000)add('DOCUMENT_LIMIT_EXCEEDED','/DATA','Höchstens 50.000 Einträge je Dokument.');
    const counts=new Map();for(const e of value.DATA)if(typeof e?.ID==='string')counts.set(e.ID,(counts.get(e.ID)??0)+1);
    value.DATA.forEach((e,i)=>{
      const p=`/DATA/${i}`;
      if(!object(e)){add('ENTRY_TYPE_INVALID',p,'Eintrag muss ein Objekt sein. JSON bearbeiten oder diese Zeile entfernen.');return;}
      for(const f of fields)if(!Object.hasOwn(e,f))add('ENTRY_FIELD_REQUIRED',`${p}/${f}`,`Pflichtfeld ${f} fehlt.`);
      for(const f of Object.keys(e))if(!fields.includes(f)){const path=`${p}/${f.replaceAll('~','~0').replaceAll('/','~1')}`;add('ENTRY_FIELD_UNKNOWN',path,`Unbekanntes Feld „${f}“ bleibt erhalten.`,'warning',suggest(path,null,`„${f}“ entfernen`,'remove'));}
      if(typeof e.ID!=='string'||!e.ID.trim()||[...e.ID].length>128)add('ID_INVALID',`${p}/ID`,'Eine eindeutige, nicht leere ID eingeben.');
      if(counts.get(e.ID)>1)add('ID_DUPLICATE',`${p}/ID`,'ID ist mehrfach vorhanden. Eine neue ID vergeben.');
      if(!isDate(e.DATUM)){const date=parseDate(e.DATUM);add('DATE_INVALID',`${p}/DATUM`,'Ein reales Datum im Format JJJJ-MM-TT verwenden.',date?'suggestion':'error',date?suggest(`${p}/DATUM`,date,`Datum → ${date}`):null);}
      for(const [f,label] of [['ANFANG','Anfang'],['ENDE','Ende']]) {const parsed=parseTimestamp(e[f],e.DATUM);if(parsed.classification==='invalid')add('TIME_INVALID',`${p}/${f}`,`${label}: gültige Uhrzeit oder vollständigen Zeitpunkt eingeben.`);if(parsed.classification==='normalizable')add('TIME_NORMALIZABLE',`${p}/${f}`,`${label} kann verlustfrei vervollständigt werden.`,'suggestion',suggest(`${p}/${f}`,parsed.canonicalValue,`${label} → ${parsed.canonicalValue}`));}
      if(e.DAUER!==null&&e.DAUER!==''&&durationMinutes(e.DAUER)===null)add('DURATION_INVALID',`${p}/DAUER`,'Dauer als HH:MM oder ganze Minuten eingeben; das Feld darf leer bleiben.');
      if(!nonnegative(e.STUNDENSATZ))add('ENTRY_RATE_INVALID',`${p}/STUNDENSATZ`,'Stundensatz muss eine nicht negative Zahl sein.');
      if(!factors.includes(e.SATZ))add('FACTOR_INVALID',`${p}/SATZ`,'Satz zwischen 0,0 und 1,0 in Zehntelschritten auswählen.');
      if(typeof e.BESCHREIBUNG!=='string'||[...e.BESCHREIBUNG].length>20000)add('DESCRIPTION_INVALID',`${p}/BESCHREIBUNG`,'Beschreibung als Text bis 20.000 Zeichen eingeben.');
      const view=deriveEntryView(e,meta);
      if(view.timeState.issue && view.timeState.issue!=='TIME_INVALID')add(view.timeState.issue,`${p}/ENDE`,view.timeState.issue==='TIME_INSUFFICIENT'?'Anfang und Ende oder eine Dauer erfassen.':'Ende muss nach Anfang liegen. Tageswechsel nur mit vollständigen Zeitpunkten erfassen.');
      if(e.ANFANG===''&&e.ENDE===''&&durationMinutes(e.DAUER)!==null)add('DURATION_ONLY',`${p}/DAUER`,'Nur Dauer erfasst; ein konkreter Zeitraum ist nicht dokumentiert.','warning');
      if(view.canonicalStart&&view.canonicalEnd&&view.actualMinutes!==null&&durationMinutes(e.DAUER)!==null&&!new D(durationMinutes(e.DAUER)).eq(view.actualMinutes))add('DURATION_MISMATCH',`${p}/DAUER`,'Anfang und Ende bestimmen die Dauer; die zusätzlich erfasste Dauer weicht ab.','warning');
    });
  }
  issues.sort((a,b)=>a.path.localeCompare(b.path,'de',{numeric:true})||a.severity.localeCompare(b.severity)||a.code.localeCompare(b.code));
  return {issues};
}
export function applyCorrection(document,suggestion) {
  if(!suggestion||!['replace','remove','add'].includes(suggestion.operation))throw new TimesheetError('CORRECTION_INVALID');
  const copy=structuredClone(document);const parts=suggestion.path.split('/').slice(1).map(x=>x.replaceAll('~1','/').replaceAll('~0','~'));
  if(parts.some(x=>['__proto__','prototype','constructor'].includes(x))||!parts.length)throw new TimesheetError('CORRECTION_INVALID');
  let target=copy;for(const key of parts.slice(0,-1))target=target[key];const key=parts.at(-1);
  if(suggestion.operation==='remove'){if(Array.isArray(target))target.splice(+key,1);else delete target[key];}else target[key]=structuredClone(suggestion.value);return copy;
}
// Normalization is explicit: callers must pass the reviewed, individually accepted proposals.
export function normalizeTimesheetDocument(document,{acceptedSuggestions=[]}={}) {return acceptedSuggestions.reduce(applyCorrection,structuredClone(document));}
export function normalizeTimesheetEntry(entry,{acceptedSuggestions=[]}={}) {return normalizeTimesheetDocument(entry,{acceptedSuggestions});}
export function validateFilter(filter={}) {if(!object(filter)||Object.keys(filter).some(x=>!['from','to'].includes(x))||Object.values(filter).some(x=>!isDate(x))||(filter.from&&filter.to&&filter.from>filter.to))throw new TimesheetError('EXPORT_PERIOD_INVALID');return filter;}
export function selectEntries(document,filter={}) {validateFilter(filter);return (Array.isArray(document?.DATA)?document.DATA:[]).filter(e=>(!filter.from&&!filter.to)|| (isDate(e?.DATUM)&&(!filter.from||e.DATUM>=filter.from)&&(!filter.to||e.DATUM<=filter.to)));}
// Sort a view, retaining source indices so editing and selection still target
// the original DATA entries. Unknown dates/times stay last in either direction.
export function sortEntryItems(entries,direction='asc') {
  if(!['asc','desc'].includes(direction))throw new TimesheetError('SORT_DIRECTION_INVALID');
  const sign=direction==='asc'?1:-1;
  const compare=(a,b)=>a===b?0:a===null?1:b===null?-1:(a<b?-1:1)*sign;
  return entries.map((e,i)=>({e,i,date:parseDate(e?.DATUM),start:parseTimestamp(e?.ANFANG,e?.DATUM).canonicalValue??deriveEntryView(e,{TAKTUNG:1}).derivedStart}))
    .sort((a,b)=>compare(a.date,b.date)||compare(a.start,b.start)||a.i-b.i)
    .map(({e,i})=>({e,i}));
}
export function sortEntries(entries,direction='asc') {return sortEntryItems(entries,direction).map(({e})=>e);}
export function summarizeEntries(entries,meta) {let actual=new D(0),billable=new D(0),amount=new D(0),invalid=0;for(const e of entries){const v=deriveEntryView(e,meta);actual=actual.plus(v.actualMinutes??0);billable=billable.plus(v.billableMinutes??0);amount=amount.plus(v.amountDisplay??0);if(v.amountDisplay===null)invalid++;}return {actualMinutes:actual.toNumber(),billableMinutes:billable.toNumber(),amountDisplay:amount.toFixed(2),entryCount:entries.length,invalidCount:invalid};}
export function sanitizeName(value) {let name=String(value).replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'');if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))name='-'+name;return [...(name||'Timesheet')].slice(0,120).join('');}

// Numeric DAUER values in old files are hours; new entries use HH:MM strings.
export function durationMinutes(value) {return nonnegative(value)?new D(value).times(60).toDecimalPlaces(0).toNumber():parseDuration(value);}
export function parseAmount(value) {
  if(typeof value==='number')return nonnegative(value)?new D(value).toDecimalPlaces(2).toNumber():null;
  if(typeof value!=='string'||!/^\d+(?:[.,]\d+)?$/.test(value))return null;
  const amount=new D(value.replace(',','.')).toDecimalPlaces(2).toNumber();
  return Number.isFinite(amount)?amount:null;
}
export function formatAmount(value) {
  if(value===null||value===undefined||value==='')return '—';
  try{const parts=new D(value).toFixed(2).split('.');return parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+','+parts[1];}catch{return '—';}
}
export function canonicalizeEntry(entry) {
  const result={...entry},date=parseDate(entry.DATUM);if(date)result.DATUM=date;
  for(const key of ['ANFANG','ENDE']){const time=parseTimestamp(entry[key],date);if(time.canonicalValue)result[key]=time.canonicalValue;}
  if(typeof entry.DAUER==='string'&&parseDuration(entry.DAUER)!==null)result.DAUER=formatDuration(parseDuration(entry.DAUER));
  const rate=parseAmount(entry.STUNDENSATZ);if(rate!==null)result.STUNDENSATZ=rate;
  return result;
}
export function prepareDocument(document,filename,now=localTimestamp(new Date())) {
  const result=structuredClone(document);
  if(object(result?.META)) {
    result.META.NAME=filename.replace(/\.json$/i,'');
    const period=result.META.ZEITRAUM;
    if(!period)result.META.ZEITRAUM={ANFANG:now,ENDE:''};
    else if(object(period)){if(!period.ANFANG)period.ANFANG=now;for(const key of ['ANFANG','ENDE']){const d=parseDate(period[key]);const parsed=parseTimestamp(d?d+'T'+now.slice(11):period[key]);if(parsed.canonicalValue)period[key]=parsed.canonicalValue;}}
    const rate=parseAmount(result.META.STUNDENSATZ);if(rate!==null)result.META.STUNDENSATZ=rate;
  }
  if(Array.isArray(result?.DATA))result.DATA=result.DATA.map(e=>object(e)?canonicalizeEntry(e):e);
  return result;
}
