import { describe, expect, it } from 'vitest';
import { computePrayerTimes, formatHours, METHODS } from './prayer-times';
import { formatCountdown, nextPrayerFrom } from './next-prayer';

describe('next prayer resolution', () => {
  const times = computePrayerTimes({
    year: 2026,
    month: 12,
    day: 1,
    latitude: 21.4225,
    longitude: 39.8262,
    utcOffsetHours: 3,
    method: METHODS.UMM_AL_QURA,
    asrSchool: 'standard',
    highLatitude: 'angle'
  });

  it('finds the next prayer during the morning', () => {
    const next = nextPrayerFrom(times, 9); // 09:00 local
    expect(next.name).toBe('dhuhr');
    expect(next.dayComplete).toBe(false);
    expect(next.minutesUntil).toBeGreaterThan(0);
  });

  it('finds fajr before dawn', () => {
    const next = nextPrayerFrom(times, 3); // 03:00 local, before fajr
    expect(next.name).toBe('fajr');
    expect(next.minutesUntil).toBeGreaterThan(0);
  });

  it('reports the day complete after isha', () => {
    const next = nextPrayerFrom(times, 23.9);
    expect(next.dayComplete).toBe(true);
    expect(next.wrapped).toBe(false);
    expect(next.minutesUntil).toBe(0);
  });

  it('counts down to tomorrow fajr after isha when tomorrow data is given', () => {
    // 21:30 local, tomorrow fajr 05:12 -> 7h42m = 462 minutes.
    const next = nextPrayerFrom(times, 21.5, 5.2);
    expect(next.name).toBe('fajr');
    expect(next.wrapped).toBe(true);
    expect(next.dayComplete).toBe(false);
    expect(next.minutesUntil).toBe(Math.round((24 - 21.5 + 5.2) * 60));
    expect(next.minutesUntil).toBe(462);
  });

  it('rolls over the midnight boundary with correct arithmetic', () => {
    // 23:59 -> tomorrow fajr 02:21: (24 - 23.9833 + 2.35) * 60 = 142 minutes.
    const next = nextPrayerFrom(times, 23.9833, 2.35);
    expect(next.wrapped).toBe(true);
    expect(next.minutesUntil).toBe(Math.round((24 - 23.9833 + 2.35) * 60));
    expect(next.minutesUntil).toBe(142);
  });

  it('handles NaN prayer times gracefully', () => {
    const nanTimes = { fajr: NaN, sunrise: NaN, dhuhr: NaN, asr: NaN, maghrib: NaN, isha: NaN };
    const next = nextPrayerFrom(nanTimes, 10);
    expect(next.dayComplete).toBe(true);
  });

  it('formats countdowns', () => {
    expect(formatCountdown(0)).toBe('0m');
    expect(formatCountdown(45)).toBe('45m');
    expect(formatCountdown(135)).toBe('2h 15m');
  });

  it('formats engine hours consistently', () => {
    expect(formatHours(times.fajr)).toMatch(/^\d{2}:\d{2}$/);
  });
});
