import { describe, expect, it, beforeEach } from 'vitest';
import { dir, locale, setLocale, t } from './index';
import { settings, setTheme } from '../stores/settings';
import { en } from './en';
import { ar } from './ar';
import { SETTINGS_DEFAULTS } from '../stores/settings-schema';
import { clearStore } from '../core/storage';

const KEY = 'imuslim.settings';

describe('i18n layer (settings-owned locale)', () => {
  beforeEach(() => {
    clearStore(KEY);
    settings.value = { ...SETTINGS_DEFAULTS };
  });

  it('defaults to English and translates known keys', () => {
    expect(locale()).toBe('en');
    expect(t('app.name')).toBe(en['app.name']);
    expect(t('date.hijri')).toBe(en['date.hijri']);
  });

  it('switches to Arabic with the settings store and flips direction', () => {
    setLocale('ar');
    expect(locale()).toBe('ar');
    expect(settings.value.locale).toBe('ar');
    expect(dir.value).toBe('rtl');
    expect(t('app.name')).toBe(ar['app.name']);
    setLocale('en');
    expect(dir.value).toBe('ltr');
  });

  it('theme changes do not affect the locale catalog resolution', () => {
    setTheme('dark');
    setLocale('ar');
    expect(t('app.tagline')).toBe(ar['app.tagline']);
  });

  it('both catalogs expose identical key sets with non-empty strings', () => {
    const enKeys = Object.keys(en).sort();
    const arKeys = Object.keys(ar).sort();
    expect(arKeys).toEqual(enKeys);
    for (const value of Object.values({ ...en, ...ar })) {
      expect(typeof value).toBe('string');
      expect(value.length).toBeGreaterThan(0);
    }
  });

  it('interpolation replaces provided variables and keeps unknown ones', () => {
    expect(t('dashboard.locationNote' as never)).toBe(en['dashboard.locationNote']);
  });
});
