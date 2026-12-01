/**
 * Adhkar settings + counter state (BirrStack signals), persisted through the
 * schema-versioned store. Pure validation lives in adhkar-store-schema.ts.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { signal } from 'birrstack-core';
import { loadStore, saveStore } from '../../core/storage';
import { incrementCounter, normalizeAdhkarSettings, type AdhkarSettings, type ReminderChannel } from './adhkar-store-schema';
import { toHijri } from '../../islamic/hijri';

const ADHKAR_KEY = 'imuslim.adhkar';
const ADHKAR_SCHEMA_VERSION = 1;

function loadInitial(): AdhkarSettings {
  return normalizeAdhkarSettings(loadStore<unknown>(ADHKAR_KEY, ADHKAR_SCHEMA_VERSION));
}

export const adhkarSettings = signal<AdhkarSettings>(loadInitial());

function persist(): void {
  saveStore(ADHKAR_KEY, ADHKAR_SCHEMA_VERSION, adhkarSettings.value);
}

export function setRemindersEnabled(enabled: boolean): void {
  adhkarSettings.value = { ...adhkarSettings.value, remindersEnabled: enabled };
  persist();
}

export function setIntervalMinutes(minutes: number): void {
  if (Number.isFinite(minutes) && minutes >= 5 && minutes <= 720) {
    adhkarSettings.value = { ...adhkarSettings.value, intervalMinutes: Math.round(minutes) };
    persist();
  }
}

export function setChannels(channels: ReminderChannel[]): void {
  if (channels.length > 0) {
    adhkarSettings.value = { ...adhkarSettings.value, channels: [...channels] };
    persist();
  }
}

export function setQuietHours(enabled: boolean, startHour: number, endHour: number): void {
  const clamp = (h: number) => (Number.isFinite(h) ? Math.min(23, Math.max(0, Math.round(h))) : 0);
  adhkarSettings.value = {
    ...adhkarSettings.value,
    quietHours: { enabled, startHour: clamp(startHour), endHour: clamp(endHour) }
  };
  persist();
}

/** Hijri day key for today's counters. */
export function todayDayKey(now: Date = new Date()): string {
  const h = toHijri(now, 'en', 0);
  return h.year + '-' + h.month + '-' + h.day;
}

export function currentCount(itemId: string, dayKey = todayDayKey()): number {
  return adhkarSettings.value.counters[dayKey]?.[itemId] ?? 0;
}

export function bumpCounter(itemId: string, target?: number, dayKey = todayDayKey()): number {
  const result = incrementCounter(adhkarSettings.value.counters, dayKey, itemId, target);
  adhkarSettings.value = { ...adhkarSettings.value, counters: result.counters };
  persist();
  return result.count;
}

export type { AdhkarSettings, ReminderChannel };
