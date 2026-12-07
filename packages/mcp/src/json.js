const FORBIDDEN = new Set(['__proto__', 'prototype', 'constructor']);
export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}
export function assertJsonSafe(value, { maxDepth = 48, maxNodes = 200_000 } = {}) {
  let nodes = 0;
  const visit = (v, depth) => {
    nodes += 1;
    if (nodes > maxNodes) throw new TypeError('JSON node limit exceeded.');
    if (depth > maxDepth) throw new TypeError('JSON nesting limit exceeded.');
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
    if (typeof v === 'number') { if (!Number.isFinite(v)) throw new TypeError('Non-finite number is not JSON-safe.'); return; }
    if (Array.isArray(v)) { for (const item of v) visit(item, depth + 1); return; }
    if (!isPlainObject(v)) throw new TypeError('Only plain JSON objects are allowed.');
    for (const [key, item] of Object.entries(v)) {
      if (FORBIDDEN.has(key)) throw new TypeError(`Forbidden JSON object key: ${key}`);
      visit(item, depth + 1);
    }
  };
  visit(value, 0);
  return true;
}
export function cloneJson(value) { assertJsonSafe(value); return structuredClone(value); }
