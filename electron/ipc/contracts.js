import Ajv from 'ajv';
import {exportLayoutSchema} from '@lopsta/timesheet';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ajv=new Ajv({strict:false});
const schema=name=>JSON.parse(fs.readFileSync(require.resolve('@lopsta/timesheet/schemas/'+name+'.schema.json'),'utf8'));
export const object=(properties={},required=Object.keys(properties))=>({type:'object',additionalProperties:false,properties,required});
const str={type:'string'},bool={type:'boolean'},id={type:'string',pattern:'^[df]-[0-9a-f-]{36}$'},revision={type:'string',pattern:'^[a-f0-9]{64}$'},name={type:'string',minLength:1,maxLength:120},nil=s=>({anyOf:[s,{type:'null'}]});
const context=object({contextId:str,kind:{enum:['library','folder','file']},label:str,folderId:nil(id),documentId:nil(id)});
const lint=schema('lint-result');delete lint.$id;
const document=object({documentId:id,filename:str,document:{},revision,lint});
const setting=object({baseDirectory:nil(object({id:str,label:str,available:bool})),warnDurationOnly:bool,exportLayout:exportLayoutSchema});
const definition=object({id:str,version:str,text:str,contentHash:str});
const acceptance=object(Object.fromEntries(['licenseId','licenseVersion','licenseContentHash','readAt','acceptedAt','revokedAt'].map(k=>[k,nil(str)])));
const license=object({definition,acceptance,gate:object({accepted:bool,reason:nil(str)})});
const folder=object({folderId:id,name:str});
const item=object({documentId:id,filename:str,modifiedAt:nil(str)});
const list=object({context:nil(context),folders:{type:'array',items:folder},documents:{type:'array',items:item},workspaceFolders:{type:'array',items:folder},navigation:nil(object({current:folder,anchor:folder,parent:nil(folder),relativePath:str}))});
const canceled=object({canceled:{const:true}});
const choose={anyOf:[canceled,object({canceled:{const:false},context,document},['canceled','context'])]};
const exp=schema('export-request');
const pairs={
'app.contact':['COMMAND',object({name:{type:'string',minLength:1,maxLength:120},email:{type:'string',minLength:3,maxLength:254},message:{type:'string',minLength:1,maxLength:5000}}),object({opened:{const:true}})],
'app.quit':['COMMAND',object(),object({quitting:{const:true}})],
'license.getText':['QUERY',object(),definition],
'license.getStatus':['QUERY',object(),license],
'license.accept':['COMMAND',object({conditions:{type:'array',minItems:4,maxItems:4,items:{const:true}}}),license],
'license.revoke':['COMMAND',object(),license],
'settings.get':['QUERY',object(),setting],
'settings.saveExport':['COMMAND',object({exportLayout:exportLayoutSchema}),setting],
'workspace.openDefault':['COMMAND',object(),choose],
'timesheet.file.rename':['COMMAND',object({documentId:id,name}),object({documentId:id,filename:str})],
'timesheet.folder.rename':['COMMAND',object({folderId:id,name}),folder],
'timesheet.folder.remove':['COMMAND',object({folderId:id,mode:{enum:['trash','delete']},confirmation:{const:true}}),object({removed:{const:true},removedDocumentIds:{type:'array',items:id}})],
'settings.saveBehavior':['COMMAND',object({warnDurationOnly:bool}),setting],
'timesheet.library.select':['COMMAND',object(),{anyOf:[canceled,object({canceled:{const:false},settings:setting})]}],
'timesheet.library.clear':['COMMAND',object(),setting],
'timesheet.library.list':['QUERY',object({parentFolderId:id},[]),object({root:nil(context),folders:{type:'array',items:folder},documents:{type:'array',items:item}})],
'timesheet.library.openFolder':['COMMAND',object({folderId:id}),choose],
'timesheet.folder.open':['COMMAND',object(),choose],
'timesheet.document.open':['COMMAND',object(),choose],
'timesheet.folder.create':['COMMAND',object({parentFolderId:id,name},['name']),folder],
'timesheet.document.list':['QUERY',object({folderId:id,anchorFolderId:id},[]),list],
'timesheet.document.get':['QUERY',object({documentId:id}),document],
'timesheet.document.create':['COMMAND',object({name,startDate:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'},meta:object({STUNDENSATZ:{type:'number',minimum:0},TAKTUNG:{type:'integer',minimum:1}},[])},['name','startDate']),document],
'timesheet.document.save':['COMMAND',object({documentId:id,document:{},expectedRevision:revision,conflictDecision:{const:'replace'}},['documentId','document','expectedRevision']),document],
'timesheet.document.rename':['COMMAND',object({documentId:id,name,expectedRevision:revision}),document],
'timesheet.document.trash':['COMMAND',object({documentId:id}),object({trashed:{const:true}})],
'timesheet.document.delete':['COMMAND',object({documentId:id,confirmation:{const:true}}),object({deleted:{const:true}})],
'timesheet.export.create':['COMMAND',object({documentId:id,format:{enum:['html','pdf','docx','json','xml']},filter:exp.properties.filter,columns:exp.properties.columns,sortDirection:exp.properties.sortDirection},['documentId','format','filter','columns']),{anyOf:[canceled,object({canceled:{const:false},outputId:str,filename:str,format:{enum:['html','pdf','docx','json','xml']}})]}],
'timesheet.export.open':['COMMAND',object({outputId:{type:'string',pattern:'^[0-9a-f-]{36}$'}}),object({opened:{const:true}})]
};
export const contracts=Object.fromEntries(Object.entries(pairs).map(([route,[type,request,response]])=>[route,{type,request,response,validateRequest:ajv.compile(request),validateResponse:ajv.compile(response)}]));
export const events={'workspace.changed':ajv.compile(object({context:nil(context)})),'timesheet.saved':ajv.compile(object({documentId:id,revision,lint}))};

