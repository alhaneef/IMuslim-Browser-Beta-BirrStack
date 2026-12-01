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
  /** Decimal local hours of the next prayer (tomorrow's fajr when wrapped). */
  hours: number;
  /** Minutes remaining until the next prayer (0 if now is past all of them). */
  minutesUntil: number;
  /** True when every prayer of the day has passed and no tomorrow data was given. */
  dayComplete: boolean;
  /** True when the countdown rolled over to tomorrow's fajr. */
  wrapped: boolean;
}

export function nextPrayerFrom(
  times: PrayerTimes,
  nowHours: number,
  tomorrowFajrHours?: number
): NextPrayer {
  for (const name of PRAYER_ORDER) {
    const hours = times[name];
    if (!Number.isNaN(hours) && hours > nowHours) {
      return {
        name,
        hours,
        minutesUntil: Math.max(0, Math.round((hours - nowHours) * 60)),
        dayComplete: false,
        wrapped: false
      };
    }
  }
  // Past isha: count down to tomorrow's fajr when the caller supplies it
  // (SPEC 11.2 - the dashboard never shows an empty countdown).
  if (tomorrowFajrHours !== undefined && !Number.isNaN(tomorrowFajrHours)) {
    return {
      name: 'fajr',
      hours: tomorrowFajrHours,
      minutesUntil: Math.max(1, Math.round((24 - nowHours + tomorrowFajrHours) * 60)),
      dayComplete: false,
      wrapped: true
    };
  }
  const isha = times['isha'];
  return {
    name: 'fajr',
    hours: isha,
    minutesUntil: 0,
    dayComplete: true,
    wrapped: false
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
