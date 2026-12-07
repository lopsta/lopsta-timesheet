import path from 'node:path';
import os from 'node:os';
import { SettingsError } from './errors.js';

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
function assertId(value, label) {
  if (typeof value !== 'string' || !SAFE_ID.test(value)) throw new SettingsError(`${label} must match ${SAFE_ID}.`, { code: 'SETTINGS_PATH_IDENTIFIER_INVALID', details: { label } });
  return value;
}

export function createElectronSettingsPathProvider({ userDataPath } = {}) {
  if (!path.isAbsolute(userDataPath ?? '')) throw new SettingsError('Electron userDataPath must be absolute.', { code: 'SETTINGS_USER_DATA_PATH_INVALID' });
  const root = path.join(path.resolve(userDataPath), 'settings');
  return Object.freeze({ kind: 'electron-user-data', root, settingsRoot() { return root; } });
}

export function createNodeSettingsPathProvider({
  appId,
  vendor = 'Lopsta',
  platform = process.platform,
  env = process.env,
  homeDir = os.homedir(),
} = {}) {
  assertId(appId, 'appId'); assertId(vendor, 'vendor');
  const pathApi = platform === 'win32' ? path.win32 : path.posix;
  if (!pathApi.isAbsolute(homeDir ?? '')) throw new SettingsError('homeDir must be absolute for the selected platform.', { code: 'SETTINGS_HOME_INVALID' });
  let appRoot;
  if (platform === 'win32') {
    const base = env.APPDATA || env.LOCALAPPDATA;
    if (!base || !pathApi.isAbsolute(base)) throw new SettingsError('APPDATA or LOCALAPPDATA must be an absolute Windows path.', { code: 'SETTINGS_PLATFORM_PATH_UNAVAILABLE' });
    appRoot = pathApi.join(base, vendor, appId);
  } else if (platform === 'darwin') {
    appRoot = pathApi.join(homeDir, 'Library', 'Application Support', vendor, appId);
  } else {
    const base = env.XDG_CONFIG_HOME && pathApi.isAbsolute(env.XDG_CONFIG_HOME) ? env.XDG_CONFIG_HOME : pathApi.join(homeDir, '.config');
    appRoot = pathApi.join(base, vendor.toLowerCase(), appId);
  }
  const root = pathApi.join(appRoot, 'settings');
  return Object.freeze({ kind: 'node-platform', platform, root, settingsRoot() { return root; } });
}

export function assertSafeStorageId(value, label = 'id') { return assertId(value, label); }
