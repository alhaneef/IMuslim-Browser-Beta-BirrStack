/**
 * Settings state (BirrStack signals) with persistence through the
 * schema-versioned store layer. Pure validation lives in settings-schema.ts.
 * The settings store owns theme AND locale; the i18n layer reads from here,
 * so there is exactly one source of truth for user preferences.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { computed, signal } from 'birrstack-core';
import { loadStore, saveStore } from '../core/storage';
import {
  needsOnboarding,
  PERMISSION_KINDS,
  normalizeSettings,
  SETTINGS_DEFAULTS,
  type Locale,
  type PermissionKind,
  type PermissionState,
  type Settings,
  type ThemeMode
} from './settings-schema';

export type { Locale, PermissionKind, PermissionState, Settings, ThemeMode };
export { needsOnboarding };
export { PERMISSION_KINDS };

const SETTINGS_KEY = 'imuslim.settings';
const SETTINGS_SCHEMA_VERSION = 1;

function readSystemDark(): boolean {
  try {
    return globalThis.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

export const settings = signal<Settings>(
  normalizeSettings(loadStore<unknown>(SETTINGS_KEY, SETTINGS_SCHEMA_VERSION))
);

export const systemDark = signal<boolean>(readSystemDark());

/** Resolve the effective dark mode, honoring the system setting. */
export const isDark = computed(
  () => settings.value.theme === 'dark' || (settings.value.theme === 'system' && systemDark.value)
);

export function setTheme(theme: ThemeMode): void {
  settings.value = { ...settings.value, theme };
  saveStore(SETTINGS_KEY, SETTINGS_SCHEMA_VERSION, settings.value);
  applyTheme();
}

export function setLocale(locale: Locale): void {
  settings.value = { ...settings.value, locale };
  saveStore(SETTINGS_KEY, SETTINGS_SCHEMA_VERSION, settings.value);
  applyLocale();
}

/** Record a completed first-run onboarding (UI-UX-REBUILD §7). */
export function completeOnboarding(): void {
  settings.value = { ...settings.value, onboardedAt: new Date().toISOString() };
  saveStore(SETTINGS_KEY, SETTINGS_SCHEMA_VERSION, settings.value);
}

/** Persist a permission answer from onboarding or Settings > Permissions. */
export function setPermission(kind: PermissionKind, state: PermissionState): void {
  settings.value = {
    ...settings.value,
    permissions: { ...settings.value.permissions, [kind]: state }
  };
  saveStore(SETTINGS_KEY, SETTINGS_SCHEMA_VERSION, settings.value);
}

export function applyTheme(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', isDark.value);
}

export function applyLocale(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = settings.value.locale;
  document.documentElement.dir = settings.value.locale === 'ar' ? 'rtl' : 'ltr';
}

/** Wire theme/locale side effects; returns a disposer. */
export function initSettings(): () => void {
  applyTheme();
  applyLocale();
  let media: MediaQueryList | null = null;
  try {
    media = globalThis.matchMedia('(prefers-color-scheme: dark)');
  } catch {
    media = null;
  }
  if (!media) return () => {};
  const onChange = (): void => {
    systemDark.value = readSystemDark();
    applyTheme();
  };
  media.addEventListener('change', onChange);
  return () => {
    try {
      media?.removeEventListener('change', onChange);
    } catch {
      /* noop */
    }
  };
}

export { SETTINGS_DEFAULTS };
