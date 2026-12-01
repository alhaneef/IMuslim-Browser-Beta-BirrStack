import { describe, expect, it } from 'vitest';
import {
  DEFAULT_IQAMAH_OFFSETS,
  formatTriggerHours,
  pendingSalahTrigger,
  triggerHours,
  type IqamahProfile
} from './salah-mode';
import type { PrayerTimes } from './prayer-times';

const times: PrayerTimes = {
  fajr: 5.0,
  sunrise: 6.2,
  dhuhr: 12.0,
  asr: 15.3,
  maghrib: 18.0,
  isha: 19.5
};

const profile: IqamahProfile = {
  id: 'masjid-a',
  name: 'Masjid A',
  offsets: { dhuhr: 30, isha: 10 }
};

describe('iqamah triggers', () => {
  it('uses the configured offset when present and defaults otherwise', () => {
    expect(triggerHours(times, profile, 'dhuhr')).toBeCloseTo(12.5, 5);
    expect(triggerHours(times, profile, 'isha')).toBeCloseTo(19.666, 2);
    expect(triggerHours(times, profile, 'fajr')).toBeCloseTo(5 + DEFAULT_IQAMAH_OFFSETS.fajr / 60, 5);
    expect(triggerHours(times, null, 'maghrib')).toBeCloseTo(18.25, 5);
  });

  it('handles NaN adhan times (polar days)', () => {
    const nanTimes: PrayerTimes = { ...times, fajr: NaN };
    expect(triggerHours(nanTimes, profile, 'fajr')).toBeNaN();
  });

  it('formats triggers', () => {
    expect(formatTriggerHours(12.5)).toBe('12:30');
    expect(formatTriggerHours(NaN)).toBe('--:--');
  });
});

describe('salah mode triggering', () => {
  it('triggers between iqamah and grace end', () => {
    // dhuhr iqamah at 12:30 with default 30-minute grace -> 12:45 in window
    expect(pendingSalahTrigger(times, profile, 12.75, 30)).toBe('dhuhr');
    expect(pendingSalahTrigger(times, profile, 12.1, 30)).toBeNull(); // before iqamah
    expect(pendingSalahTrigger(times, profile, 13.5, 30)).toBeNull(); // past grace
  });

  it('picks the first in-window prayer in order', () => {
    // isha trigger 19:40 + 30 min grace; 20:00 is inside
    expect(pendingSalahTrigger(times, profile, 20.0, 30)).toBe('isha');
  });

  it('returns null when nothing is pending', () => {
    expect(pendingSalahTrigger(times, profile, 9.0, 30)).toBeNull();
    expect(pendingSalahTrigger(times, profile, 23.9, 30)).toBeNull();
  });
});
