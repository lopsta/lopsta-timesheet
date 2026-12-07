import { IpcValidationError } from './errors.js';

export function runValidator(validator, value, context, code = 'IPC_CONTRACT_INVALID') {
    if (typeof validator !== 'function') {
        throw new TypeError('IPC contract validator must be a function.');
    }
    let result;
    try {
        result = validator(value, context);
    } catch (cause) {
        if (cause instanceof IpcValidationError) throw cause;
        throw new IpcValidationError(code, 'IPC contract validation failed.', null, { cause });
    }

    if (result === true) return true;
    if (result && typeof result === 'object' && result.valid === true) return true;
    const errors = result && typeof result === 'object' ? result.errors ?? null : null;
    throw new IpcValidationError(code, 'IPC contract validation failed.', { ERRORS: errors });
}

export const validators = Object.freeze({
    any() { return true; },
    nullOrEmptyObject(value) {
        return value === null || (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0);
    }
});
