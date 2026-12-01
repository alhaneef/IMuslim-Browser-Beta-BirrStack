import { describe, expect, it } from 'vitest';
import {
  isBookmarked,
  normalizeQuranState,
  QURAN_STATE_DEFAULTS,
  withBookmarkToggled
} from './quran-store-schema';

describe('quran reading state normalization', () => {
  it('falls back to defaults for garbage input', () => {
    expect(normalizeQuranState(null)).toEqual(QURAN_STATE_DEFAULTS);
    expect(normalizeQuranState('junk')).toEqual(QURAN_STATE_DEFAULTS);
    expect(normalizeQuranState(42)).toEqual(QURAN_STATE_DEFAULTS);
  });

  it('drops invalid bookmarks and keeps valid ones', () => {
    const state = normalizeQuranState({
      bookmarks: [
        { ayah: 1, surah: 1, ayahInSurah: 1, createdAt: 1 },
        { ayah: 9999, surah: 2, ayahInSurah: 3, createdAt: 1 },
        { ayah: 2, surah: 200, ayahInSurah: 1, createdAt: 1 },
        'junk'
      ]
    });
    expect(state.bookmarks).toHaveLength(1);
    expect(state.bookmarks[0]?.ayah).toBe(1);
  });

  it('caps bookmarks at the maximum', () => {
    const many = Array.from({ length: 600 }, (_, i) => ({
      ayah: i + 1,
      surah: 1,
      ayahInSurah: i + 1,
      createdAt: 1
    }));
    expect(normalizeQuranState({ bookmarks: many }).bookmarks).toHaveLength(500);
  });

  it('accepts only known study states', () => {
    const state = normalizeQuranState({ states: { '1': 'memorized', '2': 'bogus', '3': 'learning' } });
    expect(state.states['1']).toBe('memorized');
    expect(state.states['2']).toBeUndefined();
    expect(state.states['3']).toBe('learning');
  });

  it('rejects an out-of-range lastRead position', () => {
    expect(normalizeQuranState({ lastRead: { surah: 115, ayahInSurah: 1 } }).lastRead).toBeNull();
    expect(normalizeQuranState({ lastRead: { surah: 2, ayahInSurah: 5 } }).lastRead).toEqual({
      surah: 2,
      ayahInSurah: 5
    });
  });
});

describe('bookmark toggling', () => {
  const base = { ...QURAN_STATE_DEFAULTS };

  it('adds and removes a bookmark', () => {
    const bm = { ayah: 10, surah: 2, ayahInSurah: 3, createdAt: 7 };
    const added = withBookmarkToggled(base, bm);
    expect(isBookmarked(added, 10)).toBe(true);
    const removed = withBookmarkToggled(added, bm);
    expect(isBookmarked(removed, 10)).toBe(false);
    expect(removed.bookmarks).toHaveLength(0);
  });

  it('is idempotent for duplicate additions', () => {
    const bm = { ayah: 10, surah: 2, ayahInSurah: 3, createdAt: 7 };
    const once = withBookmarkToggled(base, bm);
    const twice = withBookmarkToggled(once, bm);
    expect(twice.bookmarks).toHaveLength(0);
  });
});
