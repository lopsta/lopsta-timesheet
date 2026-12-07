import { IPC_TYPES } from './constants.js';
import { IpcPublicError, IpcValidationError } from './errors.js';
import { runValidator } from './validation.js';

const ROUTE_RE = /^[a-z][a-zA-Z0-9]*(?:\.[a-zA-Z][a-zA-Z0-9]*)+$/;
const ALLOWED_REQUEST_TYPES = new Set([IPC_TYPES.QUERY, IPC_TYPES.COMMAND, IPC_TYPES.EVENT]);

export class EndpointRegistry {
    #entries = new Map();

    register(definition) {
        const normalized = normalizeDefinition(definition);
        if (this.#entries.has(normalized.route)) throw new Error(`IPC endpoint already registered: ${normalized.route}`);
        this.#entries.set(normalized.route, Object.freeze(normalized));
        return this;
    }

    get(route) {
        return this.#entries.get(route) ?? null;
    }

    has(route) {
        return this.#entries.has(route);
    }

    list() {
        return [...this.#entries.values()].map(({ route, types }) => ({ route, types: [...types] }));
    }

    async dispatch(context) {
        const route = context.message.META.ENDPOINT.ROUTE;
        const type = context.message.META.TYPE;
        const endpoint = this.#entries.get(route);
        if (!endpoint) throw new IpcPublicError('IPC_ROUTE_NOT_FOUND', 'IPC endpoint is not registered.', { ROUTE: route });
        if (!endpoint.types.has(type)) {
            throw new IpcPublicError('IPC_TYPE_NOT_PERMITTED', 'IPC message type is not permitted for this endpoint.', {
                ROUTE: route,
                TYPE: type,
                ALLOWED_TYPES: [...endpoint.types]
            });
        }

        runValidator(endpoint.validateRequest, context.message.PAYLOAD, context, 'IPC_REQUEST_CONTRACT_INVALID');

        if (endpoint.authorize) {
            let allowed = false;
            try {
                allowed = await endpoint.authorize(context);
            } catch {
                allowed = false;
            }
            if (allowed !== true) throw new IpcPublicError('IPC_ENDPOINT_NOT_AUTHORIZED', 'IPC endpoint authorization denied.');
        }

        const result = await endpoint.handler(context);
        runValidator(endpoint.validateResponse, result, context, 'IPC_RESPONSE_CONTRACT_INVALID');
        return result;
    }
}

function normalizeDefinition(definition) {
    if (!definition || typeof definition !== 'object') throw new TypeError('IPC endpoint definition is required.');
    const route = definition.route;
    if (typeof route !== 'string' || !ROUTE_RE.test(route)) throw new TypeError(`Invalid IPC route: ${route}`);
    const rawTypes = definition.types;
    if (!Array.isArray(rawTypes) || rawTypes.length === 0) throw new TypeError(`Endpoint ${route} must declare at least one request type.`);
    const types = new Set();
    for (const type of rawTypes) {
        if (!ALLOWED_REQUEST_TYPES.has(type)) throw new TypeError(`Unsupported request type for ${route}: ${type}`);
        types.add(type);
    }
    if (typeof definition.handler !== 'function') throw new TypeError(`Endpoint ${route} requires a handler.`);
    if (typeof definition.validateRequest !== 'function') throw new TypeError(`Endpoint ${route} requires validateRequest.`);
    if (typeof definition.validateResponse !== 'function') throw new TypeError(`Endpoint ${route} requires validateResponse.`);
    if (definition.authorize !== undefined && typeof definition.authorize !== 'function') throw new TypeError(`Endpoint ${route} authorize must be a function.`);
    return {
        route,
        types,
        handler: definition.handler,
        validateRequest: definition.validateRequest,
        validateResponse: definition.validateResponse,
        authorize: definition.authorize ?? null
    };
}
