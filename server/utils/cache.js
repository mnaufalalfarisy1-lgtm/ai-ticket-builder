import { mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const CACHE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'ai-parlay-cache')
  : path.resolve(__dirname, '../.cache');
export const DEFAULT_TTL_MS = 60 * 60 * 1000; // 60 menit

function ensureCacheDir() {
  mkdirSync(CACHE_DIR, { recursive: true });
}

function sanitizeKey(key) {
  return String(key || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getCacheFilePath(key) {
  return path.join(CACHE_DIR, `${sanitizeKey(key)}.json`);
}

/**
 * Membaca cache JSON lokal jika masih valid (belum melewati TTL).
 * Aman untuk filesystem ephemeral (mkdirSync + try/catch).
 */
export async function readCache(key, ttlMs = DEFAULT_TTL_MS) {
  try {
    ensureCacheDir();
    const filePath = getCacheFilePath(key);
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);

    if (!parsed || typeof parsed.fetchedAt !== 'number') {
      return { hit: false, data: null };
    }

    const ageMs = Date.now() - parsed.fetchedAt;
    if (ageMs >= ttlMs) {
      return { hit: false, data: null };
    }

    const remainingMinutes = Math.max(1, Math.ceil((ttlMs - ageMs) / 60000));
    return {
      hit: true,
      data: parsed.payload,
      remainingMinutes,
      fetchedAt: parsed.fetchedAt,
    };
  } catch {
    return { hit: false, data: null };
  }
}

/**
 * Menulis payload hasil API ke file cache lokal di server/.cache/{key}.json.
 * Dibungkus try/catch agar kegagalan I/O tidak membuat server crash.
 */
export async function writeCache(key, payload) {
  try {
    ensureCacheDir();
    const filePath = getCacheFilePath(key);

    const record = {
      key,
      fetchedAt: Date.now(),
      expiresAt: Date.now() + DEFAULT_TTL_MS,
      payload,
    };

    await writeFile(filePath, JSON.stringify(record, null, 2), 'utf8');
  } catch (err) {
    console.warn(
      `[Cache Warning] Gagal menulis cache "${key}":`,
      err?.message || err
    );
  }
}
