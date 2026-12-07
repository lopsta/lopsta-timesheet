import { EventEmitter } from 'node:events';
import { DEFAULT_MAX_LINE_BYTES, MCP_PROTOCOL_VERSION, MCP_SERVER_NAME, MCP_SERVER_VERSION } from '../constants.js';
import { assertJsonSafe, isPlainObject } from '../json.js';
import { McpProtocolError, McpProviderError } from '../errors.js';
import { JsonLineWriter, readJsonLines } from './stdio.js';
import {
  JSONRPC_ERROR, assertModernEnvelope, assertRequest, callToolErrorResult, callToolResult,
  discoverResult, jsonRpcError, jsonRpcResult, listToolsResult, serverInfo,
} from './protocol.js';

export class LopstaMcpServer extends EventEmitter {
  #active = new Map(); #initialized=false;
  constructor({ providers, name=MCP_SERVER_NAME, version=MCP_SERVER_VERSION, description='Lopsta MCP server for registered local repositories.', instructions='Use bindingId values from the local Lopsta repository registry. The server never accepts arbitrary repository root paths. MCP v1 exposes read-only RII and workspace operations only.', maxLineBytes=DEFAULT_MAX_LINE_BYTES }={}){
    super(); if(!providers)throw new TypeError('LopstaMcpServer requires a ProviderRegistry.');this.providers=providers;this.info=serverInfo({name,version,description});this.instructions=instructions;this.maxLineBytes=maxLineBytes;
  }
  async initialize(){if(this.#initialized)return this;await this.providers.initialize();this.#initialized=true;return this;}
  discover(){return discoverResult(this.info,this.instructions);}
  tools(){return this.providers.listTools();}
  async handle(message){
    let request;
    try{request=assertRequest(message);assertModernEnvelope(request);}catch(error){return this.#protocolError(message?.id,error);}
    try{
      if(request.method==='server/discover') return jsonRpcResult(request.id,this.discover());
      if(request.method==='initialize') return jsonRpcError(request.id,JSONRPC_ERROR.METHOD_NOT_FOUND,'initialize is not part of MCP 2026-07-28.');
      if(request.method==='tools/list'){
        if(!isPlainObject(request.params))throw new McpProtocolError('tools/list requires params.',{code:'MCP_INVALID_PARAMS'});
        if(request.params.cursor!==undefined)throw new McpProtocolError('This server publishes the complete tool list in one page; cursor is unsupported.',{code:'MCP_INVALID_PARAMS'});
        return jsonRpcResult(request.id,listToolsResult(this.tools(),this.info));
      }
      if(request.method==='tools/call') return await this.#callTool(request);
      return jsonRpcError(request.id,JSONRPC_ERROR.METHOD_NOT_FOUND,'Method not found.');
    }catch(error){return this.#protocolError(request.id,error);}
  }
  async #callTool(request){
    const params=request.params;if(!isPlainObject(params)||typeof params.name!=='string'||(params.arguments!==undefined&&!isPlainObject(params.arguments)))throw new McpProtocolError('Invalid tools/call parameters.',{code:'MCP_INVALID_PARAMS'});
    let handle;
    try{handle=this.providers.startCall(params.name,params.arguments??{},{requestId:request.id,meta:params._meta});}
    catch(error){if(error?.code==='MCP_TOOL_NOT_FOUND')return jsonRpcError(request.id,JSONRPC_ERROR.INVALID_PARAMS,'Unknown tool name.',{name:params.name});throw error;}
    this.#active.set(String(request.id),handle);
    try{const value=await handle.promise;assertJsonSafe(value);return jsonRpcResult(request.id,callToolResult(value,this.info));}
    catch(error){return jsonRpcResult(request.id,callToolErrorResult(error,this.info));}
    finally{this.#active.delete(String(request.id));}
  }
  async handleNotification(message){
    try{assertJsonSafe(message);}catch{return;}
    if(!isPlainObject(message)||message.jsonrpc!=='2.0'||typeof message.method!=='string'||Object.hasOwn(message,'id'))return;
    if(message.method==='notifications/cancelled'){
      const id=message.params?.requestId; const handle=this.#active.get(String(id)); if(handle) await handle.cancel?.(message.params?.reason??'mcp-client-cancelled').catch(()=>{});
    }
  }
  #protocolError(id,error){
    if(error?.code==='MCP_UNSUPPORTED_PROTOCOL_VERSION')return jsonRpcError(id,JSONRPC_ERROR.UNSUPPORTED_PROTOCOL_VERSION,'Unsupported MCP protocol version.',error.details);
    if(error?.code==='MCP_INVALID_PARAMS'||error?.code==='MCP_BINDING_ID_REQUIRED')return jsonRpcError(id,JSONRPC_ERROR.INVALID_PARAMS,error.message,error.details??undefined);
    if(error?.code==='MCP_TOOL_NOT_FOUND')return jsonRpcError(id,JSONRPC_ERROR.INVALID_PARAMS,'Unknown tool name.');
    if(error instanceof McpProviderError)return jsonRpcError(id,JSONRPC_ERROR.INTERNAL_ERROR,'Provider configuration or dispatch failed.');
    if(error instanceof McpProtocolError)return jsonRpcError(id,JSONRPC_ERROR.INVALID_REQUEST,error.message);
    this.emit('error',error);return jsonRpcError(id,JSONRPC_ERROR.INTERNAL_ERROR,'Internal MCP server error.');
  }
  async serveStdio({input=process.stdin,output=process.stdout}={}){
    await this.initialize();const writer=new JsonLineWriter(output,{maxLineBytes:this.maxLineBytes});const pending=new Set();
    const dispatch=(message)=>{
      const task=(async()=>{
        if(isPlainObject(message)&&!Object.hasOwn(message,'id')){await this.handleNotification(message);return;}
        const response=await this.handle(message);if(response)await writer.write(response);
      })();
      pending.add(task);task.finally(()=>pending.delete(task)).catch(()=>{});
    };
    try{
      for await(const message of readJsonLines(input,{maxLineBytes:this.maxLineBytes})) dispatch(message);
      await Promise.allSettled([...pending]);
    }catch(error){
      await writer.write(jsonRpcError(null,error?.code==='MCP_INVALID_JSON'?JSONRPC_ERROR.PARSE_ERROR:JSONRPC_ERROR.INVALID_REQUEST,error?.message??'Invalid MCP input.')).catch(()=>{});
      await Promise.allSettled([...pending]);
    }finally{await this.close();}
  }
  async close(){await this.providers.close();}
}
export function createMcpServer(options){return new LopstaMcpServer(options);}
export { MCP_PROTOCOL_VERSION };
