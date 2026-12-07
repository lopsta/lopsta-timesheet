import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {TimesheetError,createTimesheetDocument,lintTimesheetDocument,sanitizeName,isDate,createExportView,createHtmlExport,createPdfTemplate,createDocxExport,createJsonExport,createXmlExport,prepareDocument,object} from './index.js';
const contexts=new WeakMap();
const fail=code=>{throw new TimesheetError(code);};
const fingerprint=data=>createHash('sha256').update(data).digest('hex');
const inside=(root,target)=>{const rel=path.relative(root,target);return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));};
function state(ctx){const s=contexts.get(ctx);if(!s)fail('TIMESHEET_CONTEXT_NOT_OPEN');return s;}
const validId=id=>typeof id==='string'&&/^[df]-[0-9a-f-]{36}$/.test(id);
function register(s,target,type){for(const [id,item] of s.ids)if(item.path===target&&item.type===type)return id;const id=`${type}-${randomUUID()}`;s.ids.set(id,{path:target,type});return id;}
async function canonical(target){try{return await fs.realpath(target);}catch{fail('DOCUMENT_NOT_FOUND');}}
async function authorize(ctx,id,type='d') {
  const s=state(ctx);if(!validId(id))fail('PATH_NOT_ALLOWED');const item=s.ids.get(id);if(!item||item.type!==type)fail('DOCUMENT_NOT_FOUND');
  if(s.kind==='file'&&(type!=='d'||id!==s.documentId))fail('PATH_NOT_ALLOWED');
  const root=await canonical(s.root);if(root!==s.root)fail('PATH_NOT_ALLOWED');
  const real=await canonical(item.path);if(real!==item.path||!inside(root,real))fail('PATH_NOT_ALLOWED');
  const parent=await canonical(path.dirname(real));if(real!==root&&!inside(root,parent)&&s.kind!=='file')fail('PATH_NOT_ALLOWED');
  const info=await fs.stat(real);if(type==='d'&&(!info.isFile()||path.extname(real).toLowerCase()!=='.json'))fail('PATH_NOT_ALLOWED');if(type==='f'&&!info.isDirectory())fail('PATH_NOT_ALLOWED');
  if(s.kind==='file'&&(real!==s.file||info.dev!==s.identity.dev||info.ino!==s.identity.ino))fail('PATH_NOT_ALLOWED');return real;
}
async function open(target,kind) {
  const real=await canonical(target);const info=await fs.stat(real);if(kind==='file'?(!info.isFile()||path.extname(real).toLowerCase()!=='.json'):!info.isDirectory())fail('PATH_NOT_ALLOWED');
  const ctx=Object.freeze({contextId:randomUUID(),kind});const s={kind,root:kind==='file'?path.dirname(real):real,file:kind==='file'?real:null,identity:info,ids:new Map()};contexts.set(ctx,s);s.rootId=register(s,s.root,'f');if(kind==='file')s.documentId=register(s,real,'d');return ctx;
}
export const openFolder=target=>open(target,'folder');
export const openLibrary=target=>open(target,'library');
export const openDocument=target=>open(target,'file');
export const openWorkspace=openFolder;
export function closeWorkspace(ctx){contexts.delete(ctx);}
export function contextView(ctx){const s=state(ctx);return {contextId:ctx.contextId,kind:s.kind,label:path.basename(s.kind==='file'?s.file:s.root),folderId:s.kind==='file'?null:s.rootId,documentId:s.documentId??null};}
export async function openLibraryFolder(ctx,folderId){const target=await authorize(ctx,folderId,'f');return openLibrary(target);}
async function folder(ctx,id){const s=state(ctx);if(s.kind==='file')fail('PATH_NOT_ALLOWED');return authorize(ctx,id??s.rootId,'f');}
export async function listFolders(ctx,folderId){const s=state(ctx),root=await folder(ctx,folderId);const items=[];for(const e of await fs.readdir(root,{withFileTypes:true})){const candidate=path.join(root,e.name);if(e.isDirectory()){if(await canonical(candidate)!==candidate)continue;items.push({folderId:register(s,candidate,'f'),name:e.name});}}return items.sort((a,b)=>a.name.localeCompare(b.name));}
export async function createFolder(ctx,{name,parentFolderId}={}){validateEntryName(name);const root=await folder(ctx,parentFolderId);const target=path.join(root,name);try{await fs.mkdir(target);}catch(e){if(e.code==='EEXIST')fail('TARGET_EXISTS');throw e;}return {folderId:register(state(ctx),target,'f'),name};}
export async function readTimesheet(ctx,id){const target=await authorize(ctx,id);const stat=await fs.stat(target);if(stat.size>16*1024*1024)fail('DOCUMENT_LIMIT_EXCEEDED');const raw=await fs.readFile(target);await authorize(ctx,id);let document;try{document=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));}catch{fail('JSON_SYNTAX_INVALID');}if(object(document?.META))document.META.NAME=path.basename(target,path.extname(target));return {documentId:id,filename:path.basename(target),document,revision:fingerprint(raw),lint:lintTimesheetDocument(document,{filename:path.basename(target)})};}
export async function listTimesheets(ctx,folderId){
  const s=state(ctx);let ids;
  if(s.kind==='file')ids=[s.documentId];
  else {const root=await folder(ctx,folderId);ids=[];for(const e of await fs.readdir(root,{withFileTypes:true}))if(e.isFile()&&path.extname(e.name).toLowerCase()==='.json')ids.push(register(s,path.join(root,e.name),'d'));}
  const items=[];
  for(const id of ids){try{const target=await authorize(ctx,id),st=await fs.stat(target);items.push({documentId:id,filename:path.basename(target),modifiedAt:st.mtime.toISOString()});}catch(e){if(!['DOCUMENT_NOT_FOUND','PATH_NOT_ALLOWED'].includes(e.code))throw e;}}
  return items.sort((a,b)=>a.filename.localeCompare(b.filename));
}
export async function browseWorkspace(ctx,{folderId,anchorFolderId}={}){
  const s=state(ctx);
  if(s.kind==='file')return {folders:[],documents:await listTimesheets(ctx),workspaceFolders:[],navigation:null};
  const root=await folder(ctx),anchor=await folder(ctx,anchorFolderId),current=await folder(ctx,folderId??anchorFolderId);
  if(anchor!==root&&path.dirname(anchor)!==root)fail('PATH_NOT_ALLOWED');
  if(!inside(anchor,current))fail('PATH_NOT_ALLOWED');
  const item=p=>({folderId:register(s,p,'f'),name:path.basename(p)});
  return {folders:await listFolders(ctx,register(s,current,'f')),documents:await listTimesheets(ctx,register(s,current,'f')),workspaceFolders:await listFolders(ctx),navigation:{current:item(current),anchor:item(anchor),parent:current===anchor?null:item(path.dirname(current)),relativePath:path.relative(root,current)||'.'}};
}
function validateEntryName(name,{json=false}={}){
  if(typeof name!=='string'||!name.trim()||[...name].length>120||name!==name.trim()||/[<>:"/\\|?*\x00-\x1f]/.test(name)||/[. ]$/.test(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)||name==='.'||name==='..')fail('NAME_INVALID');
  if(json&&path.extname(name).toLowerCase()!=='.json')fail('NAME_INVALID');
  return name;
}
function relocate(s,source,target){for(const item of s.ids.values())if(inside(source,item.path))item.path=path.join(target,path.relative(source,item.path));if(s.file===source)s.file=target;}
export async function renameFile(ctx,{documentId,name}){
  validateEntryName(name,{json:true});const source=await authorize(ctx,documentId),target=path.join(path.dirname(source),name),s=state(ctx);
  if(source===target)return {documentId,filename:name};
  await locked(source,async()=>{await authorize(ctx,documentId);try{await fs.link(source,target);}catch(e){if(e.code==='EEXIST')fail('TARGET_EXISTS');throw e;}try{await fs.unlink(source);}catch(e){await fs.unlink(target);throw e;}});
  relocate(s,source,target);if(s.kind==='file')s.identity=await fs.stat(target);return {documentId,filename:name};
}
export async function renameFolder(ctx,{folderId,name}){
  validateEntryName(name);const source=await folder(ctx,folderId),s=state(ctx);
  if(source===s.root)fail('PATH_NOT_ALLOWED');
  const target=path.join(path.dirname(source),name);
  if(source!==target){try{await fs.lstat(target);fail('TARGET_EXISTS');}catch(e){if(e.code!=='ENOENT')throw e;}await authorize(ctx,folderId,'f');await fs.rename(source,target);relocate(s,source,target);}
  return {folderId,name};
}
export async function removeFolder(ctx,{folderId,mode,confirmation,trash}){
  if(confirmation!==true)fail('CONFIRMATION_REQUIRED');
  if(!['trash','delete'].includes(mode))fail('PATH_NOT_ALLOWED');
  const target=await folder(ctx,folderId),s=state(ctx);
  if(target===s.root||!inside(s.root,target))fail('PATH_NOT_ALLOWED');
  await authorize(ctx,folderId,'f');
  if(mode==='trash'){if(!trash)fail('TRASH_UNAVAILABLE');await trash(target);}else await fs.rm(target,{recursive:true});
  const removedDocumentIds=[];for(const [id,item] of s.ids)if(inside(target,item.path)){if(item.type==='d')removedDocumentIds.push(id);s.ids.delete(id);}
  return {removed:true,removedDocumentIds};
}
function encode(document){let raw;try{raw=JSON.stringify(document,null,2)+'\n';}catch{fail('DOCUMENT_INVALID');}if(Buffer.byteLength(raw)>16*1024*1024)fail('DOCUMENT_LIMIT_EXCEEDED');return raw;}
async function flushDirectory(root){try{const h=await fs.open(root,'r');try{await h.sync();}finally{await h.close();}}catch(e){if(!['EINVAL','EPERM','EISDIR','EACCES','ENOTSUP'].includes(e.code))throw e;}}
async function createUnique(root,base,document){for(let i=0;i<100000;i++){const filename=base.replace(/\.json$/,`${i?`(${i})`:''}.json`);const target=path.join(root,filename);let h;try{h=await fs.open(target,'wx');}catch(e){if(e.code==='EEXIST')continue;throw e;}try{await h.writeFile(encode(prepareDocument(document,filename)));await h.sync();}catch(e){await h.close();await fs.unlink(target).catch(()=>{});throw e;}await h.close();await flushDirectory(root);return target;}fail('TARGET_EXISTS');}
export async function createTimesheet(ctx,{name,startDate,meta={},folderId}={}){if(typeof name!=='string'||!name.trim()||[...name].length>120)fail('NAME_INVALID');if(!isDate(startDate))fail('DATE_INVALID');const root=await folder(ctx,folderId);const document=createTimesheetDocument({...meta,NAME:name});if(lintTimesheetDocument(document).issues.some(i=>i.severity==='error'))fail('META_INVALID');const target=await createUnique(root,`${sanitizeName(path.basename(root))}__${sanitizeName(name)}__ab_${startDate}.json`,document);return readTimesheet(ctx,register(state(ctx),target,'d'));}
async function locked(target,fn){let h;const lock=target+'.lopsta-lock';try{h=await fs.open(lock,'wx');}catch(e){if(e.code==='EEXIST')fail('DOCUMENT_BUSY');throw e;}try{return await fn();}finally{await h.close();await fs.unlink(lock).catch(()=>{});}}
async function saveUnlocked(ctx,{documentId,document,expectedRevision,conflictDecision}) {
  const target=await authorize(ctx,documentId);const current=await readTimesheet(ctx,documentId);if(current.revision!==expectedRevision&&conflictDecision!=='replace')fail('EXTERNAL_MODIFICATION_CONFLICT');const raw=encode(prepareDocument(document,path.basename(target))),s=state(ctx),root=path.dirname(target);
  const temp=path.join(root,`.lopsta-${randomUUID()}.tmp`);let h;
  try{h=await fs.open(temp,'wx');await h.writeFile(raw);await h.sync();await h.close();h=null;await authorize(ctx,documentId);if(fingerprint(await fs.readFile(target))!==current.revision)fail('EXTERNAL_MODIFICATION_CONFLICT');await fs.rename(temp,target);if(s.kind==='file')s.identity=await fs.stat(target);await flushDirectory(root);}finally{if(h)await h.close();await fs.unlink(temp).catch(()=>{});}return readTimesheet(ctx,documentId);
}
export async function saveTimesheet(ctx,request){const target=await authorize(ctx,request.documentId);return locked(target,()=>saveUnlocked(ctx,request));}
export async function renameTimesheet(ctx,{documentId,name,expectedRevision}){if(typeof name!=='string'||!name.trim()||[...name].length>120)fail('NAME_INVALID');const current=await readTimesheet(ctx,documentId);if(!current.document?.META||typeof current.document.META!=='object'||Array.isArray(current.document.META))fail('META_INVALID');return saveTimesheet(ctx,{documentId,document:{...current.document,META:{...current.document.META,NAME:name}},expectedRevision});}
export async function trashTimesheet(ctx,{documentId,trash}){const target=await authorize(ctx,documentId);return locked(target,async()=>{await authorize(ctx,documentId);if(!trash){const module=await import('trash');trash=module.default;}await trash(target);state(ctx).ids.delete(documentId);return {trashed:true};});}
export async function deleteTimesheet(ctx,{documentId,confirmation}){if(confirmation!==true)fail('CONFIRMATION_REQUIRED');const target=await authorize(ctx,documentId);return locked(target,async()=>{await authorize(ctx,documentId);await fs.unlink(target);state(ctx).ids.delete(documentId);return {deleted:true};});}
export async function createExport(ctx,{documentId,format,filter={},columns={},layout={},sortDirection='asc',target,printPdf}){const loaded=await readTimesheet(ctx,documentId);const view=createExportView({document:loaded.document,filter,columns,layout,sortDirection});let data;if(format==='json')data=createJsonExport(view);else if(format==='xml')data=createXmlExport(view);else if(format==='html')data=createHtmlExport(view);else if(format==='pdf-template')data=createPdfTemplate(view);else if(format==='docx')data=await createDocxExport(view);else if(format==='pdf'&&printPdf)data=await printPdf(createPdfTemplate(view));else fail('EXPORT_FORMAT_INVALID');const parent=await canonical(path.dirname(target));const dest=path.join(parent,path.basename(target));let h;try{h=await fs.open(dest,'wx');}catch(e){if(e.code==='EEXIST')fail('EXPORT_TARGET_EXISTS');throw e;}try{await h.writeFile(data);await h.sync();}catch(e){await h.close();await fs.unlink(dest).catch(()=>{});throw e;}await h.close();return {filename:path.basename(dest),format,view};}

