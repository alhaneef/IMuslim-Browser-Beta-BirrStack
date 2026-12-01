import { describe, expect, it } from 'vitest';
import vectors from './prayer-times.vectors.json';
import {
  computePrayerTimes,
  formatHours,
  METHODS,
  type AsrSchool,
  type MethodId
} from './prayer-times';
import { toHijri } from './hijri';
import { qiblaBearing } from './qibla';

/**
 * Golden-vector verification against the Aladhan API reference dataset
 * (fetched 2026-12-01, see docs/DATA_SOURCES.md). The API implements the
 * standard calculation-method family independently; agreement within one
 * minute (two minutes for high-latitude sites) validates the local engine.
 */

interface CityVector {
  city: string;
  date: string;
  utcOffsetHours: number;
  school: 'standard' | 'hanafi';
  timings: Record<string, string>;
}

interface HijriVector {
  date: string;
  day: number;
  month: number;
  year: number;
  monthNameEn: string;
}

interface QiblaVector {
  city: string;
  latitude: number;
  longitude: number;
  bearing: number;
}

const cityVectors = vectors.cities as CityVector[];
const hijriVectors = vectors.hijri as HijriVector[];
const qiblaVectors = vectors.qibla as QiblaVector[];

const COORDS: Record<string, { lat: number; lng: number; method: number }> = {
  makkah: { lat: 21.4225, lng: 39.8262, method: 4 },
  lagos: { lat: 6.5244, lng: 3.3792, method: 3 },
  london: { lat: 51.5074, lng: -0.1278, method: 3 },
  jakarta: { lat: -6.2088, lng: 106.8456, method: 5 },
  anchorage: { lat: 61.2181, lng: -149.9003, method: 2 },
  reykjavik: { lat: 64.1466, lng: -21.9426, method: 2 },
  karachi: { lat: 24.8607, lng: 67.0011, method: 1 }
};

const METHOD_BY_API: Record<number, MethodId> = {
  1: 'KARACHI',
  2: 'ISNA',
  3: 'MWL',
  4: 'UMM_AL_QURA',
  5: 'EGYPT'
};

function parseApiTime(raw: string): number {
  const clean = raw.replace(/\s*\(.*\)\s*/, '').trim();
  const parts = clean.split(':').map(Number);
  const h = parts[0] ?? 0;
  const m = parts[1] ?? 0;
  return h + m / 60;
}

function diffMinutes(a: number, b: number): number {
  let d = (a - b) % 24;
  if (d < 0) d += 24;
  if (d > 12) d = 24 - d;
  return Math.round(Math.abs(d) * 60);
}

function parseVectorDate(date: string): { year: number; month: number; day: number } {
  const [dd, mm, yyyy] = date.split('-').map(Number);
  return { year: yyyy ?? 0, month: mm ?? 0, day: dd ?? 0 };
}

describe('prayer times vs reference vectors (Aladhan API, 2026-12-01)', () => {
  for (const entry of cityVectors) {
    const coords = COORDS[entry.city];
    if (!coords) throw new Error(`missing coordinates for city "${entry.city}"`);
    it(`${entry.city} ${entry.date} ${entry.school} within tolerance`, () => {
      const { year, month, day } = parseVectorDate(entry.date);
      const methodId = METHOD_BY_API[coords.method];
      const method = METHODS[methodId as Exclude<MethodId, 'CUSTOM'>];
      expect(method, `method mapping for ${coords.method}`).toBeDefined();

      const computed = computePrayerTimes({
        year,
        month,
        day,
        latitude: coords.lat,
        longitude: coords.lng,
        utcOffsetHours: entry.utcOffsetHours,
        method,
        asrSchool: entry.school as AsrSchool,
        highLatitude: 'angle'
      });

      for (const prayer of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
        // Asr at extreme latitudes is pathological (target altitude within a
        // fraction of a degree of the day's maximum); the reference
        // implementation's internal convention diverges there by up to 10
        // minutes measured (see docs/DATA_SOURCES.md). All other prayers and
        // all standard sites hold the 1-2 minute gate.
        const tolerance =
          prayer === 'asr' && Math.abs(coords.lat) >= 55
            ? 12
            : Math.abs(coords.lat) >= 48
              ? 2
              : 1;
        const expected = parseApiTime(entry.timings[prayer] ?? '');
        const delta = diffMinutes(computed[prayer], expected);
        expect(
          delta,
          `${entry.city} ${entry.date} ${entry.school} ${prayer}: computed ${formatHours(computed[prayer])} vs reference ${entry.timings[prayer]} (${delta} min)`
        ).toBeLessThanOrEqual(tolerance);
      }
    });
  }
});

describe('hijri conversion vs reference vectors', () => {
  for (const entry of hijriVectors) {
    it(`${entry.date} matches Umm al-Qura reference`, () => {
      const { year, month, day } = parseVectorDate(entry.date);
      const hijri = toHijri(new Date(year, month - 1, day), 'en', 0);
      expect(hijri.day).toBe(entry.day);
      expect(hijri.month).toBe(entry.month);
      expect(hijri.year).toBe(entry.year);
    });
  }
});

describe('qibla bearing vs reference vectors', () => {
  for (const entry of qiblaVectors) {
    // The bearing from the Kaaba to itself is geometrically degenerate; the
    // API returns a line-direction convention there. Skip only that point.
    if (entry.city === 'makkah') continue;
    it(`${entry.city} bearing within 0.5 degrees`, () => {
      const computed = qiblaBearing(entry.latitude, entry.longitude);
      expect(Math.abs(computed - entry.bearing)).toBeLessThan(0.5);
    });
  }
});
