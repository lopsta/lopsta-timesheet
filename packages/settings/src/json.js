const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

export function assertJsonSafe(value, { path = '', maxDepth = 32, maxNodes = 100_000 } = {}) {
  let nodes = 0;
  const walk = (current, depth, currentPath) => {
    nodes += 1;
    if (nodes > maxNodes) throw new TypeError(`JSON value exceeds max node count at ${currentPath || '/'}.`);
    if (depth > maxDepth) throw new TypeError(`JSON value exceeds max depth at ${currentPath || '/'}.`);
    if (current === null || typeof current === 'string' || typeof current === 'boolean') return;
    if (typeof current === 'number') {
      if (!Number.isFinite(current)) throw new TypeError(`Non-finite number at ${currentPath || '/'}.`);
      return;
    }
    if (Array.isArray(current)) {
      current.forEach((entry, index) => walk(entry, depth + 1, `${currentPath}/${index}`));
      return;
    }
    if (typeof current === 'object' && Object.getPrototypeOf(current) === Object.prototype) {
      for (const [key, entry] of Object.entries(current)) {
        if (FORBIDDEN_KEYS.has(key)) throw new TypeError(`Forbidden object key "${key}" at ${currentPath || '/'}.`);
        walk(entry, depth + 1, `${currentPath}/${escapePointer(key)}`);
      }
      return;
    }
    throw new TypeError(`Value at ${currentPath || '/'} is not JSON-safe.`);
  };
  walk(value, 0, path);
  return true;
}

function escapePointer(value) {
  return String(value).replaceAll('~', '~0').replaceAll('/', '~1');
}

export function cloneJson(value) {
  assertJsonSafe(value);
  return structuredClone(value);
}

export function deepMerge(base, override) {
  if (isPlainObject(base) && isPlainObject(override)) {
    const result = cloneJson(base);
    for (const [key, value] of Object.entries(override)) {
      if (isPlainObject(value) && isPlainObject(result[key])) result[key] = deepMerge(result[key], value);
      else result[key] = cloneJson(value);
    }
    return result;
  }
  return cloneJson(override);
}

export function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  if (isPlainObject(a) && isPlainObject(b)) {
    const ak = Object.keys(a); const bk = Object.keys(b);
    return ak.length === bk.length && ak.every((key) => Object.hasOwn(b, key) && deepEqual(a[key], b[key]));
  }
  return false;
}

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}

export function getAtPath(object, path) {
  const segments = normalizePath(path);
  let current = object;
  for (const segment of segments) {
    if (!isPlainObject(current) && !Array.isArray(current)) return undefined;
    if (!Object.hasOwn(current, segment)) return undefined;
    current = current[segment];
  }
  return cloneJson(current);
}

export function setAtPath(object, path, value) {
  const segments = normalizePath(path);
  if (segments.length === 0) throw new TypeError('Setting the root path is not allowed; use replaceScope().');
  assertJsonSafe(value);
  let current = object;
  for (let i = 0; i < segments.length - 1; i += 1) {
    const segment = segments[i];
    if (!isPlainObject(current[segment])) current[segment] = {};
    current = current[segment];
  }
  current[segments.at(-1)] = cloneJson(value);
}

export function deleteAtPath(object, path) {
  const segments = normalizePath(path);
  if (segments.length === 0) throw new TypeError('Deleting the root path is not allowed; use resetScope().');
  let current = object;
  for (let i = 0; i < segments.length - 1; i += 1) {
    const segment = segments[i];
    if (!isPlainObject(current[segment])) return false;
    current = current[segment];
  }
  return delete current[segments.at(-1)];
}

export function normalizePath(path) {
  const segments = typeof path === 'string' ? [path] : path;
  if (!Array.isArray(segments) || segments.some((segment) => typeof segment !== 'string' || segment.length === 0 || FORBIDDEN_KEYS.has(segment))) {
    throw new TypeError('Setting path must be a string key or a non-empty array of safe string keys.');
  }
  return segments;
}
