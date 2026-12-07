const SAFE_CODE = /^[A-Z][A-Z0-9_]{2,127}$/;

export class LopstaIpcError extends Error {
    constructor(code, message, details = null, options = {}) {
        super(message, options);
        this.name = this.constructor.name;
        this.code = SAFE_CODE.test(code) ? code : 'IPC_ERROR';
        this.details = details;
        this.expose = options.expose === true;
    }
}

export class IpcPublicError extends LopstaIpcError {
    constructor(code, message, details = null, options = {}) {
        super(code, message, details, { ...options, expose: true });
    }
}

export class IpcSecurityError extends LopstaIpcError {}
export class IpcProtocolError extends LopstaIpcError {}
export class IpcValidationError extends LopstaIpcError {}

export function normalizePublicError(error, fallbackCode = 'IPC_INTERNAL_ERROR') {
    if (error instanceof LopstaIpcError && error.expose === true) {
        return {
            CODE: error.code,
            MESSAGE: error.message,
            DETAILS: sanitizeErrorDetails(error.details)
        };
    }

    return {
        CODE: fallbackCode,
        MESSAGE: 'IPC operation failed.',
        DETAILS: null
    };
}

function sanitizeErrorDetails(value) {
    if (value === null || value === undefined) return null;
    try {
        const text = JSON.stringify(value);
        if (text.length > 16_384) return { TRUNCATED: true };
        return JSON.parse(text);
    } catch {
        return null;
    }
}
