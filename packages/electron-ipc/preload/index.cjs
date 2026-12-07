'use strict';

const IPC_CHANNEL = 'lopsta:ipc';
const DEFAULT_MAX_SUBSCRIPTIONS = 32;
const DEFAULT_MAX_MESSAGE_BYTES = 8 * 1024 * 1024;
const ABSOLUTE_MAX_MESSAGE_BYTES = 16 * 1024 * 1024;

function createLopstaPreloadBridge({
    contextBridge,
    ipcRenderer,
    channel = IPC_CHANNEL,
    globalName = 'lopsta',
    allowedEventRoutes = null,
    maxSubscriptions = DEFAULT_MAX_SUBSCRIPTIONS,
    maxMessageBytes = DEFAULT_MAX_MESSAGE_BYTES
}) {
    if (!contextBridge || typeof contextBridge.exposeInMainWorld !== 'function') throw new TypeError('contextBridge is required.');
    if (!ipcRenderer || typeof ipcRenderer.invoke !== 'function' || typeof ipcRenderer.on !== 'function') throw new TypeError('ipcRenderer is required.');
    if (!Number.isInteger(maxSubscriptions) || maxSubscriptions < 1 || maxSubscriptions > 256) throw new TypeError('maxSubscriptions must be between 1 and 256.');
    if (!Number.isInteger(maxMessageBytes) || maxMessageBytes < 1 || maxMessageBytes > ABSOLUTE_MAX_MESSAGE_BYTES) throw new TypeError('maxMessageBytes is invalid.');

    const routeAllowlist = allowedEventRoutes === null ? null : new Set(allowedEventRoutes);
    const subscriptions = new Map();
    let nextSubscriptionId = 1;

    async function invoke(message) {
        assertRequestShape(message, maxMessageBytes);
        const response = await ipcRenderer.invoke(channel, message);
        assertResponseShape(response, maxMessageBytes);
        if (message.META.ID !== undefined && response.META.REQUEST_ID !== message.META.ID) {
            throw new Error('IPC response correlation mismatch.');
        }
        if (response.META.ENDPOINT.ROUTE !== message.META.ENDPOINT.ROUTE) {
            throw new Error('IPC response route mismatch.');
        }
        return response;
    }

    function subscribe(routeOrListener, maybeListener) {
        if (subscriptions.size >= maxSubscriptions) throw new Error('Maximum IPC subscriptions reached.');
        const route = typeof routeOrListener === 'string' ? routeOrListener : null;
        const listener = typeof routeOrListener === 'function' ? routeOrListener : maybeListener;
        if (typeof listener !== 'function') throw new TypeError('IPC event listener must be a function.');
        if (route !== null && !isRoute(route)) throw new TypeError('IPC event route is invalid.');
        if (routeAllowlist && route !== null && !routeAllowlist.has(route)) throw new Error('IPC event route is not allowed by preload policy.');

        const subscriptionId = nextSubscriptionId++;
        const wrapped = (_electronEvent, message) => {
            // Deliberately do not expose _electronEvent to the renderer.
            try {
                assertEventShape(message, maxMessageBytes);
                const eventRoute = message.META.ENDPOINT.ROUTE;
                if (routeAllowlist && !routeAllowlist.has(eventRoute)) return;
                if (route !== null && eventRoute !== route) return;
                listener(message);
            } catch {
                // Invalid Main->Renderer data is dropped fail-closed at the bridge.
            }
        };
        subscriptions.set(subscriptionId, wrapped);
        ipcRenderer.on(channel, wrapped);

        return () => unsubscribe(subscriptionId);
    }

    function unsubscribe(subscriptionId) {
        const wrapped = subscriptions.get(subscriptionId);
        if (!wrapped) return false;
        subscriptions.delete(subscriptionId);
        if (typeof ipcRenderer.removeListener === 'function') ipcRenderer.removeListener(channel, wrapped);
        else if (typeof ipcRenderer.off === 'function') ipcRenderer.off(channel, wrapped);
        return true;
    }

    function unsubscribeAll() {
        for (const id of [...subscriptions.keys()]) unsubscribe(id);
    }

    const api = Object.freeze({
        ipc: Object.freeze({ invoke, subscribe, unsubscribeAll })
    });
    contextBridge.exposeInMainWorld(globalName, api);
    return { api, unsubscribeAll };
}

function assertRequestShape(message, maxBytes) {
    assertEnvelope(message, maxBytes);
    const meta = message.META;
    if (!['QUERY', 'COMMAND', 'EVENT'].includes(meta.TYPE)) throw new Error('Invalid IPC request type.');
    if (meta.STATUS !== 'PENDING') throw new Error('Invalid IPC request status.');
    if (!meta.SENDER || meta.SENDER.KIND !== 'renderer') throw new Error('Invalid IPC sender claim.');
    if (!meta.ENDPOINT || !isRoute(meta.ENDPOINT.ROUTE)) throw new Error('Invalid IPC route.');
}


function assertResponseShape(message, maxBytes) {
    assertEnvelope(message, maxBytes);
    const meta = message.META;
    if (meta.TYPE !== 'RESPONSE') throw new Error('Invalid IPC response type.');
    if (!['SUCCESS', 'REJECTED', 'ERROR'].includes(meta.STATUS)) throw new Error('Invalid IPC response status.');
    if (!meta.SENDER || meta.SENDER.KIND !== 'main') throw new Error('Invalid IPC response sender.');
    if (!meta.ENDPOINT || !isRoute(meta.ENDPOINT.ROUTE)) throw new Error('Invalid IPC response route.');
}

function assertEventShape(message, maxBytes) {
    assertEnvelope(message, maxBytes);
    const meta = message.META;
    if (meta.TYPE !== 'EVENT' || meta.STATUS !== 'PUBLISHED') throw new Error('Invalid IPC event.');
    if (!meta.SENDER || meta.SENDER.KIND !== 'main') throw new Error('Invalid IPC event sender.');
    if (!meta.ENDPOINT || !isRoute(meta.ENDPOINT.ROUTE)) throw new Error('Invalid IPC event route.');
}

function assertEnvelope(message, maxBytes) {
    if (!isPlainObject(message)) throw new Error('Invalid IPC message.');
    const keys = Object.keys(message).sort();
    if (keys.length !== 3 || keys[0] !== 'META' || keys[1] !== 'OPTIONS' || keys[2] !== 'PAYLOAD') throw new Error('Invalid IPC envelope.');
    if (!isPlainObject(message.META) || !isPlainObject(message.OPTIONS)) throw new Error('Invalid IPC envelope objects.');
    assertJsonSafe(message);
    const text = JSON.stringify(message);
    const bytes = Buffer.byteLength(text, 'utf8');
    if (bytes > maxBytes) throw new Error('IPC message too large.');
}

function assertJsonSafe(value, depth = 0, state = { nodes: 0 }) {
    state.nodes += 1;
    if (state.nodes > 100000 || depth > 32) throw new Error('IPC message too complex.');
    if (value === null) return;
    const type = typeof value;
    if (type === 'string' || type === 'boolean') return;
    if (type === 'number') { if (!Number.isFinite(value)) throw new Error('Invalid IPC number.'); return; }
    if (Array.isArray(value)) { for (const item of value) assertJsonSafe(item, depth + 1, state); return; }
    if (!isPlainObject(value)) throw new Error('IPC message contains non-plain data.');
    for (const [key, child] of Object.entries(value)) {
        if (key === '__proto__' || key === 'prototype' || key === 'constructor') throw new Error('Forbidden IPC key.');
        assertJsonSafe(child, depth + 1, state);
    }
}

function isPlainObject(value) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

function isRoute(route) {
    return typeof route === 'string' && /^[a-z][a-zA-Z0-9]*(?:\.[a-zA-Z][a-zA-Z0-9]*)+$/.test(route);
}

module.exports = {
    createLopstaPreloadBridge,
    IPC_CHANNEL
};
