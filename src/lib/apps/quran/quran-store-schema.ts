/**
 * Qur'an app persistence schema - pure logic, unit-testable without a UI
 * (SPEC Section 6.7: bookmarks, per-ayah states, last-read position).
 */

export interface QuranBookmark {
  /** global ayah number 1..6236 */
  ayah: number;
  surah: number;
  ayahInSurah: number;
  /** unix ms when bookmarked */
  createdAt: number;
  note?: string;
}

export type AyahStudyState = 'new' | 'learning' | 'memorized';

export interface QuranReadingState {
  bookmarks: QuranBookmark[];
  /** last read position per mode */
  lastRead: { surah: number; ayahInSurah: number } | null;
  states: Record<string, AyahStudyState>;
}

export const QURAN_STATE_DEFAULTS: QuranReadingState = {
  bookmarks: [],
  lastRead: null,
  states: {}
};

export const MAX_BOOKMARKS = 500;

function isValidPosition(value: unknown): value is { surah: number; ayahInSurah: number } {
  if (typeof value !== 'object' || value === null) return false;
  const raw = value as Record<string, unknown>;
  return (
    typeof raw['surah'] === 'number' &&
    Number.isInteger(raw['surah']) &&
    raw['surah'] >= 1 &&
    raw['surah'] <= 114 &&
    typeof raw['ayahInSurah'] === 'number' &&
    Number.isInteger(raw['ayahInSurah']) &&
    raw['ayahInSurah'] >= 1
  );
}

/** Strict validation on load; corrupt entries are dropped, never crash. */
export function normalizeQuranState(input: unknown): QuranReadingState {
  if (typeof input !== 'object' || input === null) return { ...QURAN_STATE_DEFAULTS };
  const raw = input as Record<string, unknown>;

  const bookmarks: QuranBookmark[] = Array.isArray(raw['bookmarks'])
    ? (raw['bookmarks'] as unknown[])
        .filter((b): b is QuranBookmark => {
          if (typeof b !== 'object' || b === null) return false;
          const r = b as Record<string, unknown>;
          return (
            typeof r['ayah'] === 'number' &&
            r['ayah'] >= 1 &&
            r['ayah'] <= 6236 &&
            typeof r['surah'] === 'number' &&
            r['surah'] >= 1 &&
            r['surah'] <= 114 &&
            typeof r['ayahInSurah'] === 'number' &&
            r['ayahInSurah'] >= 1 &&
            typeof r['createdAt'] === 'number'
          );
        })
        .slice(0, MAX_BOOKMARKS)
    : [];

  const states: Record<string, AyahStudyState> = {};
  if (typeof raw['states'] === 'object' && raw['states'] !== null) {
    for (const [key, value] of Object.entries(raw['states'] as Record<string, unknown>)) {
      if (value === 'new' || value === 'learning' || value === 'memorized') {
        states[key] = value;
      }
    }
  }

  return {
    bookmarks,
    states,
    lastRead: isValidPosition(raw['lastRead']) ? raw['lastRead'] : null
  };
}

export function isBookmarked(state: QuranReadingState, ayah: number): boolean {
  return state.bookmarks.some((b) => b.ayah === ayah);
}

export function withBookmarkToggled(state: QuranReadingState, bookmark: QuranBookmark): QuranReadingState {
  const exists = state.bookmarks.some((b) => b.ayah === bookmark.ayah);
  const bookmarks = exists
    ? state.bookmarks.filter((b) => b.ayah !== bookmark.ayah)
    : [...state.bookmarks, bookmark].slice(-MAX_BOOKMARKS);
  return { ...state, bookmarks };
}
