import { cloneJson, isPlainObject } from '../json.js';
import { McpProviderError, McpRepositoryUnavailableError } from '../errors.js';

function findOperation(manifest, name, version) { return manifest.capabilities.operations.find((op)=>op.name===name && op.version===version) ?? null; }
function schemaById(manifest, id) { const schema=manifest.schemas?.[id]; if(!schema) throw new McpProviderError(`LTP manifest does not contain schema ${id}.`,{code:'MCP_LTP_SCHEMA_MISSING'}); return schema; }
function deriveBoundSchema(schema) {
  const out=cloneJson(schema);
  if (out.type !== 'object' || !isPlainObject(out.properties) || !Object.hasOwn(out.properties,'root')) throw new McpProviderError('Bound LTP operation request schema must expose root.',{code:'MCP_LTP_ROOT_SCHEMA_MISSING'});
  delete out.$id;
  delete out.properties.root;
  out.properties.bindingId={type:'string',minLength:8,maxLength:128};
  const required=new Set(Array.isArray(out.required)?out.required:[]); required.delete('root'); required.add('bindingId'); out.required=[...required];
  out.additionalProperties=false;
  return out;
}
function publicOperationError(error) {
  const source = error?.toolError ?? error;
  const code = source?.code ?? error?.code ?? 'MCP_LTP_OPERATION_FAILED';
  const message = source?.message ?? error?.message ?? 'LTP operation failed.';
  const wrapped = new McpProviderError(message, { code, details: source?.details ?? null, cause: error });
  return wrapped;
}

export class LtpProvider {
  #tools=[]; #byName=new Map();
  constructor({ id, host, toolId, repositoryRegistry, mappings, timeoutMs = 30_000 }) {
    if (!id || !host || !toolId || !repositoryRegistry || !Array.isArray(mappings)) throw new TypeError('LtpProvider requires id, host, toolId, repositoryRegistry and mappings.');
    this.id=id; this.host=host; this.toolId=toolId; this.repositoryRegistry=repositoryRegistry; this.mappings=mappings; this.timeoutMs=timeoutMs; this.manifest=null;
  }
  async initialize() {
    this.manifest=await this.host.describe(this.toolId);
    for(const map of this.mappings){
      const op=findOperation(this.manifest,map.operation,map.version??1);
      if(!op) throw new McpProviderError(`Required LTP operation is unavailable: ${map.operation}@${map.version??1}`,{code:'MCP_LTP_OPERATION_MISSING'});
      if(op.mutating && map.allowMutating!==true) throw new McpProviderError(`Mutating LTP operation is not allowed in MCP v1: ${op.name}`,{code:'MCP_MUTATING_OPERATION_DENIED'});
      const requestSchema=schemaById(this.manifest,op.requestSchemaId);
      const responseSchema=schemaById(this.manifest,op.responseSchemaId);
      const tool={
        name:map.name,
        ...(map.title?{title:map.title}:{}),
        description:map.description,
        inputSchema:map.bindRepository===false?cloneJson(requestSchema):deriveBoundSchema(requestSchema),
        outputSchema:cloneJson(responseSchema),
        annotations:{
          readOnlyHint:op.mutating!==true,
          destructiveHint:false,
          idempotentHint:map.idempotentHint ?? (op.mutating!==true),
          openWorldHint:map.openWorldHint===true,
        },
      };
      this.#tools.push(tool); this.#byName.set(tool.name,{map,op});
    }
  }
  listTools(){ return this.#tools; }
  async #resolveBinding(bindingId){
    if(typeof bindingId!=='string'||bindingId.length<8) throw new McpProviderError('bindingId is required.',{code:'MCP_BINDING_ID_REQUIRED'});
    const resolved=await this.repositoryRegistry.resolveBinding(bindingId);
    if(resolved.availability!=='AVAILABLE'||!resolved.info) throw new McpRepositoryUnavailableError('Repository binding is not available.',{code:'MCP_REPOSITORY_UNAVAILABLE',details:{bindingId,availability:resolved.availability,reason:resolved.reason}});
    if(resolved.info.repositoryType!=='rii') throw new McpRepositoryUnavailableError('Repository binding is not an RII repository.',{code:'MCP_REPOSITORY_TYPE_UNSUPPORTED',details:{bindingId,repositoryType:resolved.info.repositoryType}});
    return resolved;
  }
  startCall(name,args){
    const entry=this.#byName.get(name); if(!entry) throw new McpProviderError(`Unknown provider tool: ${name}`,{code:'MCP_TOOL_NOT_FOUND'});
    let job=null; let canceled=false;
    const promise=(async()=>{
      try{
        let payload=cloneJson(args??{});
        if(entry.map.bindRepository!==false){
          const {bindingId,...rest}=payload; const resolved=await this.#resolveBinding(bindingId);
          if(canceled) throw new McpProviderError('MCP request was canceled.',{code:'MCP_REQUEST_CANCELED'});
          payload={...rest,root:resolved.info.canonicalRootPath};
        }
        job=await this.host.invoke(this.toolId,{name:entry.op.name,version:entry.op.version},payload,{timeoutMs:entry.map.timeoutMs??this.timeoutMs});
        if(canceled) await job.cancel('mcp-client-cancelled').catch(()=>{});
        return await job.promise;
      }catch(error){ throw publicOperationError(error); }
    })();
    return { promise, cancel: async(reason='mcp-client-cancelled')=>{canceled=true;if(job) return job.cancel(reason);return {status:'accepted'};} };
  }
  async close(){ await this.host.close(this.toolId).catch(()=>{}); }
}
