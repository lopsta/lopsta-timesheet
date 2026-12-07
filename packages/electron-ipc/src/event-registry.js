import { IpcPublicError } from './errors.js';
import { runValidator } from './validation.js';

const ROUTE_RE = /^[a-z][a-zA-Z0-9]*(?:\.[a-zA-Z][a-zA-Z0-9]*)+$/;

export class EventRegistry {
    #entries = new Map();

    register(definition) {
        if (!definition || typeof definition !== 'object') throw new TypeError('IPC event definition is required.');
        const route = definition.route;
        if (typeof route !== 'string' || !ROUTE_RE.test(route)) throw new TypeError(`Invalid IPC event route: ${route}`);
        if (this.#entries.has(route)) throw new Error(`IPC event already registered: ${route}`);
        if (typeof definition.validatePayload !== 'function') throw new TypeError(`Event ${route} requires validatePayload.`);
        if (definition.authorizeTarget !== undefined && typeof definition.authorizeTarget !== 'function') throw new TypeError(`Event ${route} authorizeTarget must be a function.`);
        this.#entries.set(route, Object.freeze({
            route,
            validatePayload: definition.validatePayload,
            authorizeTarget: definition.authorizeTarget ?? null
        }));
        return this;
    }

    get(route) {
        return this.#entries.get(route) ?? null;
    }

    list() {
        return [...this.#entries.keys()];
    }

    async assertPublishable(route, payload, context) {
        const event = this.#entries.get(route);
        if (!event) throw new IpcPublicError('IPC_EVENT_NOT_REGISTERED', 'IPC event route is not registered.', { ROUTE: route });
        runValidator(event.validatePayload, payload, context, 'IPC_EVENT_CONTRACT_INVALID');
        if (event.authorizeTarget) {
            let allowed = false;
            try {
                allowed = await event.authorizeTarget(context);
            } catch {
                allowed = false;
            }
            if (allowed !== true) throw new IpcPublicError('IPC_EVENT_TARGET_NOT_AUTHORIZED', 'IPC event target authorization denied.');
        }
        return event;
    }
}
