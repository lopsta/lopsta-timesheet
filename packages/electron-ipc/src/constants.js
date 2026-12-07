export const IPC_CHANNEL = 'lopsta:ipc';
export const IPC_PROTOCOL = 'lopsta-electron-ipc';
export const IPC_PROTOCOL_VERSION = 1;

export const IPC_TYPES = Object.freeze({
    QUERY: 'QUERY',
    COMMAND: 'COMMAND',
    EVENT: 'EVENT',
    RESPONSE: 'RESPONSE'
});

export const IPC_STATUS = Object.freeze({
    PENDING: 'PENDING',
    SUCCESS: 'SUCCESS',
    REJECTED: 'REJECTED',
    ERROR: 'ERROR',
    PUBLISHED: 'PUBLISHED'
});

export const IPC_SENDER_KINDS = Object.freeze({
    RENDERER: 'renderer',
    MAIN: 'main'
});

export const DEFAULT_MAX_MESSAGE_BYTES = 8 * 1024 * 1024;
export const ABSOLUTE_MAX_MESSAGE_BYTES = 16 * 1024 * 1024;
export const DEFAULT_MAX_JSON_DEPTH = 32;
export const DEFAULT_MAX_JSON_NODES = 100_000;
export const DEFAULT_MAX_PRELOAD_SUBSCRIPTIONS = 32;
