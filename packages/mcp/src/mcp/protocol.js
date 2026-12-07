import {
  DEFAULT_CACHE_SCOPE, DEFAULT_CACHE_TTL_MS, MCP_PROTOCOL_VERSION,
  MCP_SERVER_NAME, MCP_SERVER_VERSION,
} from '../constants.js';
import { assertJsonSafe, isPlainObject } from '../json.js';
import { McpProtocolError } from '../errors.js';

export const JSONRPC_ERROR = Object.freeze({
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  UNSUPPORTED_PROTOCOL_VERSION: -32022,
});

export function serverInfo({ name = MCP_SERVER_NAME, version = MCP_SERVER_VERSION, description = 'Lopsta MCP provider host.' } = {}) {
  return { name, version, description };
}
export function resultMeta(info) { return { 'io.modelcontextprotocol/serverInfo': info }; }
export function stampResult(result, info) {
  return { ...result, resultType: result.resultType ?? 'complete', _meta: { ...(result._meta ?? {}), ...resultMeta(info) } };
}
export function jsonRpcResult(id, result) { return { jsonrpc: '2.0', id, result }; }
export function jsonRpcError(id, code, message, data = undefined) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: '2.0', id: id ?? null, error };
}
export function assertRequest(message) {
  assertJsonSafe(message);
  if (!isPlainObject(message) || message.jsonrpc !== '2.0' || !Object.hasOwn(message, 'id') || typeof message.method !== 'string') {
    throw new McpProtocolError('Invalid JSON-RPC request.', { code: 'MCP_INVALID_REQUEST' });
  }
  if (typeof message.id !== 'string' && !Number.isInteger(message.id)) throw new McpProtocolError('Invalid JSON-RPC request id.', { code: 'MCP_INVALID_REQUEST' });
  return message;
}
export function assertModernEnvelope(message) {
  if (message.method === 'server/discover') return;
  const meta = message.params?._meta;
  if (!isPlainObject(meta)) throw new McpProtocolError('MCP 2026-07-28 request requires params._meta.', { code: 'MCP_INVALID_PARAMS' });
  if (meta['io.modelcontextprotocol/protocolVersion'] !== MCP_PROTOCOL_VERSION) {
    throw new McpProtocolError('Unsupported MCP protocol version.', { code: 'MCP_UNSUPPORTED_PROTOCOL_VERSION', details: { supported: [MCP_PROTOCOL_VERSION], requested: meta['io.modelcontextprotocol/protocolVersion'] ?? null } });
  }
  if (!isPlainObject(meta['io.modelcontextprotocol/clientCapabilities'])) throw new McpProtocolError('MCP request requires clientCapabilities in _meta.', { code: 'MCP_INVALID_PARAMS' });
  const clientInfo = meta['io.modelcontextprotocol/clientInfo'];
  if (clientInfo !== undefined && (!isPlainObject(clientInfo) || typeof clientInfo.name !== 'string' || typeof clientInfo.version !== 'string')) {
    throw new McpProtocolError('MCP clientInfo is malformed.', { code: 'MCP_INVALID_PARAMS' });
  }
}
export function discoverResult(info, instructions) {
  return stampResult({
    supportedVersions: [MCP_PROTOCOL_VERSION],
    capabilities: { tools: { listChanged: false } },
    instructions,
    ttlMs: DEFAULT_CACHE_TTL_MS,
    cacheScope: DEFAULT_CACHE_SCOPE,
  }, info);
}
export function listToolsResult(tools, info) {
  return stampResult({ tools, ttlMs: DEFAULT_CACHE_TTL_MS, cacheScope: DEFAULT_CACHE_SCOPE }, info);
}
export function callToolResult(value, info) {
  return stampResult({
    content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    structuredContent: value,
    isError: false,
  }, info);
}
export function callToolErrorResult(error, info) {
  const code = typeof error?.code === 'string' ? error.code : 'MCP_TOOL_ERROR';
  const message = typeof error?.message === 'string' && error.message ? error.message : 'Tool call failed.';
  return stampResult({
    content: [{ type: 'text', text: `${code}: ${message}` }],
    isError: true,
  }, info);
}
