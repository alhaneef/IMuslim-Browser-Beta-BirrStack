/**
 * i18n layer — BirrStack signals store over the typed catalogs.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 *
 * The English catalog is the source of truth for the key union; `ar` must
 * provide every key (enforced by catalog.test.ts). Locale is persisted with
 * the BirrStack persist module; direction is a computed so components bind
 * `dir` directly. Component code never hard-codes user-facing strings.
 */
import { computed, signal } from 'birrstack-core';
import { persist, localStorageAdapter } from 'birrstack-core';
import { en } from './en';
import { ar } from './ar';

export type Locale = 'en' | 'ar';
export type CatalogKey = keyof typeof en;

const catalogs: Record<Locale, Record<CatalogKey, string>> = { en, ar };

/**
 * The signal starts at 'en'; the BirrStack persist module hydrates it from
 * storage under its namespaced key (`birr:imuslim.locale`) on attach, keeps
 * it in sync on every change (JSON-serialized), and cross-tab-syncs it.
 */
export const locale = signal<Locale>('en');

export const localePersistHandle = persist(locale, 'imuslim.locale', { storage: localStorageAdapter() });

export const dir = computed(() => (locale.value === 'ar' ? 'rtl' : 'ltr'));

export function setLocale(next: Locale): void {
  locale.value = next;
}

export function getLocale(): Locale {
  return locale.value;
}

/** ICU-lite interpolation: replaces {name} placeholders in the template. */
export function t(key: CatalogKey, vars?: Record<string, string | number>): string {
  const template = catalogs[locale.value][key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole
  );
}
