export class SettingsError extends Error {
  constructor(message, { code = 'SETTINGS_ERROR', details = null, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = this.constructor.name;
    this.code = code;
    this.details = details;
  }
}

export class SettingsValidationError extends SettingsError {
  constructor(message, { errors = [], scope = null, cause } = {}) {
    super(message, { code: 'SETTINGS_VALIDATION_FAILED', details: { scope, errors }, cause });
    this.errors = errors;
    this.scope = scope;
  }
}

export class SettingsCorruptError extends SettingsError {
  constructor(message, { path, backupAvailable = false, cause } = {}) {
    super(message, { code: 'SETTINGS_CORRUPT', details: { path, backupAvailable }, cause });
    this.path = path;
    this.backupAvailable = backupAvailable;
  }
}

export class SettingsUnsupportedVersionError extends SettingsError {
  constructor(message, { detectedVersion, supportedVersion, scope } = {}) {
    super(message, {
      code: 'SETTINGS_UNSUPPORTED_VERSION',
      details: { detectedVersion, supportedVersion, scope },
    });
  }
}

export class SettingsRevisionConflictError extends SettingsError {
  constructor(message, { expectedRevision, actualRevision, scope } = {}) {
    super(message, {
      code: 'SETTINGS_REVISION_CONFLICT',
      details: { expectedRevision, actualRevision, scope },
    });
  }
}

export class SettingsLockTimeoutError extends SettingsError {
  constructor(message, { lockPath, timeoutMs } = {}) {
    super(message, { code: 'SETTINGS_LOCK_TIMEOUT', details: { lockPath, timeoutMs } });
  }
}

export class SettingsScopeError extends SettingsError {
  constructor(message, { scope } = {}) {
    super(message, { code: 'SETTINGS_SCOPE_INVALID', details: { scope } });
  }
}
