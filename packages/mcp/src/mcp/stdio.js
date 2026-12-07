import { once } from 'node:events';
import { TextDecoder } from 'node:util';
import { ABSOLUTE_MAX_LINE_BYTES, DEFAULT_MAX_LINE_BYTES } from '../constants.js';
import { McpProtocolError } from '../errors.js';

export async function* readJsonLines(stream, { maxLineBytes = DEFAULT_MAX_LINE_BYTES } = {}) {
  if (!Number.isInteger(maxLineBytes) || maxLineBytes < 1 || maxLineBytes > ABSOLUTE_MAX_LINE_BYTES) throw new TypeError('Invalid maxLineBytes.');
  let buffer = Buffer.alloc(0);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  for await (const chunk of stream) {
    buffer = Buffer.concat([buffer, Buffer.from(chunk)]);
    while (true) {
      const idx = buffer.indexOf(0x0a);
      if (idx < 0) break;
      let line = buffer.subarray(0, idx); buffer = buffer.subarray(idx + 1);
      if (line.length && line[line.length - 1] === 0x0d) line = line.subarray(0, line.length - 1);
      if (line.length > maxLineBytes) throw new McpProtocolError('MCP input line exceeds configured size limit.', { code: 'MCP_LINE_TOO_LARGE' });
      let text;
      try { text = decoder.decode(line); } catch (cause) { throw new McpProtocolError('MCP input is not valid UTF-8.', { code: 'MCP_INVALID_UTF8', cause }); }
      if (text.length === 0) throw new McpProtocolError('Empty MCP input line.', { code: 'MCP_INVALID_JSON' });
      try { yield JSON.parse(text); } catch (cause) { throw new McpProtocolError('Invalid JSON-RPC JSON.', { code: 'MCP_INVALID_JSON', cause }); }
    }
    if (buffer.length > maxLineBytes) throw new McpProtocolError('MCP input line exceeds configured size limit.', { code: 'MCP_LINE_TOO_LARGE' });
  }
  if (buffer.length) {
    let line = buffer;
    if (line.length && line[line.length - 1] === 0x0d) line = line.subarray(0, line.length - 1);
    if (line.length > maxLineBytes) throw new McpProtocolError('MCP input line exceeds configured size limit.', { code: 'MCP_LINE_TOO_LARGE' });
    let text;
    try { text = decoder.decode(line); } catch (cause) { throw new McpProtocolError('MCP input is not valid UTF-8.', { code: 'MCP_INVALID_UTF8', cause }); }
    if (text.length) {
      try { yield JSON.parse(text); } catch (cause) { throw new McpProtocolError('Invalid JSON-RPC JSON.', { code: 'MCP_INVALID_JSON', cause }); }
    }
  }
}

export class JsonLineWriter {
  #stream; #queue = Promise.resolve();
  constructor(stream, { maxLineBytes = DEFAULT_MAX_LINE_BYTES } = {}) { this.#stream = stream; this.maxLineBytes = maxLineBytes; }
  write(value) {
    const text = JSON.stringify(value);
    const bytes = Buffer.byteLength(text, 'utf8');
    if (bytes > this.maxLineBytes) return Promise.reject(new McpProtocolError('MCP output line exceeds configured size limit.', { code: 'MCP_LINE_TOO_LARGE' }));
    this.#queue = this.#queue.then(async () => {
      if (this.#stream.write(`${text}\n`) === false) await once(this.#stream, 'drain');
    });
    return this.#queue;
  }
}
