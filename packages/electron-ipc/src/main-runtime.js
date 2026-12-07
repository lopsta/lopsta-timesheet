import { IPC_CHANNEL, DEFAULT_MAX_MESSAGE_BYTES } from './constants.js';
import { assertIncomingRequest, createRejectedResponse, createSuccessResponse, assertOutgoingResponse } from './message.js';
import { IpcProtocolError, IpcPublicError, IpcSecurityError, IpcValidationError, normalizePublicError } from './errors.js';

export class LopstaIpcMainRuntime {
    #ipcMain;
    #endpointRegistry;
    #trustedRenderers;
    #channel;
    #maxMessageBytes;
    #requestPolicy;
    #logger;
    #registered = false;

    constructor({ ipcMain, endpointRegistry, trustedRenderers, channel = IPC_CHANNEL, maxMessageBytes = DEFAULT_MAX_MESSAGE_BYTES, requestPolicy = null, logger = null }) {
        if (!ipcMain || typeof ipcMain.handle !== 'function' || typeof ipcMain.removeHandler !== 'function') throw new TypeError('ipcMain adapter is required.');
        if (!endpointRegistry) throw new TypeError('endpointRegistry is required.');
        if (!trustedRenderers) throw new TypeError('trustedRenderers is required.');
        if (requestPolicy !== null && typeof requestPolicy !== 'function') throw new TypeError('requestPolicy must be a function.');
        this.#ipcMain = ipcMain;
        this.#endpointRegistry = endpointRegistry;
        this.#trustedRenderers = trustedRenderers;
        this.#channel = channel;
        this.#maxMessageBytes = maxMessageBytes;
        this.#requestPolicy = requestPolicy;
        this.#logger = logger;
    }

    register() {
        if (this.#registered) return false;
        this.#ipcMain.handle(this.#channel, this.#handle.bind(this));
        this.#registered = true;
        return true;
    }

    dispose() {
        if (!this.#registered) return false;
        this.#ipcMain.removeHandler(this.#channel);
        this.#registered = false;
        return true;
    }

    get registered() { return this.#registered; }

    async #handle(event, message) {
        try {
            assertIncomingRequest(message, { maxBytes: this.#maxMessageBytes });
            const sender = this.#trustedRenderers.assertIncoming(event);
            const context = { event, message, sender };

            if (this.#requestPolicy) {
                let allowed = false;
                try { allowed = await this.#requestPolicy(context); } catch { allowed = false; }
                if (allowed !== true) throw new IpcPublicError('IPC_REQUEST_NOT_AUTHORIZED', 'IPC request authorization denied.');
            }

            const result = await this.#endpointRegistry.dispatch(context);
            const response = createSuccessResponse(message, result);
            assertOutgoingResponse(response, { maxBytes: this.#maxMessageBytes });
            return response;
        } catch (error) {
            this.#log(error, event, message);
            const publicError = normalizeForBoundary(error);
            const response = createRejectedResponse(message, publicError);
            try {
                assertOutgoingResponse(response, { maxBytes: this.#maxMessageBytes });
                return response;
            } catch (responseError) {
                this.#log(responseError, event, message);
                return createRejectedResponse(null, {
                    CODE: 'IPC_RESPONSE_FAILED',
                    MESSAGE: 'IPC request failed.',
                    DETAILS: null
                });
            }
        }
    }

    #log(error, event, message) {
        if (!this.#logger) return;
        try {
            const payload = {
                error,
                route: message?.META?.ENDPOINT?.ROUTE ?? null,
                type: message?.META?.TYPE ?? null,
                senderId: event?.sender?.id ?? null
            };
            if (typeof this.#logger.error === 'function') this.#logger.error(payload);
            else if (typeof this.#logger === 'function') this.#logger(payload);
        } catch {
            // Diagnostics must never alter IPC behavior.
        }
    }
}

function normalizeForBoundary(error) {
    if (error instanceof IpcSecurityError) {
        return { CODE: error.code, MESSAGE: 'IPC request rejected.', DETAILS: null };
    }
    if (error instanceof IpcProtocolError || error instanceof IpcValidationError) {
        return { CODE: error.code, MESSAGE: error.message, DETAILS: safeDetails(error.details) };
    }
    return normalizePublicError(error);
}

function safeDetails(details) {
    if (details === null || details === undefined) return null;
    try { return JSON.parse(JSON.stringify(details)); } catch { return null; }
}
