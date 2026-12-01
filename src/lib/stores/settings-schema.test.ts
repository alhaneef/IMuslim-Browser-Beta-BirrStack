import { describe, expect, it } from 'vitest';
import { normalizeSettings, SETTINGS_DEFAULTS } from './settings-schema';

describe('settings normalization', () => {
  it('falls back to defaults for null or garbage input', () => {
    expect(normalizeSettings(null)).toEqual(SETTINGS_DEFAULTS);
    expect(normalizeSettings(undefined)).toEqual(SETTINGS_DEFAULTS);
    expect(normalizeSettings('junk')).toEqual(SETTINGS_DEFAULTS);
    expect(normalizeSettings(42)).toEqual(SETTINGS_DEFAULTS);
  });

  it('falls back per-field for invalid values', () => {
    expect(normalizeSettings({ theme: 'neon', locale: 'de' })).toEqual(SETTINGS_DEFAULTS);
    expect(normalizeSettings({ theme: 'dark', locale: 'de' })).toEqual({
      theme: 'dark',
      locale: 'en'
    });
    expect(normalizeSettings({ theme: 'light', locale: 'ar' })).toEqual({
      theme: 'light',
      locale: 'ar'
    });
  });

  it('accepts valid values verbatim', () => {
    expect(normalizeSettings({ theme: 'system', locale: 'en' })).toEqual({
      theme: 'system',
      locale: 'en'
    });
  });
});
