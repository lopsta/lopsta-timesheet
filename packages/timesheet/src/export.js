import {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,HeadingLevel,AlignmentType,VerticalAlign,TableLayoutType} from 'docx';
import {deriveEntryView,selectEntries,sortEntries,summarizeEntries,lintTimesheetDocument,TimesheetError,formatAmount} from './domain.js';
import {formatDate,formatDuration,localTimestamp} from './time.js';
export const exportFonts=['Arial','Calibri','Times New Roman','Verdana','Georgia','Inter'];
export const defaultExportLayout={orientation:'portrait',margins:{top:16,right:16,bottom:16,left:16},fontFamily:'Arial'};
export const exportLayoutSchema={type:'object',additionalProperties:false,required:['orientation','margins','fontFamily'],properties:{orientation:{enum:['portrait','landscape']},fontFamily:{enum:exportFonts},margins:{type:'object',additionalProperties:false,required:['top','right','bottom','left'],properties:Object.fromEntries(['top','right','bottom','left'].map(k=>[k,{type:'number',minimum:0,maximum:50}]))}}};
export function normalizeExportLayout(input={}){
 const layout={...defaultExportLayout,...input,margins:{...defaultExportLayout.margins,...input?.margins}};
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['orientation','margins','fontFamily'].includes(k))||!['portrait','landscape'].includes(layout.orientation)||!exportFonts.includes(layout.fontFamily)||Object.keys(layout.margins).some(k=>!['top','right','bottom','left'].includes(k))||Object.values(layout.margins).some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0||v>50))throw new TimesheetError('EXPORT_LAYOUT_INVALID');
 return layout;
}
export const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createExportView({document,filter={},columns={},layout={},sortDirection='asc'}) {
 if(Object.keys(columns).some(k=>!['showStart','showEnd'].includes(k))||Object.values(columns).some(v=>typeof v!=='boolean'))throw new TimesheetError('EXPORT_COLUMNS_INVALID');
 const entries=sortEntries(selectEntries(document,filter),sortDirection),issues=lintTimesheetDocument(document).issues,meta=document?.META,string=v=>typeof v==='string'?v:'';
 return {timesheetName:string(meta?.NAME)||'Unbenanntes Timesheet',mandate:string(meta?.MANDAT),reference:string(meta?.REGNR),text:string(meta?.TEXT),validity:{from:string(meta?.ZEITRAUM?.ANFANG),to:string(meta?.ZEITRAUM?.ENDE)||localTimestamp(new Date())},documentId:string(meta?.ID),layout:normalizeExportLayout(layout),period:{from:filter.from??null,to:filter.to??null,label:filter.from||filter.to?(filter.from?formatDate(filter.from):'Beginn')+' – '+(filter.to?formatDate(filter.to):'Ende'):'Alle Einträge'},columns:{showStart:true,showEnd:true,...columns},rows:entries.map(e=>deriveEntryView(e,meta)),summary:summarizeEntries(entries,meta),lintSummary:{errors:issues.filter(x=>x.severity==='error').length,warnings:issues.filter(x=>x.severity==='warning').length,suggestions:issues.filter(x=>x.severity==='suggestion').length}};
}
export function exportCells(view) {
 const headers=['Datum'];if(view.columns.showStart)headers.push('Anfang');if(view.columns.showEnd)headers.push('Ende');headers.push('Dauer','Beschreibung','Stundensatz','Satz','Honorar €');
 const rows=view.rows.map(v=>{const e=v.entry,r=[formatDate(e?.DATUM)];for(const k of ['Start','End'])if(view.columns['show'+k])r.push((v['canonical'+k]??v['derived'+k])?.slice(11)??'—');r.push(v.billableDurationDisplay??'—',String(e?.BESCHREIBUNG??'Ungültiger Eintrag'),formatAmount(e?.STUNDENSATZ),formatAmount(e?.SATZ),formatAmount(v.amountDisplay));return r;});return {headers,rows};
}
const right=h=>['Stundensatz','Satz','Honorar €'].includes(h);
export const fixedColumnWidths={Datum:20,Anfang:16,Ende:16,Dauer:16,Stundensatz:22,Satz:10,'Honorar €':24};
const columnWidths=(headers,layout)=>{const available=(layout.orientation==='portrait'?210:297)-layout.margins.left-layout.margins.right;const fixed=headers.reduce((s,h)=>s+(fixedColumnWidths[h]??0),0);return headers.map(h=>fixedColumnWidths[h]??Math.max(12,available-fixed));};
const periodDate=value=>formatDate(value?.slice(0,10));
const metaLines=view=>[view.mandate&&'Mandat: '+view.mandate,view.reference&&'Referenznummer: '+view.reference,(view.validity.from||view.validity.to)&&'Bearbeitungszeitraum: '+periodDate(view.validity.from)+' – '+periodDate(view.validity.to)].filter(Boolean);
const summary=view=>'Einträge: '+view.summary.entryCount+' · Gesamtdauer: '+formatDuration(view.summary.billableMinutes)+' · Honorar insgesamt: '+formatAmount(view.summary.amountDisplay)+' €';
export function createHtmlExport(view,{sortDirection,sortDisabled=false}={}) {
 const {headers,rows}=exportCells(view),layout=normalizeExportLayout(view.layout),m=layout.margins,margin=[m.top,m.right,m.bottom,m.left].map(v=>v+'mm').join(' ');
 const width=layout.orientation==='portrait'?210:297,height=layout.orientation==='portrait'?297:210;
 const sortHeader=sortDirection?'<th aria-sort="'+(sortDirection==='asc'?'ascending':'descending')+'"><button id="sort-date" type="button" aria-label="Datum: '+(sortDirection==='asc'?'absteigend':'aufsteigend')+' sortieren"'+(sortDisabled?' disabled':'')+'>Datum <span aria-hidden="true">'+(sortDirection==='asc'?'↑':'↓')+'</span></button></th>':null;
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src \'self\'; style-src \'unsafe-inline\'"><title>Timesheet</title><style>@page{size:A4 '+layout.orientation+';margin:'+margin+'}*{box-sizing:border-box}body{font:9pt "'+layout.fontFamily+'",sans-serif;color:#1f1f1f;margin:0}h1{font-size:18pt}h2{font-size:12pt}p{white-space:pre-wrap}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{padding:4px;border:1px solid #d5d5d5;text-align:left;vertical-align:top;white-space:nowrap}th{font-size:8pt;background:#f7f7f7;white-space:normal;overflow-wrap:anywhere}#sort-date{border:0;padding:0;background:transparent;color:inherit;font:inherit;white-space:nowrap;cursor:pointer}#sort-date:focus-visible{outline:2px solid #b60012;outline-offset:2px}.description{white-space:pre-wrap;overflow-wrap:anywhere}.right{text-align:right}thead{display:table-header-group}tr{break-inside:avoid}.summary{font-weight:bold;margin-top:18px}.summary p{white-space:nowrap}.text{margin-top:16px}@media screen{html{background:#e8e8e8;padding:16px}body{width:'+width+'mm;min-height:'+height+'mm;padding:'+margin+';background:white;margin:auto;box-shadow:0 1px 6px #aaa}}@media print{body{width:auto}}</style></head><body><h1>Timesheet</h1>'+metaLines(view).map(t=>'<p>'+escapeText(t)+'</p>').join('')+'<table><colgroup>'+headers.map(h=>'<col'+(fixedColumnWidths[h]?' style="width:'+fixedColumnWidths[h]+'mm"':'')+'>').join('')+'</colgroup><thead><tr>'+headers.map(h=>h==='Datum'&&sortHeader?sortHeader:'<th'+(right(h)?' class="right"':'')+'>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((c,i)=>'<td class="'+(right(headers[i])?'right':headers[i]==='Beschreibung'?'description':'')+'">'+escapeText(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table><section class="summary"><h2>Ergebnis</h2><p>'+summary(view)+'</p></section>'+(view.text?'<p class="text">'+escapeText(view.text)+'</p>':'')+'</body></html>';
}
export const createPdfTemplate=createHtmlExport;
export async function createDocxExport(view) {
 const {headers,rows}=exportCells(view),layout=normalizeExportLayout(view.layout),mm=v=>Math.round(v*1440/25.4),widths=columnWidths(headers,layout).map(mm);
 const paragraph=(text,alignment=AlignmentType.LEFT)=>new Paragraph({alignment,children:String(text).split('\n').map((line,i)=>new TextRun({text:line,break:i?1:0}))});
 const table=new Table({layout:TableLayoutType.FIXED,width:{size:widths.reduce((a,b)=>a+b,0),type:WidthType.DXA},columnWidths:widths,rows:[headers,...rows].map((r,i)=>new TableRow({tableHeader:i===0,children:r.map((c,j)=>new TableCell({width:{size:widths[j],type:WidthType.DXA},verticalAlign:VerticalAlign.TOP,children:[paragraph(c,right(headers[j])?AlignmentType.RIGHT:AlignmentType.LEFT)]}))}))});
 const doc=new Document({creator:'Lopsta',title:'Timesheet',styles:{default:{document:{run:{font:layout.fontFamily,size:18}}}},sections:[{properties:{page:{size:{width:mm(210),height:mm(297),orientation:layout.orientation},margin:Object.fromEntries(Object.entries(layout.margins).map(([k,v])=>[k,mm(v)]))}},children:[new Paragraph({text:'Timesheet',heading:HeadingLevel.HEADING_1}),...metaLines(view).map(t=>paragraph(t)),table,new Paragraph({text:'Ergebnis',heading:HeadingLevel.HEADING_2}),paragraph(summary(view)),...(view.text?[paragraph(view.text)]:[])]}]});
 return new Uint8Array(await Packer.toArrayBuffer(doc));
}
// Presentation exports: localized values identical to the table; not a source-file backup.
export function createStructuredExport(view) {
 const {headers,rows}=exportCells(view);
 return {Timesheet:view.timesheetName,ID:view.documentId,Mandat:view.mandate,Aktenzeichen:view.reference,Bearbeitungszeitraum:{Anfang:periodDate(view.validity.from),Ende:periodDate(view.validity.to)},Eintraege:rows.map((r,i)=>({ID:view.rows[i].entry?.ID??'',...Object.fromEntries(headers.map((h,j)=>[h,r[j]]))})),Ergebnis:{Eintraege:view.summary.entryCount,Gesamtdauer:formatDuration(view.summary.billableMinutes),'Honorar insgesamt':formatAmount(view.summary.amountDisplay)},TEXT:view.text};
}
export function createJsonExport(view){return JSON.stringify(createStructuredExport(view),null,2)+'\n';}
export function createXmlExport(view){
 const data=createStructuredExport(view);
 const xml=value=>Array.isArray(value)?value.map(v=>'<Eintrag>'+xml(v)+'</Eintrag>').join(''):value&&typeof value==='object'?Object.entries(value).map(([k,v])=>{const tag=k==='Honorar €'?'Honorar':k.replaceAll(' ','');return '<'+tag+'>'+xml(v)+'</'+tag+'>';}).join(''):escapeText(value);
 return '<?xml version="1.0" encoding="UTF-8"?>\n<TimesheetExport>'+xml(data)+'</TimesheetExport>\n';
}
