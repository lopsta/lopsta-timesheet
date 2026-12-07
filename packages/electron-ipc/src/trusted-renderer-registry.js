import { IpcSecurityError } from './errors.js';

export class TrustedRendererRegistry {
    #entries = new Map();

    register(webContents, options = {}) {
        assertWebContents(webContents);
        const id = webContents.id;
        if (this.#entries.has(id)) this.unregister(id);
        const policy = normalizePolicy(options);
        const entry = { webContents, policy, destroyedListener: null };
        if (typeof webContents.once === 'function') {
            const listener = () => this.#entries.delete(id);
            entry.destroyedListener = listener;
            webContents.once('destroyed', listener);
        }
        this.#entries.set(id, entry);
        return () => this.unregister(id);
    }

    unregister(webContentsOrId) {
        const id = typeof webContentsOrId === 'number' ? webContentsOrId : webContentsOrId?.id;
        const entry = this.#entries.get(id);
        if (!entry) return false;
        this.#entries.delete(id);
        if (entry.destroyedListener && typeof entry.webContents.removeListener === 'function') {
            entry.webContents.removeListener('destroyed', entry.destroyedListener);
        }
        return true;
    }

    assertIncoming(event) {
        const sender = event?.sender;
        const senderFrame = event?.senderFrame;
        if (!sender || !Number.isInteger(sender.id) || !senderFrame || typeof senderFrame.url !== 'string') {
            throw new IpcSecurityError('IPC_SENDER_NOT_TRUSTED', 'IPC sender is not trusted.');
        }
        const entry = this.#entries.get(sender.id);
        if (!entry || entry.webContents !== sender) throw new IpcSecurityError('IPC_SENDER_NOT_TRUSTED', 'IPC sender is not trusted.');
        const url = parseUrl(senderFrame.url);
        if (!url || !entry.policy.matches(url, { event, webContents: sender, direction: 'incoming' })) {
            throw new IpcSecurityError('IPC_SENDER_NOT_TRUSTED', 'IPC sender is not trusted.');
        }
        return { senderId: sender.id, url, webContents: sender, frame: senderFrame };
    }

    assertTarget(webContents) {
        assertWebContents(webContents);
        const entry = this.#entries.get(webContents.id);
        if (!entry || entry.webContents !== webContents) throw new IpcSecurityError('IPC_EVENT_TARGET_NOT_TRUSTED', 'IPC event target is not trusted.');
        if (typeof webContents.isDestroyed === 'function' && webContents.isDestroyed()) {
            throw new IpcSecurityError('IPC_EVENT_TARGET_DESTROYED', 'IPC event target is destroyed.');
        }
        const currentUrl = typeof webContents.getURL === 'function' ? webContents.getURL() : '';
        const url = parseUrl(currentUrl);
        if (!url || !entry.policy.matches(url, { webContents, direction: 'outgoing' })) {
            throw new IpcSecurityError('IPC_EVENT_TARGET_NOT_TRUSTED', 'IPC event target is not trusted.');
        }
        return { senderId: webContents.id, url, webContents };
    }

    has(webContentsOrId) {
        const id = typeof webContentsOrId === 'number' ? webContentsOrId : webContentsOrId?.id;
        return this.#entries.has(id);
    }
}

function normalizePolicy(options) {
    const origins = new Set(options.allowedOrigins ?? []);
    const exactUrls = new Set(options.allowedUrls ?? []);
    const predicate = options.urlPredicate ?? null;
    if (origins.size === 0 && exactUrls.size === 0 && typeof predicate !== 'function') {
        throw new TypeError('Trusted renderer requires allowedOrigins, allowedUrls or urlPredicate.');
    }
    for (const origin of origins) {
        if (typeof origin !== 'string' || origin.length === 0) throw new TypeError('allowedOrigins must contain non-empty strings.');
    }
    for (const url of exactUrls) {
        if (typeof url !== 'string' || url.length === 0) throw new TypeError('allowedUrls must contain non-empty strings.');
    }
    if (predicate !== null && typeof predicate !== 'function') throw new TypeError('urlPredicate must be a function.');

    return {
        matches(url, context) {
            if (exactUrls.has(url.href)) return true;
            const effectiveOrigin = url.origin !== 'null' ? url.origin : (url.protocol !== 'file:' && url.host ? `${url.protocol}//${url.host}` : null);
            if (effectiveOrigin && origins.has(effectiveOrigin)) return true;
            if (predicate) {
                try {
                    return predicate(url, context) === true;
                } catch {
                    return false;
                }
            }
            return false;
        }
    };
}

function parseUrl(value) {
    try { return new URL(value); } catch { return null; }
}

function assertWebContents(webContents) {
    if (!webContents || !Number.isInteger(webContents.id) || typeof webContents.send !== 'function') {
        throw new TypeError('A valid Electron webContents-like object is required.');
    }
}
