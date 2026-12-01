/**
 * Salah settings schema - pure validation (SPEC Section 9). Defaults honor
 * Makkah / Umm al-Qura; everything is user-selectable and persisted through
 * the schema-versioned envelope.
 */
import type { AsrSchool, HighLatitudeMode, MethodId } from '../../islamic/prayer-times';
import type { SalahPrayer } from '../../islamic/salah-mode';

export interface SalahLocation {
  latitude: number;
  longitude: number;
  label: string;
  /** fixed UTC offset of the location (hours) used for local display */
  utcOffsetHours: number;
}

export interface SalahSettings {
  location: SalahLocation;
  method: Exclude<MethodId, 'CUSTOM'>;
  asrSchool: AsrSchool;
  highLatitude: HighLatitudeMode;
  /** minutes after adhan per prayer; missing keys use engine defaults */
  iqamahOffsets: Partial<Record<SalahPrayer, number>>;
  salahModeEnabled: boolean;
  salahModeGraceMinutes: number;
}

const METHODS = ['MWL', 'ISNA', 'EGYPT', 'UMM_AL_QURA', 'KARACHI', 'SINGAPORE'] as const;
const SCHOOLS = ['standard', 'hanafi'] as const;
const HIGH_LAT = ['none', 'middle', 'seventh', 'angle'] as const;

export const SALAH_SETTINGS_DEFAULTS: SalahSettings = {
  location: { latitude: 21.4225, longitude: 39.8262, label: 'Makkah', utcOffsetHours: 3 },
  method: 'UMM_AL_QURA',
  asrSchool: 'standard',
  highLatitude: 'angle',
  iqamahOffsets: {},
  salahModeEnabled: true,
  salahModeGraceMinutes: 30
};

function clampLat(v: unknown): number | null {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : NaN;
  return n >= -90 && n <= 90 ? n : null;
}

function clampLng(v: unknown): number | null {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : NaN;
  return n >= -180 && n <= 180 ? n : null;
}

function clampOffset(v: unknown): number | null {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : NaN;
  return n >= 0 && n <= 120 ? n : null;
}

function clampUtcOffset(v: unknown): number | null {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : NaN;
  return n >= -12 && n <= 14 ? n : null;
}

export function normalizeSalahSettings(input: unknown): SalahSettings {
  const base = { ...SALAH_SETTINGS_DEFAULTS };
  if (typeof input !== 'object' || input === null) return base;
  const raw = input as Record<string, unknown>;

  if (typeof raw['location'] === 'object' && raw['location'] !== null) {
    const loc = raw['location'] as Record<string, unknown>;
    const lat = clampLat(loc['latitude']);
    const lng = clampLng(loc['longitude']);
    if (lat !== null && lng !== null) {
      const utcOffsetHours = clampUtcOffset(loc['utcOffsetHours']) ?? base.location.utcOffsetHours;
      base.location = {
        latitude: lat,
        longitude: lng,
        label: typeof loc['label'] === 'string' && loc['label'].length <= 80 ? loc['label'] : base.location.label,
        utcOffsetHours
      };
    }
  }
  const method = raw['method'];
  if (typeof method === 'string' && (METHODS as readonly string[]).includes(method)) {
    base.method = method as SalahSettings['method'];
  }
  const school = raw['asrSchool'];
  if (typeof school === 'string' && (SCHOOLS as readonly string[]).includes(school)) {
    base.asrSchool = school as AsrSchool;
  }
  const highLat = raw['highLatitude'];
  if (typeof highLat === 'string' && (HIGH_LAT as readonly string[]).includes(highLat)) {
    base.highLatitude = highLat as HighLatitudeMode;
  }
  if (typeof raw['iqamahOffsets'] === 'object' && raw['iqamahOffsets'] !== null) {
    const offsets: Partial<Record<SalahPrayer, number>> = {};
    for (const [prayer, value] of Object.entries(raw['iqamahOffsets'] as Record<string, unknown>)) {
      const clamped = clampOffset(value);
      if (
        clamped !== null &&
        (prayer === 'fajr' || prayer === 'dhuhr' || prayer === 'asr' || prayer === 'maghrib' || prayer === 'isha')
      ) {
        offsets[prayer] = clamped;
      }
    }
    base.iqamahOffsets = offsets;
  }
  if (typeof raw['salahModeEnabled'] === 'boolean') {
    base.salahModeEnabled = raw['salahModeEnabled'];
  }
  const grace = clampOffset(raw['salahModeGraceMinutes']);
  if (grace !== null && grace >= 1) {
    base.salahModeGraceMinutes = grace;
  }
  return base;
}
