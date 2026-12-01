/**
 * Qur'an reading state (BirrStack signals) persisted through the
 * schema-versioned store layer. Pure validation lives in quran-store-schema.ts.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { signal } from 'birrstack-core';
import { loadStore, saveStore } from '../../core/storage';
import {
  normalizeQuranState,
  withBookmarkToggled,
  type AyahStudyState,
  type QuranBookmark,
  type QuranReadingState
} from './quran-store-schema';

const QURAN_STATE_KEY = 'imuslim.quran';
const QURAN_STATE_SCHEMA_VERSION = 1;

function loadInitial(): QuranReadingState {
  return normalizeQuranState(loadStore<unknown>(QURAN_STATE_KEY, QURAN_STATE_SCHEMA_VERSION));
}

export const quranState = signal<QuranReadingState>(loadInitial());

function persist(): void {
  saveStore(QURAN_STATE_KEY, QURAN_STATE_SCHEMA_VERSION, quranState.value);
}

export function toggleBookmark(bookmark: QuranBookmark): void {
  quranState.value = withBookmarkToggled(quranState.value, bookmark);
  persist();
}

export function setLastRead(surah: number, ayahInSurah: number): void {
  quranState.value = { ...quranState.value, lastRead: { surah, ayahInSurah } };
  persist();
}

export function setAyahStudyState(ayah: number, studyState: AyahStudyState): void {
  const states = { ...quranState.value.states };
  if (studyState === 'new') {
    delete states[String(ayah)];
  } else {
    states[String(ayah)] = studyState;
  }
  quranState.value = { ...quranState.value, states };
  persist();
}

export type { AyahStudyState, QuranBookmark, QuranReadingState };
