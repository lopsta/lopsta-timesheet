export class LopstaMcpError extends Error {
  constructor(message, { code = 'MCP_ERROR', details = null, cause = undefined } = {}) {
    super(message, { cause });
    this.name = new.target.name;
    this.code = code;
    this.details = details;
  }
}
export class McpProtocolError extends LopstaMcpError {}
export class McpProviderError extends LopstaMcpError {}
export class McpConfigurationError extends LopstaMcpError {}
export class McpRepositoryUnavailableError extends LopstaMcpError {}
