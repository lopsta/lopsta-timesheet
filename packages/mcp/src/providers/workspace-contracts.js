const DRAFT='https://json-schema.org/draft/2020-12/schema';
const ID_PATTERN='^[A-Za-z0-9._:-]{8,128}$';
const BINDING={type:'string',pattern:ID_PATTERN};
const PLAYLIST_ID={type:'string',pattern:ID_PATTERN};
const REPOSITORY_ID={type:'string',pattern:ID_PATTERN};
const DATE_TIME={type:'string',format:'date-time'};
const PLAYLIST_ITEM={
  type:'object',additionalProperties:false,required:['doknr','addedAt'],
  properties:{doknr:{type:'string',minLength:1,maxLength:256},addedAt:DATE_TIME,relativePath:{type:'string',minLength:1}}
};
const PLAYLIST={
  type:'object',additionalProperties:false,
  required:['schema','schemaVersion','id','repositoryId','name','description','revision','createdAt','updatedAt','items'],
  properties:{
    schema:{const:'lopsta-playlist'},schemaVersion:{const:1},id:PLAYLIST_ID,repositoryId:REPOSITORY_ID,
    name:{type:'string',minLength:1,maxLength:200},description:{type:'string',maxLength:10000},revision:{type:'integer',minimum:1},
    createdAt:DATE_TIME,updatedAt:DATE_TIME,items:{type:'array',items:PLAYLIST_ITEM}
  }
};
const PLAYLIST_SUMMARY={
  type:'object',additionalProperties:false,
  required:['id','repositoryId','name','description','revision','createdAt','updatedAt','itemCount'],
  properties:{id:PLAYLIST_ID,repositoryId:REPOSITORY_ID,name:{type:'string',minLength:1,maxLength:200},description:{type:'string',maxLength:10000},revision:{type:'integer',minimum:1},createdAt:DATE_TIME,updatedAt:DATE_TIME,itemCount:{type:'integer',minimum:0}}
};
function schema(id, body){return {$schema:DRAFT,$id:`lopsta://mcp/workspace/${id}/v1`,...body};}
export const WORKSPACE_CONTRACTS=Object.freeze({
  workspace_repository_info:Object.freeze({
    inputSchema:schema('repository-info-input',{type:'object',additionalProperties:false,required:['bindingId'],properties:{bindingId:BINDING}}),
    outputSchema:schema('repository-info-output',{type:'object',additionalProperties:false,required:['bindingId','repositoryId','repositoryType','displayName'],properties:{bindingId:BINDING,repositoryId:REPOSITORY_ID,repositoryType:{type:'string',minLength:1,maxLength:128},displayName:{type:'string',minLength:1,maxLength:300}}}),
  }),
  workspace_playlists_list:Object.freeze({
    inputSchema:schema('playlists-list-input',{type:'object',additionalProperties:false,required:['bindingId'],properties:{bindingId:BINDING}}),
    outputSchema:schema('playlists-list-output',{type:'object',additionalProperties:false,required:['bindingId','repositoryId','playlists'],properties:{bindingId:BINDING,repositoryId:REPOSITORY_ID,playlists:{type:'array',items:PLAYLIST_SUMMARY}}}),
  }),
  workspace_playlist_get:Object.freeze({
    inputSchema:schema('playlist-get-input',{type:'object',additionalProperties:false,required:['bindingId','playlistId'],properties:{bindingId:BINDING,playlistId:PLAYLIST_ID}}),
    outputSchema:schema('playlist-get-output',{type:'object',additionalProperties:false,required:['bindingId','repositoryId','playlist'],properties:{bindingId:BINDING,repositoryId:REPOSITORY_ID,playlist:PLAYLIST}}),
  }),
});
export function workspaceContract(name){return WORKSPACE_CONTRACTS[name]??null;}
