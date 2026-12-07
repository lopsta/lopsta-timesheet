export class LicenseError extends Error {
  constructor(code, message, details = null) {
    super(message);
    this.name = 'LicenseError';
    this.code = code;
    this.details = details;
  }
}
