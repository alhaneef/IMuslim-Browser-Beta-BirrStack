import { describe, expect, it } from 'vitest';
import { clampDayOffset, formatGregorian, formatHijri, toHijri } from './hijri';

const SAMPLES = [
  new Date(2026, 11, 1),
  new Date(2026, 0, 1),
  new Date(2000, 5, 15),
  new Date(2030, 7, 31)
];

describe('hijri conversion (Umm al-Qura via platform ICU)', () => {
  it('returns structurally valid dates for sample days', () => {
    for (const date of SAMPLES) {
      const h = toHijri(date, 'en');
      expect(h.year).toBeGreaterThanOrEqual(1420);
      expect(h.year).toBeLessThanOrEqual(1460);
      expect(h.month).toBeGreaterThanOrEqual(1);
      expect(h.month).toBeLessThanOrEqual(12);
      expect(h.day).toBeGreaterThanOrEqual(1);
      expect(h.day).toBeLessThanOrEqual(30);
      expect(h.monthName.length).toBeGreaterThan(0);
      expect(h.weekdayName.length).toBeGreaterThan(0);
    }
  });

  it('day offset shifts the Hijri day by exactly the shifted Gregorian day', () => {
    const base = new Date(2026, 11, 1);
    const viaOffset = toHijri(base, 'en', 1);
    const viaDate = toHijri(new Date(base.getTime() + 86400000), 'en', 0);
    expect(viaOffset.day).toBe(viaDate.day);
    expect(viaOffset.month).toBe(viaDate.month);
    expect(viaOffset.year).toBe(viaDate.year);
  });

  it('clamps the day offset to the documented bounds', () => {
    expect(clampDayOffset(5)).toBe(2);
    expect(clampDayOffset(-5)).toBe(-2);
    expect(clampDayOffset(1.4)).toBe(1);
    expect(clampDayOffset(Number.NaN)).toBe(0);
  });

  it('formats the Hijri string with the year and era marker', () => {
    const h = toHijri(new Date(2026, 11, 1), 'en');
    const text = formatHijri(h, 'en');
    expect(text).toContain(String(h.year));
    expect(text).toContain('AH');
    const arText = formatHijri(h, 'ar');
    expect(arText).toContain('هـ');
  });

  it('returns the Arabic month name for the ar locale (regression: Latin month name leaked into Arabic strings)', () => {
    const h = toHijri(new Date(2026, 11, 1), 'ar');
    expect(h.monthName).not.toMatch(/[A-Za-z]/);
    const text = formatHijri(h, 'ar');
    expect(text).toContain(h.monthName);
    expect(text).not.toContain('Jumada');
  });

  it('formats a Gregorian string containing the year', () => {
    const text = formatGregorian(new Date(2026, 11, 1), 'en');
    expect(text).toContain('2026');
  });
});
