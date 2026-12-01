/**
 * Next prayer resolution for countdowns and the Salah Mode trigger
 * (SPEC Sections 9.3, 11).
 */
import type { PrayerName, PrayerTimes } from './prayer-times';

export const PRAYER_ORDER: PrayerName[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

/** Prayers that count as "salah" for Salah Mode (sunrise is informational). */
export const SALAH_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

export interface NextPrayer {
  name: PrayerName;
  /** Decimal local hours of the next prayer on this calendar day. */
  hours: number;
  /** Minutes remaining until the next prayer (0 if now is past all of them). */
  minutesUntil: number;
  /** True when every prayer of the day has passed. */
  dayComplete: boolean;
}

export function nextPrayerFrom(times: PrayerTimes, nowHours: number): NextPrayer {
  for (const name of PRAYER_ORDER) {
    const hours = times[name];
    if (!Number.isNaN(hours) && hours > nowHours) {
      return {
        name,
        hours,
        minutesUntil: Math.max(0, Math.round((hours - nowHours) * 60)),
        dayComplete: false
      };
    }
  }
  const isha = times['isha'];
  return {
    name: 'fajr',
    hours: isha,
    minutesUntil: 0,
    dayComplete: true
  };
}

/** "2h 15m" / "45m" style label for a minutes count. */
export function formatCountdown(minutes: number): string {
  if (minutes <= 0) return '0m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}
