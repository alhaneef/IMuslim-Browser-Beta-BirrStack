import { beforeEach, describe, expect, it } from 'vitest';
import {
  loadDataset,
  resetManifestCache,
  setDataCacheBudget,
  setContentResolver,
  surahPath,
  type ContentResolver
} from './loader';

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface FixtureStore {
  files: Map<string, string>;
  calls: Map<string, number>;
}

let store: FixtureStore;

function fixtureResolver(): ContentResolver {
  return async (path) => {
    store.calls.set(path, (store.calls.get(path) ?? 0) + 1);
    const content = store.files.get(path);
    if (content === undefined) throw new Error(`fixture missing: ${path}`);
    return content;
  };
}

async function installFixtures(files: Record<string, string>): Promise<void> {
  store = { files: new Map(Object.entries(files)), calls: new Map() };
  setContentResolver(fixtureResolver());
  resetManifestCache();
}

beforeEach(() => {
  setDataCacheBudget(64 * 1024 * 1024);
});

describe('dataset loader integrity', () => {
  it('loads and verifies a recorded file', async () => {
    const content = JSON.stringify({ hello: 'world' });
    const hash = await sha256Hex(content);
    const manifest = JSON.stringify({
      generatedAt: '2026-12-01T00:00:00Z',
      datasets: [{ id: 'test', source: 'test', fetchDate: '2026-12-01', files: [{ path: 'data/test/x.json', sha256: hash, bytes: content.length }] }]
    });
    await installFixtures({ 'data/manifest.json': manifest, 'data/test/x.json': content });
    const loaded = await loadDataset<{ hello: string }>('test/x.json');
    expect(loaded.hello).toBe('world');
    expect(store.calls.get('data/test/x.json')).toBe(1);
    // second load served from cache, resolver not called again
    await loadDataset<{ hello: string }>('test/x.json');
    expect(store.calls.get('data/test/x.json')).toBe(1);
  });

  it('refuses a file whose content hash does not match the manifest', async () => {
    const manifest = JSON.stringify({
      generatedAt: '2026-12-01T00:00:00Z',
      datasets: [{ id: 'test', source: 'test', fetchDate: '2026-12-01', files: [{ path: 'data/test/y.json', sha256: 'deadbeef'.repeat(8), bytes: 10 }] }]
    });
    await installFixtures({ 'data/manifest.json': manifest, 'data/test/y.json': '{"tampered":true}' });
    await expect(loadDataset('test/y.json')).rejects.toThrow(/integrity check failed/);
  });

  it('refuses a file not recorded in the manifest', async () => {
    const manifest = JSON.stringify({ generatedAt: '2026-12-01T00:00:00Z', datasets: [] });
    await installFixtures({ 'data/manifest.json': manifest, 'data/test/z.json': '{}' });
    await expect(loadDataset('test/z.json')).rejects.toThrow(/not recorded in the manifest/);
  });

  it('rejects a malformed manifest', async () => {
    await installFixtures({ 'data/manifest.json': '{"broken":true}' });
    await expect(loadDataset('test/a.json')).rejects.toThrow(/malformed manifest/);
  });

  it('evicts least-recently-used entries beyond the byte budget', async () => {
    const a = JSON.stringify({ which: 'a' });
    const b = JSON.stringify({ which: 'b' });
    const manifest = JSON.stringify({
      generatedAt: '2026-12-01T00:00:00Z',
      datasets: [
        {
          id: 'test',
          source: 'test',
          fetchDate: '2026-12-01',
          files: [
            { path: 'data/test/a.json', sha256: await sha256Hex(a), bytes: a.length },
            { path: 'data/test/b.json', sha256: await sha256Hex(b), bytes: b.length }
          ]
        }
      ]
    });
    await installFixtures({ 'data/manifest.json': manifest, 'data/test/a.json': a, 'data/test/b.json': b });
    setDataCacheBudget(Math.max(a.length, b.length));
    await loadDataset('test/a.json');
    await loadDataset('test/b.json');
    // a was evicted (b is most recent); re-loading a hits the resolver again
    await loadDataset('test/a.json');
    expect(store.calls.get('data/test/a.json')).toBe(2);
    expect(store.calls.get('data/test/b.json')).toBe(1);
  });
});

describe('surah path validation', () => {
  it('builds zero-padded paths for valid surah numbers', () => {
    expect(surahPath(1)).toBe('quran/001.json');
    expect(surahPath(114)).toBe('quran/114.json');
  });

  it('rejects invalid surah numbers', () => {
    expect(() => surahPath(0)).toThrow();
    expect(() => surahPath(115)).toThrow();
    expect(() => surahPath(2.5)).toThrow();
    expect(() => surahPath(Number.NaN)).toThrow();
  });
});
