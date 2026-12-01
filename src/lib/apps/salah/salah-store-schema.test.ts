import { describe, expect, it } from 'vitest';
import { normalizeSalahSettings, SALAH_SETTINGS_DEFAULTS } from './salah-store-schema';

describe('salah settings normalization', () => {
  it('falls back to defaults for garbage input', () => {
    expect(normalizeSalahSettings(null)).toEqual(SALAH_SETTINGS_DEFAULTS);
    expect(normalizeSalahSettings('junk')).toEqual(SALAH_SETTINGS_DEFAULTS);
  });

  it('accepts valid values verbatim', () => {
    const state = normalizeSalahSettings({
      location: { latitude: 51.5074, longitude: -0.1278, label: 'London', utcOffsetHours: 0 },
      method: 'MWL',
      asrSchool: 'hanafi',
      highLatitude: 'seventh',
      iqamahOffsets: { dhuhr: 25, isha: 15 },
      salahModeEnabled: false,
      salahModeGraceMinutes: 45
    });
    expect(state.location).toEqual({ latitude: 51.5074, longitude: -0.1278, label: 'London', utcOffsetHours: 0 });
    expect(state.method).toBe('MWL');
    expect(state.asrSchool).toBe('hanafi');
    expect(state.highLatitude).toBe('seventh');
    expect(state.iqamahOffsets).toEqual({ dhuhr: 25, isha: 15 });
    expect(state.salahModeEnabled).toBe(false);
    expect(state.salahModeGraceMinutes).toBe(45);
  });

  it('rejects out-of-range coordinates and offsets', () => {
    const state = normalizeSalahSettings({
      location: { latitude: 500, longitude: -999, label: 'bad', utcOffsetHours: 99 },
      iqamahOffsets: { fajr: -5, dhuhr: 500, asr: 10.7 },
      salahModeGraceMinutes: 0
    });
    expect(state.location).toEqual(SALAH_SETTINGS_DEFAULTS.location);
    expect(state.iqamahOffsets).toEqual({ asr: 11 }); // only the valid offset survives, rounded
    expect(state.salahModeGraceMinutes).toBe(SALAH_SETTINGS_DEFAULTS.salahModeGraceMinutes);
  });

  it('rejects unknown method, school, and high-latitude values', () => {
    const state = normalizeSalahSettings({
      method: 'MOON',
      asrSchool: 'jafari-pending-verification',
      highLatitude: 'always'
    });
    expect(state.method).toBe(SALAH_SETTINGS_DEFAULTS.method);
    expect(state.asrSchool).toBe(SALAH_SETTINGS_DEFAULTS.asrSchool);
    expect(state.highLatitude).toBe(SALAH_SETTINGS_DEFAULTS.highLatitude);
  });
});
