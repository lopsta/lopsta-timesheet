import { openRepositoryWorkspace } from '@lopsta/repository-workspace';
import { McpProviderError, McpRepositoryUnavailableError } from '../errors.js';
import { cloneJson } from '../json.js';
import { WORKSPACE_CONTRACTS } from './workspace-contracts.js';

const tool=(name,description)=>({name,description,...WORKSPACE_CONTRACTS[name],annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}});
export class WorkspaceProvider {
  constructor({repositoryRegistry,workspaceFactory=openRepositoryWorkspace}={}){if(!repositoryRegistry)throw new TypeError('WorkspaceProvider requires repositoryRegistry.');this.id='workspace';this.repositoryRegistry=repositoryRegistry;this.workspaceFactory=workspaceFactory;this.tools=[
    tool('workspace_repository_info','Returns portable workspace identity for a registered repository.'),
    tool('workspace_playlists_list','Lists playlists stored in the portable .lopsta workspace of a registered repository.'),
    tool('workspace_playlist_get','Returns one playlist from the portable .lopsta workspace of a registered repository.'),
  ];}
  async initialize(){}
  listTools(){return this.tools.map(cloneJson);}
  async #open(bindingId){const resolved=await this.repositoryRegistry.resolveBinding(bindingId);if(resolved.availability!=='AVAILABLE'||!resolved.info)throw new McpRepositoryUnavailableError('Repository binding is not available.',{code:'MCP_REPOSITORY_UNAVAILABLE',details:{bindingId,availability:resolved.availability,reason:resolved.reason}});const workspace=await this.workspaceFactory({rootDir:resolved.info.canonicalRootPath});return{resolved,workspace};}
  startCall(name,args){const promise=(async()=>{if(!args||typeof args!=='object'||Array.isArray(args)||typeof args.bindingId!=='string')throw new McpProviderError('bindingId is required.',{code:'MCP_BINDING_ID_REQUIRED'});const allowed=name==='workspace_playlist_get'?new Set(['bindingId','playlistId']):new Set(['bindingId']);if(Object.keys(args).some((key)=>!allowed.has(key)))throw new McpProviderError('Workspace tool arguments contain unknown properties.',{code:'MCP_INVALID_PARAMS'});const {resolved,workspace}=await this.#open(args.bindingId);if(name==='workspace_repository_info')return{bindingId:resolved.binding.bindingId,repositoryId:workspace.repositoryId,repositoryType:workspace.repositoryType,displayName:resolved.binding.displayName};if(name==='workspace_playlists_list')return{bindingId:resolved.binding.bindingId,repositoryId:workspace.repositoryId,playlists:await workspace.listPlaylists()};if(name==='workspace_playlist_get'){if(typeof args.playlistId!=='string')throw new McpProviderError('playlistId is required.',{code:'MCP_PLAYLIST_ID_REQUIRED'});return{bindingId:resolved.binding.bindingId,repositoryId:workspace.repositoryId,playlist:await workspace.getPlaylist(args.playlistId)};}throw new McpProviderError(`Unknown workspace tool: ${name}`,{code:'MCP_TOOL_NOT_FOUND'});})();return{promise,cancel:async()=>({status:'notCancelable'})};}
}
