export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d] = value.split('-').map(Number);
  return y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= [31,(y%4===0 && (y%100!==0 || y%400===0))?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
}
export function parseDate(input) {
  if(isDate(input)) return input;
  const m = typeof input === 'string' && /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(input);
  const compact = typeof input === 'string' && /^(\d{4})(\d{2})(\d{2})$/.exec(input);
  const value = m ? `${m[3]}-${m[2]}-${m[1]}` : compact ? `${compact[1]}-${compact[2]}-${compact[3]}` : null;
  return isDate(value) ? value : null;
}
export function parseTimestamp(input, date) {
  const result = (classification,canonicalValue=null) => ({input:input ?? null,canonicalValue,classification,message:classification==='invalid'?'Bitte ein reales Datum und eine Uhrzeit von 00:00 bis 23:59 eingeben.':null,suggestion:classification==='normalizable'?{replacement:canonicalValue,reason:'In das kanonische Format übernehmen.'}:null});
  if(input==='') return result('empty');
  if(typeof input!=='string') return result('invalid');
  let value=input;
  if(/^\d{2}:\d{2}$/.test(value)) value=`${parseDate(date)}T${value}`;
  const german=/^(\d{2})\.(\d{2})\.(\d{4})[T ](\d{2}:\d{2})$/.exec(value);
  if(german) value=`${german[3]}-${german[2]}-${german[1]}T${german[4]}`;
  const compact=/^(\d{2})(\d{2})(\d{4})T(\d{2})(\d{2})00$/.exec(value);
  if(compact) value=`${compact[3]}-${compact[2]}-${compact[1]}T${compact[4]}:${compact[5]}`;
  const m=/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if(!m || !isDate(m[1]) || +m[2]>23 || +m[3]>59) return result('invalid');
  // Local computer timezone, including DST. Reject nonexistent local clock times.
  const dt = localDate(value);
  if(localTimestamp(dt)!==value) return result('invalid');
  return result(value===input?'canonical':'normalizable',value);
}
export function localDate(value) { const [y,m,d,h,min]=value.split(/[-T:]/).map(Number); const dt=new Date(0); dt.setFullYear(y,m-1,d);dt.setHours(h,min,0,0);return dt; }
export function localTimestamp(dt) { const p=x=>String(x).padStart(2,'0');return `${String(dt.getFullYear()).padStart(4,'0')}-${p(dt.getMonth()+1)}-${p(dt.getDate())}T${p(dt.getHours())}:${p(dt.getMinutes())}`; }
export function toMinutes(value) { return localDate(value).getTime()/60000; }
export function addMinutes(value,minutes) { const dt=new Date(localDate(value).getTime()+minutes*60000); return Number.isFinite(dt.getTime())?localTimestamp(dt):null; }

export function parseDuration(value) {
  if(typeof value!=='string'||value==='')return null;
  const match=/^(\d{2,}):([0-5]\d)$/.exec(value);
  const minutes=match?Number(match[1])*60+Number(match[2]):/^\d+$/.test(value)?Number(value):NaN;
  return Number.isSafeInteger(minutes)&&minutes>=0?minutes:null;
}
export function formatDuration(minutes) {
  return Number.isSafeInteger(minutes)&&minutes>=0?String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0'):'—';
}
export function formatDate(value) {const date=parseDate(value);return date?date.slice(8,10)+'.'+date.slice(5,7)+'.'+date.slice(0,4):value||'—';}
export function formatTimestamp(value) {return value?formatDate(value.slice(0,10))+' '+value.slice(11,16):'—';}

export function matchesEntryDate(entry,query='') {
  const search=String(query).trim();
  if(!search)return true;
  const raw=typeof entry?.DATUM==='string'?entry.DATUM:'';
  const date=parseDate(raw);
  if(!date)return raw.includes(search);
  const requested=parseDate(search);
  if(requested)return date===requested;
  return [date,formatDate(date),date.replaceAll('-','')].some(value=>value.includes(search));
}
