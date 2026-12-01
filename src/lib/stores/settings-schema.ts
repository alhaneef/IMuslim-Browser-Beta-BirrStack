/**
 * Settings schema and validation - pure logic, unit-testable without a UI.
 * v2 (R2 rebuild): adds onboarding state and the permissions ledger
 * (docs/SPEC-BROWSER.md §7, UI-UX-REBUILD §7). Normalization is additive:
 * v1 payloads keep their theme/locale and gain the new defaults.
 */

export type ThemeMode = 'light' | 'dark' | 'system';
export type Locale = 'en' | 'ar';

/** Permission kinds surfaced in onboarding and Settings > Permissions. */
export type PermissionKind = 'notifications' | 'downloads' | 'location' | 'camera' | 'microphone';
export type PermissionState = 'granted' | 'denied' | 'prompt';

export interface Settings {
  theme: ThemeMode;
  locale: Locale;
  /** ISO timestamp of the completed first-run onboarding; null = not yet run. */
  onboardedAt: string | null;
  /** The permissions ledger: what the user answered, managed later in Settings. */
  permissions: Record<PermissionKind, PermissionState>;
}

export const PERMISSION_KINDS: PermissionKind[] = [
  'notifications',
  'downloads',
  'location',
  'camera',
  'microphone'
];

export const SETTINGS_DEFAULTS: Settings = {
  theme: 'system',
  locale: 'en',
  onboardedAt: null,
  permissions: {
    notifications: 'prompt',
    downloads: 'prompt',
    location: 'prompt',
    camera: 'prompt',
    microphone: 'prompt'
  }
};

/** Strict validation on load; unknown values fall back to defaults (never crash). */
export function normalizeSettings(input: unknown): Settings {
  const base: Settings = {
    theme: SETTINGS_DEFAULTS.theme,
    locale: SETTINGS_DEFAULTS.locale,
    onboardedAt: null,
    permissions: { ...SETTINGS_DEFAULTS.permissions }
  };
  if (typeof input !== 'object' || input === null) return base;
  const raw = input as Record<string, unknown>;
  const theme: ThemeMode =
    raw['theme'] === 'light' || raw['theme'] === 'dark' || raw['theme'] === 'system'
      ? raw['theme']
      : base.theme;
  const locale: Locale = raw['locale'] === 'ar' || raw['locale'] === 'en' ? raw['locale'] : base.locale;
  const onboardedAt =
    typeof raw['onboardedAt'] === 'string' && raw['onboardedAt'].length > 0 ? raw['onboardedAt'] : null;
  if (typeof raw['permissions'] === 'object' && raw['permissions'] !== null) {
    const perms = raw['permissions'] as Record<string, unknown>;
    for (const kind of PERMISSION_KINDS) {
      const value = perms[kind];
      if (value === 'granted' || value === 'denied' || value === 'prompt') {
        base.permissions[kind] = value;
      }
    }
  }
  return { theme, locale, onboardedAt, permissions: base.permissions };
}

/** True when the first-run onboarding has not been completed yet. */
export function needsOnboarding(settings: Settings): boolean {
  return settings.onboardedAt === null;
}
