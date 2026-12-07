import {
    ABSOLUTE_MAX_MESSAGE_BYTES,
    DEFAULT_MAX_JSON_DEPTH,
    DEFAULT_MAX_JSON_NODES,
    DEFAULT_MAX_MESSAGE_BYTES
} from './constants.js';
import { IpcValidationError } from './errors.js';

const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

export function isPlainObject(value) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

export function assertJsonSafe(value, options = {}) {
    const maxDepth = options.maxDepth ?? DEFAULT_MAX_JSON_DEPTH;
    const maxNodes = options.maxNodes ?? DEFAULT_MAX_JSON_NODES;
    let nodes = 0;

    function visit(node, depth, path) {
        nodes += 1;
        if (nodes > maxNodes) {
            throw new IpcValidationError('IPC_JSON_TOO_COMPLEX', 'IPC value contains too many nodes.', { PATH: path });
        }
        if (depth > maxDepth) {
            throw new IpcValidationError('IPC_JSON_TOO_DEEP', 'IPC value exceeds the maximum nesting depth.', { PATH: path });
        }

        if (node === null) return;
        const type = typeof node;
        if (type === 'string' || type === 'boolean') return;
        if (type === 'number') {
            if (!Number.isFinite(node)) {
                throw new IpcValidationError('IPC_JSON_NUMBER_INVALID', 'IPC numbers must be finite.', { PATH: path });
            }
            return;
        }
        if (Array.isArray(node)) {
            for (let index = 0; index < node.length; index += 1) visit(node[index], depth + 1, `${path}[${index}]`);
            return;
        }
        if (!isPlainObject(node)) {
            throw new IpcValidationError('IPC_JSON_TYPE_INVALID', 'IPC values must be JSON-safe plain data.', { PATH: path });
        }
        for (const [key, child] of Object.entries(node)) {
            if (DANGEROUS_KEYS.has(key)) {
                throw new IpcValidationError('IPC_JSON_KEY_FORBIDDEN', 'IPC object contains a forbidden property name.', { PATH: `${path}.${key}` });
            }
            visit(child, depth + 1, `${path}.${key}`);
        }
    }

    visit(value, 0, '$');
    return true;
}

export function measureJsonBytes(value) {
    let text;
    try {
        text = JSON.stringify(value);
    } catch (cause) {
        throw new IpcValidationError('IPC_JSON_SERIALIZE_FAILED', 'IPC value cannot be serialized as JSON.', null, { cause });
    }
    if (text === undefined) {
        throw new IpcValidationError('IPC_JSON_SERIALIZE_FAILED', 'IPC value cannot be serialized as JSON.');
    }
    return new TextEncoder().encode(text).byteLength;
}

export function assertMessageSize(value, maxBytes = DEFAULT_MAX_MESSAGE_BYTES) {
    if (!Number.isInteger(maxBytes) || maxBytes <= 0 || maxBytes > ABSOLUTE_MAX_MESSAGE_BYTES) {
        throw new TypeError(`maxBytes must be an integer between 1 and ${ABSOLUTE_MAX_MESSAGE_BYTES}.`);
    }
    const bytes = measureJsonBytes(value);
    if (bytes > maxBytes) {
        throw new IpcValidationError('IPC_MESSAGE_TOO_LARGE', 'IPC message exceeds the configured byte limit.', {
            BYTES: bytes,
            MAX_BYTES: maxBytes
        });
    }
    return bytes;
}
