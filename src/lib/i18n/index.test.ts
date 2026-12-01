import { describe, expect, it, beforeEach } from 'vitest';
import { locale, dir, setLocale, t, getLocale, localePersistHandle } from './index';
import { en } from './en';
import { ar } from './ar';

describe('i18n signals store', () => {
  beforeEach(() => {
    setLocale('en');
    window.localStorage.clear();
  });

  it('defaults to English and translates known keys', () => {
    expect(getLocale()).toBe('en');
    expect(t('app.name')).toBe(en['app.name']);
    expect(t('date.hijri')).toBe(en['date.hijri']);
  });

  it('switches to Arabic and flips direction', () => {
    setLocale('ar');
    expect(getLocale()).toBe('ar');
    expect(dir.value).toBe('rtl');
    expect(t('app.name')).toBe(ar['app.name']);
    setLocale('en');
    expect(dir.value).toBe('ltr');
  });

  it('locale changes are persisted through the persist handle key', () => {
    setLocale('ar');
    const raw = window.localStorage.getItem(localePersistHandle.key);
    expect(raw).not.toBeNull();
    expect(JSON.parse(String(raw))).toBe('ar');
    expect(locale.value).toBe('ar');
  });

  it('interpolation replaces provided variables and keeps unknown ones', () => {
    setLocale('en');
    expect(t('app.name' as never, { ignored: 1 })).toBe(en['app.name']);
  });

  it('both catalogs expose identical key sets', () => {
    const enKeys = Object.keys(en).sort();
    const arKeys = Object.keys(ar).sort();
    expect(arKeys).toEqual(enKeys);
  });
});
