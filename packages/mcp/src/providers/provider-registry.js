import { TOOL_NAME_PATTERN } from '../constants.js';
import { McpProviderError } from '../errors.js';

export class ProviderRegistry {
  #providers = new Map(); #tools = new Map(); #initialized = false;
  register(provider) {
    if (this.#initialized) throw new McpProviderError('Provider registry is already initialized.', { code: 'MCP_PROVIDER_REGISTRY_LOCKED' });
    if (!provider || typeof provider.id !== 'string' || typeof provider.initialize !== 'function' || typeof provider.listTools !== 'function' || typeof provider.startCall !== 'function') throw new TypeError('Provider must implement id, initialize(), listTools(), startCall().');
    if (this.#providers.has(provider.id)) throw new McpProviderError(`Duplicate provider id: ${provider.id}`, { code: 'MCP_PROVIDER_CONFLICT' });
    this.#providers.set(provider.id, provider); return this;
  }
  async initialize() {
    if (this.#initialized) return this;
    for (const provider of this.#providers.values()) {
      await provider.initialize();
      for (const tool of provider.listTools()) {
        if (!TOOL_NAME_PATTERN.test(tool.name)) throw new McpProviderError(`Invalid MCP tool name: ${tool.name}`, { code: 'MCP_TOOL_NAME_INVALID' });
        if (this.#tools.has(tool.name)) throw new McpProviderError(`Duplicate MCP tool name: ${tool.name}`, { code: 'MCP_TOOL_CONFLICT' });
        this.#tools.set(tool.name, { provider, tool });
      }
    }
    this.#initialized = true; return this;
  }
  listTools() {
    if (!this.#initialized) throw new McpProviderError('Provider registry is not initialized.', { code: 'MCP_PROVIDER_REGISTRY_NOT_READY' });
    return [...this.#tools.values()].filter(({provider})=>!provider.isAvailable||provider.isAvailable()).map(({ tool }) => structuredClone(tool)).sort((a,b)=>a.name.localeCompare(b.name));
  }
  startCall(name, args, context = {}) {
    if (!this.#initialized) throw new McpProviderError('Provider registry is not initialized.', { code: 'MCP_PROVIDER_REGISTRY_NOT_READY' });
    const entry = this.#tools.get(name);
    if (!entry) throw new McpProviderError(`Unknown MCP tool: ${name}`, { code: 'MCP_TOOL_NOT_FOUND', details: { name } });
    return entry.provider.startCall(name, args ?? {}, context);
  }
  async close() { for (const provider of this.#providers.values()) await provider.close?.(); }
}

