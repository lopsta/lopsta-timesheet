import {McpProviderError} from '../errors.js';
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const id={type:'string',pattern:'^d-[0-9a-f-]{36}$'};
const filter={type:'object',additionalProperties:false,properties:{from:{type:'string'},to:{type:'string'}}};
const columns={type:'object',additionalProperties:false,properties:Object.fromEntries(['showStart','showEnd'].map(k=>[k,{type:'boolean'}]))};
const input=(properties,required=[])=>({type:'object',additionalProperties:false,properties,required});
const tools=[
{name:'timesheet_documents_list',description:'Timesheets im aktuellen freigegebenen Kontext auflisten.',inputSchema:input({})},
{name:'timesheet_document_get',description:'Ein Timesheet mit Linterbefunden lesen.',inputSchema:input({documentId:id},['documentId'])},
{name:'timesheet_entries_query',description:'Eintragssichten und Summen für einen Zeitraum lesen.',inputSchema:input({documentId:id,from:{type:'string'},to:{type:'string'}},['documentId'])},
{name:'timesheet_export_preview',description:'Gemeinsame strukturierte Exportansicht ohne Dateiausgabe lesen.',inputSchema:input({documentId:id,filter,columns},['documentId'])}
];
const fail=code=>{throw new McpProviderError('Timesheet-Abfrage nicht möglich. Lizenz, Kontext und Argumente prüfen.',{code});};
export class TimesheetProvider {
 id='timesheet';
 constructor({getContext,adapter,isAvailable=()=>true}){Object.assign(this,{getContext,adapter,isAvailable});}
 async initialize(){return this;}
 listTools(){return structuredClone(tools);}
 async close(){}
 startCall(name,args={}){const controller=new AbortController();return {promise:this.execute(name,args,controller.signal),cancel:async()=>{controller.abort();return {status:'accepted'};}};}
 async execute(name,args,signal){
  const check=()=>{if(signal.aborted)fail('MCP_REQUEST_CANCELED');};check();
  const state=await this.getContext();if(!state?.licenseAccepted)fail('LICENSE_NOT_ACCEPTED');if(!state.context)fail('TIMESHEET_CONTEXT_NOT_OPEN');
  const tool=tools.find(t=>t.name===name);if(!tool)fail('MCP_TOOL_NOT_FOUND');
  if(!object(args)||Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k))||tool.inputSchema.required.some(k=>!Object.hasOwn(args,k)))fail('TIMESHEET_ARGUMENTS_INVALID');
  if(name!=='timesheet_documents_list'&&(typeof args.documentId!=='string'||!/^d-[0-9a-f-]{36}$/.test(args.documentId)))fail('PATH_NOT_ALLOWED');
  try{
   let result;const ctx=state.context;check();
   if(name==='timesheet_documents_list')result={items:await this.adapter.listTimesheets(ctx)};
   else {const loaded=await this.adapter.readTimesheet(ctx,args.documentId);check();if(name==='timesheet_document_get')result=loaded;
    else {const view=this.adapter.createExportView({document:loaded.document,filter:name==='timesheet_entries_query'?{...(args.from!==undefined?{from:args.from}:{}),...(args.to!==undefined?{to:args.to}:{})}:args.filter??{},columns:args.columns??{}});result=name==='timesheet_entries_query'?{documentId:args.documentId,entries:view.rows,summary:view.summary,lint:loaded.lint}:view;}}
   check();const now=await this.getContext();if(!now.licenseAccepted)fail('LICENSE_NOT_ACCEPTED');if(now.context!==ctx)fail('TIMESHEET_CONTEXT_NOT_OPEN');return result;
  }catch(e){if(e instanceof McpProviderError)throw e;const codes=['PATH_NOT_ALLOWED','DOCUMENT_NOT_FOUND','TIMESHEET_CONTEXT_NOT_OPEN','EXPORT_PERIOD_INVALID','EXPORT_COLUMNS_INVALID'];fail(codes.includes(e.code)?e.code:'TIMESHEET_READ_FAILED');}
 }
}

