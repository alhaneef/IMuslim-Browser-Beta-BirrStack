import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { mount, type ComponentInstance } from 'birrstack-core';
import { setContentResolver } from './lib/data/loader';
import { installRouter } from './lib/core/router';
import { initSettings } from './lib/stores/settings';
import App from './App.birr';

/**
 * Component test: the full shell mounts with a route preset in the hash, so
 * the Qur'an app mounts inside the conditional branch exactly as it does in
 * the browser (the bug this test pins: an outlet that silently rendered
 * nothing on a deep-link load).
 */
const PUBLIC_DIR = join(process.cwd(), 'public');

function flush(ms = 40): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

afterEach(() => {
  document.body.innerHTML = '';
  window.location.hash = '';
});

describe('shell deep-link mount', () => {
  it('mounts the Quran app when the hash is #/quran at load', async () => {
    setContentResolver(async (path) => readFileSync(join(PUBLIC_DIR, path), 'utf8'));
    installRouter();
    initSettings();
    window.location.hash = '#/quran';
    const host = document.createElement('div');
    document.body.appendChild(host);
    let instance: ComponentInstance | null = null;
    let thrown: unknown = null;
    try {
      instance = mount(App, host);
    } catch (err) {
      thrown = err;
    }
    expect(thrown, thrown ? String((thrown as Error).stack ?? thrown) : 'mount should not throw').toBeNull();
    await flush();
    expect(host.querySelector('.quran'), 'Quran app should be mounted').not.toBeNull();
    expect(host.querySelectorAll('.surah-item').length).toBe(114);
    instance?.unmount();
  });
});
