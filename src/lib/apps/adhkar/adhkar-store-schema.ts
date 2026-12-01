/**
 * Adhkar settings + counter state schema - pure validation (SPEC Section 8).
 */
import type { SalahPrayer } from '../../islamic/salah-mode';

export type ReminderChannel = 'toast' | 'notification' | 'modal';

export interface AdhkarSettings {
  remindersEnabled: boolean;
  intervalMinutes: number;
  channels: ReminderChannel[];
  quietHours: { enabled: boolean; startHour: number; endHour: number };
  /** per-item counter progress keyed by Hijri day key: { dayKey: { [itemId]: count } } */
  counters: Record<string, Record<string, number>>;
}

export const REMINDER_CHANNELS: ReminderChannel[] = ['toast', 'notification', 'modal'];

export const ADHKAR_SETTINGS_DEFAULTS: AdhkarSettings = {
  remindersEnabled: true,
  intervalMinutes: 45,
  channels: ['toast'],
  quietHours: { enabled: false, startHour: 23, endHour: 5 },
  counters: {}
};

function clampInterval(v: unknown): number | null {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : NaN;
  return n >= 5 && n <= 720 ? n : null;
}

function clampHour(v: unknown): number | null {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : NaN;
  return n >= 0 && n <= 23 ? n : null;
}

export function isValidDayKey(key: string): boolean {
  return /^\d{4}-\d{1,2}-\d{1,2}$/.test(key);
}

export function normalizeAdhkarSettings(input: unknown): AdhkarSettings {
  const base: AdhkarSettings = {
    ...ADHKAR_SETTINGS_DEFAULTS,
    channels: [...ADHKAR_SETTINGS_DEFAULTS.channels],
    quietHours: { ...ADHKAR_SETTINGS_DEFAULTS.quietHours },
    counters: {}
  };
  if (typeof input !== 'object' || input === null) return base;
  const raw = input as Record<string, unknown>;

  if (typeof raw['remindersEnabled'] === 'boolean') base.remindersEnabled = raw['remindersEnabled'];
  const interval = clampInterval(raw['intervalMinutes']);
  if (interval !== null) base.intervalMinutes = interval;

  if (Array.isArray(raw['channels'])) {
    const channels = (raw['channels'] as unknown[]).filter(
      (c): c is ReminderChannel => typeof c === 'string' && (REMINDER_CHANNELS as string[]).includes(c)
    );
    if (channels.length > 0) base.channels = channels;
  }

  if (typeof raw['quietHours'] === 'object' && raw['quietHours'] !== null) {
    const qh = raw['quietHours'] as Record<string, unknown>;
    const start = clampHour(qh['startHour']);
    const end = clampHour(qh['endHour']);
    if (typeof qh['enabled'] === 'boolean') base.quietHours.enabled = qh['enabled'];
    if (start !== null) base.quietHours.startHour = start;
    if (end !== null) base.quietHours.endHour = end;
  }

  if (typeof raw['counters'] === 'object' && raw['counters'] !== null) {
    for (const [dayKey, items] of Object.entries(raw['counters'] as Record<string, unknown>)) {
      if (!isValidDayKey(dayKey) || typeof items !== 'object' || items === null) continue;
      const day: Record<string, number> = {};
      for (const [itemId, count] of Object.entries(items as Record<string, unknown>)) {
        if (typeof count === 'number' && Number.isInteger(count) && count >= 0 && count <= 1000) {
          day[itemId] = count;
        }
      }
      base.counters[dayKey] = day;
    }
  }
  return base;
}

export function isQuietHour(settings: AdhkarSettings, hour: number): boolean {
  if (!settings.quietHours.enabled) return false;
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const { startHour, endHour } = settings.quietHours;
  if (startHour === endHour) return false;
  if (startHour < endHour) return h >= startHour && h < endHour;
  return h >= startHour || h < endHour; // window crosses midnight
}

/** Increment a dhikr counter for a day, bounded to the repeat target. */
export function incrementCounter(counters: Record<string, Record<string, number>>, dayKey: string, itemId: string, target?: number): { counters: Record<string, Record<string, number>>; count: number } {
  const day = { ...(counters[dayKey] ?? {}) };
  const current = day[itemId] ?? 0;
  const cap = typeof target === 'number' && target > 0 ? target : 1000;
  const count = Math.min(cap, current + 1);
  day[itemId] = count;
  return { counters: { ...counters, [dayKey]: day }, count };
}

export type { SalahPrayer };
