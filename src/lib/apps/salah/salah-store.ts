/**
 * Salah settings state (BirrStack signals) persisted through the
 * schema-versioned store. Pure validation lives in salah-store-schema.ts.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { signal } from 'birrstack-core';
import { loadStore, saveStore } from '../../core/storage';
import {
  normalizeSalahSettings,
  SALAH_SETTINGS_DEFAULTS,
  type SalahLocation,
  type SalahSettings
} from './salah-store-schema';
import type { AsrSchool, HighLatitudeMode, MethodId } from '../../islamic/prayer-times';
import type { SalahPrayer } from '../../islamic/salah-mode';

const SALAH_KEY = 'imuslim.salah';
const SALAH_SCHEMA_VERSION = 1;

function loadInitial(): SalahSettings {
  return normalizeSalahSettings(loadStore<unknown>(SALAH_KEY, SALAH_SCHEMA_VERSION));
}

export const salahSettings = signal<SalahSettings>(loadInitial());

function persist(): void {
  saveStore(SALAH_KEY, SALAH_SCHEMA_VERSION, salahSettings.value);
}

export function setLocation(location: SalahLocation): void {
  salahSettings.value = { ...salahSettings.value, location: { ...location } };
  persist();
}

export function setMethod(method: Exclude<MethodId, 'CUSTOM'>): void {
  salahSettings.value = { ...salahSettings.value, method };
  persist();
}

export function setAsrSchool(school: AsrSchool): void {
  salahSettings.value = { ...salahSettings.value, asrSchool: school };
  persist();
}

export function setHighLatitude(mode: HighLatitudeMode): void {
  salahSettings.value = { ...salahSettings.value, highLatitude: mode };
  persist();
}

export function setIqamahOffset(prayer: SalahPrayer, minutes: number): void {
  if (!Number.isFinite(minutes) || minutes < 0 || minutes > 120) return;
  salahSettings.value = {
    ...salahSettings.value,
    iqamahOffsets: { ...salahSettings.value.iqamahOffsets, [prayer]: Math.round(minutes) }
  };
  persist();
}

export function setSalahModeEnabled(enabled: boolean): void {
  salahSettings.value = { ...salahSettings.value, salahModeEnabled: enabled };
  persist();
}

export { SALAH_SETTINGS_DEFAULTS };
