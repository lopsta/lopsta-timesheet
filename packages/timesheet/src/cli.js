#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import * as api from './node.js';
import {TimesheetError} from './index.js';
const args=process.argv.slice(2);const command=args.shift();const flags={};while(args.length){const k=args.shift();if(!k.startsWith('--'))throw new Error('Argument muss mit -- beginnen');flags[k.slice(2)]=args[0]&&!args[0].startsWith('--')?args.shift():true;}
async function main(){
  if(command==='help'||!command)return {commands:['list','folders','mkdir','create','read','lint','save','rename','trash','delete','export'],usage:'lopsta-timesheet <command> --folder <path> | --file <path> [--name <name>] [--date YYYY-MM-DD] [--input JSON] [--format html|pdf-template|docx|json|xml] [--output path] [--sort asc|desc] [--confirm-delete]',note:'Dateien werden niemals still überschrieben. Speichern benötigt --revision aus read.'};
  const ctx=flags.file?await api.openDocument(path.resolve(flags.file)):await api.openFolder(path.resolve(flags.folder??'.'));
  const id=api.contextView(ctx).documentId ?? (await api.listTimesheets(ctx)).find(x=>x.filename===flags.document)?.documentId;
  if(command==='list')return api.listTimesheets(ctx);
  if(command==='folders')return api.listFolders(ctx);
  if(command==='mkdir')return api.createFolder(ctx,{name:flags.name});
  if(command==='create')return api.createTimesheet(ctx,{name:flags.name,startDate:flags.date,meta:{STUNDENSATZ:Number(flags.rate??0),TAKTUNG:Number(flags.interval??5)}});
  if(command==='read')return api.readTimesheet(ctx,id);
  if(command==='lint'){const r=await api.readTimesheet(ctx,id);if(r.lint.issues.some(i=>i.severity==='error'))process.exitCode=2;return r.lint;}
  if(command==='save'){if(!flags.revision)throw new TimesheetError('REVISION_REQUIRED');return api.saveTimesheet(ctx,{documentId:id,document:JSON.parse(await fs.readFile(path.resolve(flags.input),'utf8')),expectedRevision:flags.revision,conflictDecision:flags['confirm-replace']?'replace':undefined});}
  if(command==='rename')return api.renameTimesheet(ctx,{documentId:id,name:flags.name,expectedRevision:flags.revision});
  if(command==='trash')return api.trashTimesheet(ctx,{documentId:id});
  if(command==='delete')return api.deleteTimesheet(ctx,{documentId:id,confirmation:flags['confirm-delete']===true});
  if(command==='export')return api.createExport(ctx,{documentId:id,format:flags.format??'html',sortDirection:flags.sort??'asc',filter:{...(flags.from?{from:flags.from}:{}),...(flags.to?{to:flags.to}:{})},target:path.resolve(flags.output)});
  throw new TimesheetError('COMMAND_UNKNOWN');
}
main().then(r=>process.stdout.write(JSON.stringify(r)+'\n')).catch(e=>{process.stderr.write(JSON.stringify({code:e instanceof TimesheetError?e.code:'OPERATION_FAILED',message:'Vorgang fehlgeschlagen. Argumente, Kontext und Zugriffsrechte prüfen.'})+'\n');process.exitCode=1;});
