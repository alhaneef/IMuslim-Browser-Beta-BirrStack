/**
 * Hijri-first date support. Conversions use the Umm al-Qura calendar built into
 * the platform ICU (Intl islamic-umalqura), with a user-settable day adjustment
 * offset (SPEC Section 13.2). No third-party dependency, no hand-maintained
 * month tables - the platform ICU is the calendar authority.
 */

export interface HijriDate {
  /** Hijri year, e.g. 1448 */
  year: number;
  /** Hijri month, 1-12 */
  month: number;
  /** Hijri day of month, 1-30 */
  day: number;
  /** Localized month name (from ICU, e.g. "Jumada I" / "جمادى الآخرة") */
  monthName: string;
  /** Localized weekday name */
  weekdayName: string;
}

export const HIJRI_DAY_OFFSET_BOUNDS = { min: -2, max: 2 } as const;

export function clampDayOffset(offset: number): number {
  if (!Number.isFinite(offset)) return 0;
  return Math.min(HIJRI_DAY_OFFSET_BOUNDS.max, Math.max(HIJRI_DAY_OFFSET_BOUNDS.min, Math.round(offset)));
}

function addDays(date: Date, days: number): Date {
  const shifted = new Date(date.getTime());
  shifted.setDate(shifted.getDate() + days);
  return shifted;
}

function partsOf(date: Date, calendarTag: string, monthStyle: 'numeric' | 'long'): Map<string, string> {
  const formatter = new Intl.DateTimeFormat(`${calendarTag}-u-ca-islamic-umalqura-nu-latn`, {
    day: 'numeric',
    month: monthStyle,
    year: 'numeric'
  });
  const parts = formatter.formatToParts(date);
  const map = new Map<string, string>();
  for (const part of parts) map.set(part.type, part.value);
  return map;
}

/** Convert a Gregorian date to Hijri (Umm al-Qura) with an optional day offset. */
export function toHijri(date: Date, locale = 'en', dayOffset = 0): HijriDate {
  const shifted = addDays(date, clampDayOffset(dayOffset));
  const numeric = partsOf(shifted, locale, 'numeric');
  const longParts = partsOf(shifted, locale, 'long');
  const year = Number.parseInt(numeric.get('year') ?? '0', 10);
  const month = Number.parseInt(numeric.get('month') ?? '0', 10);
  const day = Number.parseInt(numeric.get('day') ?? '0', 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    throw new Error(`hijri: Intl conversion failed for ${shifted.toISOString()}`);
  }
  const weekday = new Intl.DateTimeFormat(`${locale}-u-ca-gregory`, { weekday: 'long' }).format(date);
  return { year, month, day, monthName: longParts.get('month') ?? '', weekdayName: weekday };
}

/** Formatted Hijri string, e.g. "14 Jumada I 1448 AH". */
export function formatHijri(h: HijriDate, locale = 'en'): string {
  return locale === 'ar'
    ? `${h.day} ${h.monthName} ${h.year} هـ`
    : `${h.day} ${h.monthName} ${h.year} AH`;
}

export function formatGregorian(date: Date, locale = 'en'): string {
  return new Intl.DateTimeFormat(`${locale}-u-ca-gregory`, { dateStyle: 'long' }).format(date);
}
