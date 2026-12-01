import { describe, expect, it } from 'vitest';
import { detectBridge } from './shell-bridge';

describe('detectBridge', () => {
  it('wraps an injected electron shell with navigation and permission passthrough', async () => {
    const navigated: string[] = [];
    const asked: Array<{ kind: string; reason: string }> = [];
    const shell = {
      shellName: 'electron' as const,
      navigate(url: string): void {
        navigated.push(url);
      },
      requestPermission(kind: string, reason: string): Promise<string> {
        asked.push({ kind, reason });
        return Promise.resolve(kind === 'camera' ? 'granted' : 'nonsense');
      }
    };
    const bridge = detectBridge({ imuslimShell: shell });
    expect(bridge.name).toBe('electron');
    bridge.navigate('https://quran.example');
    expect(navigated).toEqual(['https://quran.example']);
    await expect(bridge.requestPermission('camera', 'scan pages')).resolves.toBe('granted');
    await expect(bridge.requestPermission('downloads', 'save files')).resolves.toBe('denied');
    expect(asked).toEqual([
      { kind: 'camera', reason: 'scan pages' },
      { kind: 'downloads', reason: 'save files' }
    ]);
    expect(bridge.canGoBack()).toBe(false);
    expect(bridge.canGoForward()).toBe(false);
    await expect(bridge.clipPage()).resolves.toBeNull();
  });

  it('sanitizes geckoview clip data and keeps honest notification answers', async () => {
    const shell = {
      shellName: 'geckoview' as const,
      clipPage(): Promise<{ title: unknown; url: unknown; text: unknown } | null> {
        return Promise.resolve({ title: 42, url: 'https://sunnah.example', text: 'hadith text' });
      },
      notify(): Promise<unknown> {
        return Promise.reject(new Error('shell declined'));
      }
    };
    const bridge = detectBridge({ imuslimShell: shell });
    expect(bridge.name).toBe('geckoview');
    const clip = await bridge.clipPage();
    expect(clip).toEqual({ title: '', url: 'https://sunnah.example', text: 'hadith text' });
    await expect(bridge.notify('as-salamu alaykum', 'time for Maghrib')).resolves.toBe(false);
    await expect(bridge.requestPermission('location', 'qibla heading')).resolves.toBe('denied');
    bridge.navigate('https://example.org');
    bridge.reload();
  });

  it('falls back to honest web capabilities', async () => {
    const opened: string[] = [];
    const win = {
      open(url: string, target?: string): unknown {
        opened.push(target === undefined ? url : url + '|' + target);
        return null;
      }
    };
    const bridge = detectBridge(win);
    expect(bridge.name).toBe('web');
    bridge.navigate('https://example.org');
    bridge.openExternal('https://sunnah.example');
    expect(opened).toEqual(['https://sunnah.example|_blank']);
    await expect(bridge.requestPermission('notifications', 'prayer times')).resolves.toBe('denied');
    await expect(bridge.notify('Salah', 'Maghrib entered')).resolves.toBe(false);
    expect(bridge.canGoBack()).toBe(false);
    expect(bridge.canGoForward()).toBe(false);
    await expect(bridge.clipPage()).resolves.toBeNull();
    const unsubscribe = bridge.onUrlChange(() => {});
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
  });

  it('treats a missing window as the web fallback too', async () => {
    const bridge = detectBridge(undefined);
    expect(bridge.name).toBe('web');
    await expect(bridge.requestPermission('microphone', 'recite check')).resolves.toBe('denied');
  });
});
