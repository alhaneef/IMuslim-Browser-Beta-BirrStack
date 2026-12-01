import { describe, expect, it } from 'vitest';
import {
  ADHKAR_SETTINGS_DEFAULTS,
  incrementCounter,
  isQuietHour,
  isValidDayKey,
  normalizeAdhkarSettings
} from './adhkar-store-schema';

describe('adhkar settings normalization', () => {
  it('falls back to defaults for garbage input', () => {
    expect(normalizeAdhkarSettings(null)).toEqual(ADHKAR_SETTINGS_DEFAULTS);
    expect(normalizeAdhkarSettings('junk')).toEqual(ADHKAR_SETTINGS_DEFAULTS);
  });

  it('accepts valid values and drops invalid ones', () => {
    const state = normalizeAdhkarSettings({
      remindersEnabled: false,
      intervalMinutes: 30,
      channels: ['toast', 'modal', 'bogus'],
      quietHours: { enabled: true, startHour: 22, endHour: 4 },
      counters: { '1448-6-21': { '1': 3, '2': 9999 } }
    });
    expect(state.remindersEnabled).toBe(false);
    expect(state.intervalMinutes).toBe(30);
    expect(state.channels).toEqual(['toast', 'modal']);
    expect(state.quietHours).toEqual({ enabled: true, startHour: 22, endHour: 4 });
    expect(state.counters['1448-6-21']).toEqual({ '1': 3 });
  });

  it('clamps interval and hour bounds', () => {
    const state = normalizeAdhkarSettings({ intervalMinutes: 2, quietHours: { startHour: 25, endHour: -1 } });
    expect(state.intervalMinutes).toBe(ADHKAR_SETTINGS_DEFAULTS.intervalMinutes);
    expect(state.quietHours.startHour).toBe(ADHKAR_SETTINGS_DEFAULTS.quietHours.startHour);
    expect(state.quietHours.endHour).toBe(ADHKAR_SETTINGS_DEFAULTS.quietHours.endHour);
  });

  it('validates hijri day keys', () => {
    expect(isValidDayKey('1448-6-21')).toBe(true);
    expect(isValidDayKey('2026-12-01')).toBe(true);
    expect(isValidDayKey('junk')).toBe(false);
    expect(isValidDayKey('1448-6-21;DROP')).toBe(false);
  });
});

describe('quiet hours', () => {
  const enabled = (start: number, end: number) => normalizeAdhkarSettings({ quietHours: { enabled: true, startHour: start, endHour: end } });

  it('treats a window crossing midnight correctly', () => {
    const s = enabled(23, 5);
    expect(isQuietHour(s, 23.5)).toBe(true);
    expect(isQuietHour(s, 2)).toBe(true);
    expect(isQuietHour(s, 12)).toBe(false);
  });

  it('treats a same-day window correctly', () => {
    const s = enabled(13, 15);
    expect(isQuietHour(s, 14)).toBe(true);
    expect(isQuietHour(s, 16)).toBe(false);
  });

  it('never quiets when disabled or degenerate', () => {
    const s = normalizeAdhkarSettings({ quietHours: { enabled: false, startHour: 1, endHour: 2 } });
    expect(isQuietHour(s, 1.5)).toBe(false);
    const degenerate = enabled(5, 5);
    expect(isQuietHour(degenerate, 5.5)).toBe(false);
  });
});

describe('dhikr counters', () => {
  it('increments within the repeat target', () => {
    let counters: Record<string, Record<string, number>> = {};
    const first = incrementCounter(counters, '1448-6-21', 'item1', 3);
    counters = first.counters;
    expect(first.count).toBe(1);
    const second = incrementCounter(counters, '1448-6-21', 'item1', 3);
    counters = second.counters;
    const third = incrementCounter(counters, '1448-6-21', 'item1', 3);
    counters = third.counters;
    const fourth = incrementCounter(counters, '1448-6-21', 'item1', 3);
    expect(fourth.count).toBe(3); // capped at target
    expect(counters['1448-6-21']?.item1).toBe(3);
  });

  it('keeps days isolated', () => {
    let counters: Record<string, Record<string, number>> = {};
    counters = incrementCounter(counters, '1448-6-21', 'a', 10).counters;
    const other = incrementCounter(counters, '1448-6-22', 'a', 10);
    expect(other.count).toBe(1);
  });
});
