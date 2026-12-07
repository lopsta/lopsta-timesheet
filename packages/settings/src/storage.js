import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export async function ensurePrivateDir(dir) {
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  if (process.platform !== 'win32') await fs.chmod(dir, 0o700).catch(()=>{});
}

async function syncDirectory(dir) {
  if (process.platform === 'win32') return;
  let handle; try { handle = await fs.open(dir, 'r'); await handle.sync(); } catch {} finally { await handle?.close().catch(()=>{}); }
}

export async function atomicWriteJson(filePath, value) {
  const dir = path.dirname(filePath); await ensurePrivateDir(dir);
  const tempPath = path.join(dir, `.${path.basename(filePath)}.${process.pid}.${crypto.randomUUID()}.tmp`);
  let handle;
  try {
    handle = await fs.open(tempPath, 'wx', 0o600);
    await handle.writeFile(`${JSON.stringify(value, null, 2)}\n`, 'utf8');
    await handle.sync(); await handle.close(); handle = null;
    if (process.platform !== 'win32') await fs.chmod(tempPath, 0o600).catch(()=>{});
    await fs.rename(tempPath, filePath);
    if (process.platform !== 'win32') await fs.chmod(filePath, 0o600).catch(()=>{});
    await syncDirectory(dir);
  } finally {
    await handle?.close().catch(()=>{}); await fs.unlink(tempPath).catch(()=>{});
  }
}

export async function atomicCopyFile(source, destination) {
  const dir = path.dirname(destination); await ensurePrivateDir(dir);
  const temp = path.join(dir, `.${path.basename(destination)}.${process.pid}.${crypto.randomUUID()}.tmp`);
  try {
    await fs.copyFile(source, temp);
    if (process.platform !== 'win32') await fs.chmod(temp, 0o600).catch(()=>{});
    await fs.rename(temp, destination);
    await syncDirectory(dir);
  } finally { await fs.unlink(temp).catch(()=>{}); }
}

export async function exists(filePath) { try { await fs.access(filePath); return true; } catch { return false; } }
