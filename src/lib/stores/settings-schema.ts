/**
 * Settings schema and validation - pure logic, unit-testable without a UI.
 */

export type ThemeMode = 'light' | 'dark' | 'system';
export type Locale = 'en' | 'ar';

export interface Settings {
  theme: ThemeMode;
  locale: Locale;
}

export const SETTINGS_DEFAULTS: Settings = { theme: 'system', locale: 'en' };

/** Strict validation on load; unknown values fall back to defaults (never crash). */
export function normalizeSettings(input: unknown): Settings {
  if (typeof input !== 'object' || input === null) return { ...SETTINGS_DEFAULTS };
  const raw = input as Record<string, unknown>;
  const theme: ThemeMode =
    raw['theme'] === 'light' || raw['theme'] === 'dark' || raw['theme'] === 'system'
      ? raw['theme']
      : SETTINGS_DEFAULTS.theme;
  const locale: Locale =
    raw['locale'] === 'ar' || raw['locale'] === 'en' ? raw['locale'] : SETTINGS_DEFAULTS.locale;
  return { theme, locale };
}
