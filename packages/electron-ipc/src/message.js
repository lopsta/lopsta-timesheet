import {
    IPC_PROTOCOL,
    IPC_PROTOCOL_VERSION,
    IPC_SENDER_KINDS,
    IPC_STATUS,
    IPC_TYPES
} from './constants.js';
import { assertJsonSafe, assertMessageSize, isPlainObject } from './json.js';
import { IpcProtocolError } from './errors.js';

const ROUTE_RE = /^[a-z][a-zA-Z0-9]*(?:\.[a-zA-Z][a-zA-Z0-9]*)+$/;
const EVENT_ROUTE_RE = /^[a-z][a-zA-Z0-9]*(?:\.[a-zA-Z][a-zA-Z0-9]*)+$/;
const REQUEST_TYPES = new Set([IPC_TYPES.QUERY, IPC_TYPES.COMMAND, IPC_TYPES.EVENT]);

function assertTopLevelEnvelope(message) {
    if (!isPlainObject(message)) throw new IpcProtocolError('IPC_MESSAGE_INVALID', 'IPC message must be a plain object.');
    const keys = Object.keys(message).sort();
    if (keys.length !== 3 || keys[0] !== 'META' || keys[1] !== 'OPTIONS' || keys[2] !== 'PAYLOAD') {
        throw new IpcProtocolError('IPC_ENVELOPE_INVALID', 'IPC message must contain exactly META, OPTIONS and PAYLOAD.');
    }
    if (!isPlainObject(message.META)) throw new IpcProtocolError('IPC_META_INVALID', 'IPC META must be an object.');
    if (!isPlainObject(message.OPTIONS)) throw new IpcProtocolError('IPC_OPTIONS_INVALID', 'IPC OPTIONS must be an object.');
    assertJsonSafe(message);
}

export function assertIncomingRequest(message, options = {}) {
    assertTopLevelEnvelope(message);
    assertMessageSize(message, options.maxBytes);
    const meta = message.META;
    const route = meta?.ENDPOINT?.ROUTE;
    if (typeof route !== 'string' || !ROUTE_RE.test(route)) {
        throw new IpcProtocolError('IPC_ROUTE_INVALID', 'IPC endpoint route is invalid.');
    }
    if (!REQUEST_TYPES.has(meta.TYPE)) {
        throw new IpcProtocolError('IPC_TYPE_INVALID', 'Incoming IPC type is invalid.');
    }
    if (meta.STATUS !== IPC_STATUS.PENDING) {
        throw new IpcProtocolError('IPC_STATUS_INVALID', 'Incoming IPC status must be PENDING.');
    }
    if (meta?.SENDER?.KIND !== IPC_SENDER_KINDS.RENDERER) {
        throw new IpcProtocolError('IPC_SENDER_CLAIM_INVALID', 'Incoming IPC sender claim must be renderer.');
    }
    return message;
}

export function createRendererRequest({ route, type, payload = null, options = {}, id = null }) {
    if (!REQUEST_TYPES.has(type)) throw new TypeError(`Unsupported renderer request type: ${type}`);
    const message = {
        META: {
            IPC: { PROTOCOL: IPC_PROTOCOL, VERSION: IPC_PROTOCOL_VERSION },
            ID: id ?? createId(),
            TYPE: type,
            STATUS: IPC_STATUS.PENDING,
            ENDPOINT: { ROUTE: route },
            SENDER: { KIND: IPC_SENDER_KINDS.RENDERER }
        },
        OPTIONS: options ?? {},
        PAYLOAD: payload
    };
    assertIncomingRequest(message);
    return message;
}

export function createSuccessResponse(request, payload, options = {}) {
    return createResponse(request, IPC_STATUS.SUCCESS, payload, options);
}

export function createRejectedResponse(request, errorPayload, options = {}) {
    return createResponse(request, IPC_STATUS.REJECTED, { ERROR: errorPayload }, options);
}

export function createErrorResponse(request, errorPayload, options = {}) {
    return createResponse(request, IPC_STATUS.ERROR, { ERROR: errorPayload }, options);
}

function createResponse(request, status, payload, options) {
    const route = request?.META?.ENDPOINT?.ROUTE ?? 'ipc.unknown';
    const response = {
        META: {
            IPC: { PROTOCOL: IPC_PROTOCOL, VERSION: IPC_PROTOCOL_VERSION },
            ID: createId(),
            TYPE: IPC_TYPES.RESPONSE,
            STATUS: status,
            ENDPOINT: { ROUTE: route },
            SENDER: { KIND: IPC_SENDER_KINDS.MAIN },
            REQUEST_ID: request?.META?.ID ?? null
        },
        OPTIONS: options ?? {},
        PAYLOAD: payload
    };
    assertOutgoingResponse(response);
    return response;
}

export function assertOutgoingResponse(message, options = {}) {
    assertTopLevelEnvelope(message);
    assertMessageSize(message, options.maxBytes);
    const meta = message.META;
    if (meta.TYPE !== IPC_TYPES.RESPONSE) throw new IpcProtocolError('IPC_RESPONSE_TYPE_INVALID', 'IPC response type must be RESPONSE.');
    if (![IPC_STATUS.SUCCESS, IPC_STATUS.REJECTED, IPC_STATUS.ERROR].includes(meta.STATUS)) {
        throw new IpcProtocolError('IPC_RESPONSE_STATUS_INVALID', 'IPC response status is invalid.');
    }
    if (meta?.SENDER?.KIND !== IPC_SENDER_KINDS.MAIN) {
        throw new IpcProtocolError('IPC_RESPONSE_SENDER_INVALID', 'IPC response sender must be main.');
    }
    return message;
}

export function createEventMessage({ route, payload = null, options = {}, eventId = null, streamId = null, sequence = null, correlationId = null, occurredAt = null }) {
    if (typeof route !== 'string' || !EVENT_ROUTE_RE.test(route)) throw new TypeError(`Invalid event route: ${route}`);
    const event = {
        META: {
            IPC: { PROTOCOL: IPC_PROTOCOL, VERSION: IPC_PROTOCOL_VERSION },
            ID: eventId ?? createId(),
            TYPE: IPC_TYPES.EVENT,
            STATUS: IPC_STATUS.PUBLISHED,
            ENDPOINT: { ROUTE: route },
            SENDER: { KIND: IPC_SENDER_KINDS.MAIN },
            EVENT: {
                STREAM_ID: streamId,
                SEQUENCE: sequence,
                CORRELATION_ID: correlationId,
                OCCURRED_AT: occurredAt ?? new Date().toISOString()
            }
        },
        OPTIONS: options ?? {},
        PAYLOAD: payload
    };
    assertOutgoingEvent(event);
    return event;
}

export function assertOutgoingEvent(message, options = {}) {
    assertTopLevelEnvelope(message);
    assertMessageSize(message, options.maxBytes);
    const meta = message.META;
    const route = meta?.ENDPOINT?.ROUTE;
    if (typeof route !== 'string' || !EVENT_ROUTE_RE.test(route)) throw new IpcProtocolError('IPC_EVENT_ROUTE_INVALID', 'IPC event route is invalid.');
    if (meta.TYPE !== IPC_TYPES.EVENT) throw new IpcProtocolError('IPC_EVENT_TYPE_INVALID', 'IPC event type must be EVENT.');
    if (meta.STATUS !== IPC_STATUS.PUBLISHED) throw new IpcProtocolError('IPC_EVENT_STATUS_INVALID', 'IPC event status must be PUBLISHED.');
    if (meta?.SENDER?.KIND !== IPC_SENDER_KINDS.MAIN) throw new IpcProtocolError('IPC_EVENT_SENDER_INVALID', 'IPC event sender must be main.');
    const event = meta.EVENT;
    if (!isPlainObject(event)) throw new IpcProtocolError('IPC_EVENT_META_INVALID', 'IPC event metadata is invalid.');
    if (event.STREAM_ID !== null && event.STREAM_ID !== undefined && typeof event.STREAM_ID !== 'string') {
        throw new IpcProtocolError('IPC_EVENT_STREAM_INVALID', 'IPC event stream id is invalid.');
    }
    if (event.SEQUENCE !== null && event.SEQUENCE !== undefined && (!Number.isSafeInteger(event.SEQUENCE) || event.SEQUENCE < 1)) {
        throw new IpcProtocolError('IPC_EVENT_SEQUENCE_INVALID', 'IPC event sequence is invalid.');
    }
    return message;
}

export function getRoute(message) {
    return message?.META?.ENDPOINT?.ROUTE ?? null;
}

function createId() {
    if (!globalThis.crypto || typeof globalThis.crypto.randomUUID !== 'function') {
        throw new Error('crypto.randomUUID is required for Lopsta IPC message identifiers.');
    }
    return globalThis.crypto.randomUUID();
}
