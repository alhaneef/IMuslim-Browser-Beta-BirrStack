/**
 * IMuslim Browser - schema-versioned persistence envelope.
 * All persisted stores go through this module so every store carries a schema
 * version and a corrupted store is quarantined instead of silently discarded
 * (SPEC Section 15.3, ARCHITECTURE Section 7).
 */

const APP_ID = 'imuslim';

export interface StoreEnvelope<T> {
  _app: typeof APP_ID;
  _v: number;
  data: T;
}

/** Web-context persistence backend. The Rust core swaps this for file-backed storage. */
export interface KVBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const defaultBackend: KVBackend = {
  getItem(key: string): string | null {
    try {
      return globalThis.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    globalThis.localStorage.setItem(key, value);
  },
  removeItem(key: string): void {
    try {
      globalThis.localStorage.removeItem(key);
    } catch {
      /* storage unavailable */
    }
  }
};

let backend: KVBackend = defaultBackend;

/** Test seam: replace the persistence backend. */
export function setKVBackend(next: KVBackend): void {
  backend = next;
}

export function loadStore<T>(key: string, schemaVersion: number): T | null {
  let raw: string | null = null;
  try {
    raw = backend.getItem(key);
  } catch {
    return null;
  }
  if (raw === null) return null;
  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    quarantine(key, raw);
    return null;
  }
  if (!isEnvelope<T>(envelope, schemaVersion)) {
    // Unknown or mismatched schema: refuse to load, quarantine the value.
    quarantine(key, raw);
    return null;
  }
  return envelope.data;
}

export function saveStore<T>(key: string, schemaVersion: number, data: T): void {
  const envelope: StoreEnvelope<T> = { _app: APP_ID, _v: schemaVersion, data };
  try {
    backend.setItem(key, JSON.stringify(envelope));
  } catch (err) {
    console.error(`[storage] failed to persist "${key}"`, err);
  }
}

export function clearStore(key: string): void {
  backend.removeItem(key);
}

function isEnvelope<T>(value: unknown, schemaVersion: number): value is StoreEnvelope<T> {
  if (typeof value !== 'object' || value === null) return false;
  const env = value as Record<string, unknown>;
  return env['_app'] === APP_ID && env['_v'] === schemaVersion && 'data' in env;
}

function quarantine(key: string, raw: string): void {
  try {
    backend.setItem(`${key}.corrupt-${Date.now()}`, raw);
    backend.removeItem(key);
  } catch {
    /* quarantine best-effort */
  }
}
