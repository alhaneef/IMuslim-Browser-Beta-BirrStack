/**
 * Translation access layer. The active locale lives in the settings store
 * (single source of truth, persisted through the schema-versioned store);
 * catalogs are static and fully typed. Components read `t` inside bindings,
 * which re-evaluate when the settings signal changes.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { computed } from 'birrstack-core';
import { en } from './en';
import { ar } from './ar';
import { settings, setLocale as storeSetLocale, type Locale } from '../stores/settings';

export type CatalogKey = keyof typeof en;
export type { Locale };

const catalogs: Record<Locale, Record<CatalogKey, string>> = { en, ar };

export const dir = computed(() => (settings.value.locale === 'ar' ? 'rtl' : 'ltr'));

export function locale(): Locale {
  return settings.value.locale;
}

export function setLocale(next: Locale): void {
  storeSetLocale(next);
}

/** ICU-lite interpolation: replaces {name} placeholders in the template. */
export function t(key: CatalogKey, vars?: Record<string, string | number>): string {
  const template = catalogs[settings.value.locale][key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole
  );
}
