import { describe, expect, it } from 'vitest';
import { clearStore, loadStore, saveStore, setKVBackend, type KVBackend } from './storage';

function memoryBackend(): KVBackend & { dump: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    dump: map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key)
  };
}

describe('storage envelope', () => {
  it('round-trips a value', () => {
    const backend = memoryBackend();
    setKVBackend(backend);
    saveStore('test.a', 1, { hello: 'world' });
    expect(loadStore<{ hello: string }>('test.a', 1)).toEqual({ hello: 'world' });
  });

  it('refuses and quarantines a schema-version mismatch', () => {
    const backend = memoryBackend();
    setKVBackend(backend);
    saveStore('test.b', 1, { hello: 'world' });
    const loaded = loadStore<unknown>('test.b', 2);
    expect(loaded).toBeNull();
    const corruptKey = [...backend.dump.keys()].find((k) => k.startsWith('test.b.corrupt-'));
    expect(corruptKey).toBeDefined();
    expect(backend.dump.has('test.b')).toBe(false);
  });

  it('quarantines corrupt JSON instead of crashing', () => {
    const backend = memoryBackend();
    setKVBackend(backend);
    backend.dump.set('test.c', '{not json');
    expect(loadStore<unknown>('test.c', 1)).toBeNull();
    const corruptKey = [...backend.dump.keys()].find((k) => k.startsWith('test.c.corrupt-'));
    expect(corruptKey).toBeDefined();
  });

  it('clearStore removes the entry', () => {
    const backend = memoryBackend();
    setKVBackend(backend);
    saveStore('test.d', 1, 42);
    clearStore('test.d');
    expect(loadStore<number>('test.d', 1)).toBeNull();
  });

  it('loadStore returns null for a missing key', () => {
    setKVBackend(memoryBackend());
    expect(loadStore('test.missing', 1)).toBeNull();
  });
});
