import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { mount, type ComponentInstance } from 'birrstack-core';
import { setContentResolver } from '../../data/loader';
import Quran from './Quran.birr';

/**
 * Component test: the full Qur'an app mounts against the real bundled
 * dataset through a filesystem resolver (same bytes the loader verifies
 * against the SHA-256 manifest in production).
 */
const PUBLIC_DIR = join(process.cwd(), 'public');

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Quran app component', () => {
  it('mounts, loads the 114-surah index and renders the grid', async () => {
    setContentResolver(async (path) => readFileSync(join(PUBLIC_DIR, path), 'utf8'));
    const host = document.createElement('div');
    document.body.appendChild(host);
    let instance: ComponentInstance | null = null;
    let thrown: unknown = null;
    try {
      instance = mount(Quran, host);
    } catch (err) {
      thrown = err;
    }
    expect(thrown, thrown ? String(thrown) : 'mount should not throw').toBeNull();
    expect(host.querySelector('.quran')).not.toBeNull();
    // The index loads asynchronously; flush microtasks then assert.
    await new Promise((resolve) => setTimeout(resolve, 30));
    const items = host.querySelectorAll('.surah-item');
    expect(items.length).toBe(114);
    instance?.unmount();
  });
});
