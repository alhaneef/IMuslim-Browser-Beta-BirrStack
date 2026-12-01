/**
 * Salah Mode trigger logic (SPEC Section 9.3) - pure functions over prayer
 * times and the active Iqamah profile. The modal itself lives in the UI layer.
 */

import type { PrayerTimes } from './prayer-times';
import { SALAH_PRAYERS } from './next-prayer';

export type SalahPrayer = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface IqamahProfile {
  id: string;
  name: string;
  /** minutes after the computed adhan time; falls back to defaults per prayer */
  offsets: Partial<Record<SalahPrayer, number>>;
}

export const DEFAULT_IQAMAH_OFFSETS: Record<SalahPrayer, number> = {
  fajr: 20,
  dhuhr: 20,
  asr: 20,
  maghrib: 15,
  isha: 20
};

/** Decimal local hours of the Iqamah trigger for a prayer. */
export function triggerHours(times: PrayerTimes, profile: IqamahProfile | null, prayer: SalahPrayer): number {
  const adhan = times[prayer];
  if (Number.isNaN(adhan)) return NaN;
  const offset = profile?.offsets[prayer] ?? DEFAULT_IQAMAH_OFFSETS[prayer];
  return adhan + Math.max(0, offset) / 60;
}

/**
 * The prayer whose Salah Mode should be active right now, if any: the first
 * salah prayer whose trigger has passed within the grace window.
 */
export function pendingSalahTrigger(
  times: PrayerTimes,
  profile: IqamahProfile | null,
  nowHours: number,
  graceMinutes = 30
): SalahPrayer | null {
  for (const prayer of SALAH_PRAYERS) {
    const trigger = triggerHours(times, profile, prayer);
    if (Number.isNaN(trigger)) continue;
    const grace = trigger + graceMinutes / 60;
    if (nowHours >= trigger && nowHours < grace) {
      return prayer;
    }
  }
  return null;
}

/** "HH:MM" of the Iqamah trigger for display next to adhan times. */
export function formatTriggerHours(hours: number): string {
  if (Number.isNaN(hours)) return '--:--';
  const fixed = ((hours % 24) + 24) % 24;
  const totalMinutes = Math.floor(fixed * 60 + 0.5);
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
