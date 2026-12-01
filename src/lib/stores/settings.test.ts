import { describe, expect, it, beforeEach } from 'vitest';
import {
  settings,
  systemDark,
  isDark,
  setTheme,
  setLocale,
  setPermission,
  completeOnboarding,
  applyTheme,
  applyLocale,
  initSettings
} from './settings';
import { loadStore, saveStore, clearStore } from '../core/storage';
import { SETTINGS_DEFAULTS } from './settings-schema';

const KEY = 'imuslim.settings';

function resetStore(): void {
  clearStore(KEY);
  settings.value = { ...SETTINGS_DEFAULTS };
  systemDark.value = false;
}

describe('settings signals store', () => {
  beforeEach(resetStore);

  it('defaults to system theme and English locale', () => {
    expect(settings.value.theme).toBe('system');
    expect(settings.value.locale).toBe('en');
    expect(isDark.value).toBe(false);
  });

  it('setTheme persists through the schema-versioned store', () => {
    setTheme('dark');
    const reloaded = loadStore<unknown>(KEY, 1);
    expect(reloaded).toEqual({ ...SETTINGS_DEFAULTS, theme: 'dark' });
    expect(isDark.value).toBe(true);
  });

  it('system theme resolves dark only when the system is dark', () => {
    setTheme('system');
    systemDark.value = false;
    expect(isDark.value).toBe(false);
    systemDark.value = true;
    expect(isDark.value).toBe(true);
    setTheme('light');
    expect(isDark.value).toBe(false);
  });

  it('setLocale persists and updates the document direction', () => {
    setLocale('ar');
    expect(loadStore<unknown>(KEY, 1)).toEqual({ ...SETTINGS_DEFAULTS, locale: 'ar' });
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    setLocale('en');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('completeOnboarding stamps the timestamp and persists it', () => {
    completeOnboarding();
    expect(settings.value.onboardedAt).not.toBeNull();
    const reloaded = loadStore<{ onboardedAt: string | null }>(KEY, 1);
    expect(typeof reloaded?.onboardedAt).toBe('string');
  });

  it('setPermission persists one ledger entry without touching the rest', () => {
    setPermission('notifications', 'granted');
    setPermission('camera', 'denied');
    expect(settings.value.permissions.notifications).toBe('granted');
    expect(settings.value.permissions.camera).toBe('denied');
    expect(settings.value.permissions.location).toBe('prompt');
    const reloaded = loadStore<{ permissions: Record<string, string> }>(KEY, 1);
    expect(reloaded?.permissions['notifications']).toBe('granted');
    expect(reloaded?.permissions['camera']).toBe('denied');
  });

  it('applyTheme toggles the dark class on the document element', () => {
    setTheme('dark');
    applyTheme();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    setTheme('light');
    applyTheme();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('initSettings wires the system listener and returns a disposer', () => {
    const dispose = initSettings();
    expect(typeof dispose).toBe('function');
    expect(() => dispose()).not.toThrow();
    applyLocale();
    expect(document.documentElement.lang).toBe('en');
  });

  it('saveStore roundtrip survives a reload-shaped read', () => {
    saveStore(KEY, 1, { theme: 'dark', locale: 'ar' });
    const raw = loadStore<{ theme: string; locale: string }>(KEY, 1);
    expect(raw?.theme).toBe('dark');
    expect(raw?.locale).toBe('ar');
  });
});
