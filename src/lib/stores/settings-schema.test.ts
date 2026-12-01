import { describe, expect, it } from 'vitest';
import { normalizeSettings, needsOnboarding, SETTINGS_DEFAULTS } from './settings-schema';

function expected(overrides: Partial<typeof SETTINGS_DEFAULTS>): typeof SETTINGS_DEFAULTS {
  return { ...SETTINGS_DEFAULTS, ...overrides };
}

describe('settings normalization', () => {
  it('falls back to defaults for null or garbage input', () => {
    expect(normalizeSettings(null)).toEqual(SETTINGS_DEFAULTS);
    expect(normalizeSettings(undefined)).toEqual(SETTINGS_DEFAULTS);
    expect(normalizeSettings('junk')).toEqual(SETTINGS_DEFAULTS);
    expect(normalizeSettings(42)).toEqual(SETTINGS_DEFAULTS);
  });

  it('falls back per-field for invalid values', () => {
    expect(normalizeSettings({ theme: 'neon', locale: 'de' })).toEqual(SETTINGS_DEFAULTS);
    expect(normalizeSettings({ theme: 'dark', locale: 'de' })).toEqual(
      expected({ theme: 'dark' })
    );
    expect(normalizeSettings({ theme: 'light', locale: 'ar' })).toEqual(
      expected({ theme: 'light', locale: 'ar' })
    );
  });

  it('accepts valid values verbatim', () => {
    expect(normalizeSettings({ theme: 'system', locale: 'en' })).toEqual(SETTINGS_DEFAULTS);
  });

  it('is additive: a v1 payload keeps theme and locale and gains v2 defaults', () => {
    const migrated = normalizeSettings({ theme: 'dark', locale: 'ar' });
    expect(migrated.theme).toBe('dark');
    expect(migrated.locale).toBe('ar');
    expect(migrated.onboardedAt).toBeNull();
    expect(migrated.permissions.notifications).toBe('prompt');
  });

  it('normalizes the permissions ledger per kind', () => {
    const migrated = normalizeSettings({
      theme: 'dark',
      locale: 'en',
      permissions: { notifications: 'granted', camera: 'bogus', location: 'denied' }
    });
    expect(migrated.permissions.notifications).toBe('granted');
    expect(migrated.permissions.camera).toBe('prompt');
    expect(migrated.permissions.location).toBe('denied');
    expect(migrated.permissions.microphone).toBe('prompt');
  });

  it('keeps a real onboarding timestamp and rejects junk', () => {
    expect(normalizeSettings({ onboardedAt: '2026-12-01T00:00:00.000Z' }).onboardedAt).toBe(
      '2026-12-01T00:00:00.000Z'
    );
    expect(normalizeSettings({ onboardedAt: 42 }).onboardedAt).toBeNull();
  });

  it('reports whether the first-run onboarding is still needed', () => {
    expect(needsOnboarding(SETTINGS_DEFAULTS)).toBe(true);
    expect(needsOnboarding(normalizeSettings({ onboardedAt: '2026-12-01T00:00:00.000Z' }))).toBe(
      false
    );
  });
});
