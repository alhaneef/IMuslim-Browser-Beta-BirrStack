import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CAPABILITIES,
  capabilityAllowed,
  currentPlatform,
  initCapabilities,
  invokeCapability,
  nativeRuntimeReady
} from './capabilities';
import { registerNativeBridge, resetNative } from 'birrstack-native';

beforeEach(() => {
  resetNative();
});

afterEach(() => {
  resetNative();
});

describe('capability facade (official BirrStack native bridge)', () => {
  it('configures the allowlist exactly once and reports readiness', () => {
    initCapabilities();
    expect(nativeRuntimeReady()).toBe(true);
    expect(() => initCapabilities()).not.toThrow();
  });

  it('allows exactly the declared capabilities and denies everything else', () => {
    initCapabilities();
    for (const capability of CAPABILITIES) {
      expect(capabilityAllowed(capability)).toBe(true);
    }
    expect(capabilityAllowed('cookies.steal' as never)).toBe(false);
    expect(capabilityAllowed('eval.arbitrary' as never)).toBe(false);
  });

  it('degrades to null on plain web where no bridge is registered', async () => {
    initCapabilities();
    const result = await invokeCapability<string>('notify.desktop', { title: 'x', body: 'y' });
    expect(result).toBeNull();
  });

  it('routes allowed capabilities through a registered bridge (native runtime)', async () => {
    initCapabilities();
    const calls: Array<{ capability: string; args: unknown[] }> = [];
    registerNativeBridge({
      get: async <T,>(capability: string, ...args: unknown[]): Promise<T> => {
        calls.push({ capability, args });
        return 'ok' as T;
      },
      perform: async () => undefined,
      on: () => () => {}
    });
    const result = await invokeCapability<string>('audio.playRecitation', { url: 'recitation.mp3' });
    expect(result).toBe('ok');
    expect(calls[0]?.capability).toBe('audio.playRecitation');
    expect(calls[0]?.args[0]).toEqual({ url: 'recitation.mp3' });
  });

  it('reports the current platform', () => {
    expect(typeof currentPlatform()).toBe('string');
  });
});
