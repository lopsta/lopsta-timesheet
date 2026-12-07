import fs from 'node:fs/promises';
import os from 'node:os';
import crypto from 'node:crypto';
import { SettingsLockTimeoutError } from './errors.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function pidIsAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (error) { return error?.code === 'EPERM'; }
}

async function mayBreakStaleLock(lockPath, staleMs) {
  try {
    const [stat, raw] = await Promise.all([fs.stat(lockPath), fs.readFile(lockPath, 'utf8').catch(()=>null)]);
    if (Date.now() - stat.mtimeMs < staleMs) return false;
    let info = null; try { info = raw ? JSON.parse(raw) : null; } catch {}
    if (info?.hostname === os.hostname() && await pidIsAlive(info.pid)) return false;
    await fs.unlink(lockPath).catch(()=>{}); return true;
  } catch (error) {
    if (error?.code === 'ENOENT') return true;
    return false;
  }
}

export async function withFileLock(lockPath, fn, { timeoutMs = 5_000, retryMs = 25, staleMs = 30_000 } = {}) {
  const started = Date.now();
  const token = crypto.randomUUID();
  while (true) {
    let handle;
    try {
      handle = await fs.open(lockPath, 'wx', 0o600);
      await handle.writeFile(JSON.stringify({ pid: process.pid, hostname: os.hostname(), token, createdAt: new Date().toISOString() }));
      await handle.sync().catch(()=>{});
      try { return await fn(); }
      finally { await handle.close().catch(()=>{}); await fs.unlink(lockPath).catch(()=>{}); }
    } catch (error) {
      if (handle) await handle.close().catch(()=>{});
      if (error?.code !== 'EEXIST') throw error;
      if (await mayBreakStaleLock(lockPath, staleMs)) continue;
      if (Date.now() - started >= timeoutMs) throw new SettingsLockTimeoutError('Timed out waiting for settings writer lock.', { lockPath, timeoutMs });
      await sleep(retryMs);
    }
  }
}
