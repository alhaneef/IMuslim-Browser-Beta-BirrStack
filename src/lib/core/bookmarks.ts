/**
 * Bookmarks store (SPEC Section 4.3) - the import target and dashboard data.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { computed, signal } from 'birrstack-core';
import { loadStore, saveStore } from '../core/storage';

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  folder: string;
  createdAt: number;
}

interface BookmarksState {
  bookmarks: Bookmark[];
}

const BOOKMARKS_KEY = 'imuslim.bookmarks';
const BOOKMARKS_SCHEMA_VERSION = 1;
const BOOKMARKS_MAX = 5000;

function normalize(input: unknown): BookmarksState {
  const base: BookmarksState = { bookmarks: [] };
  if (typeof input !== 'object' || input === null) return base;
  const raw = (input as { bookmarks?: unknown }).bookmarks;
  if (!Array.isArray(raw)) return base;
  const seen = new Set<string>();
  for (const item of raw.slice(0, BOOKMARKS_MAX)) {
    if (typeof item !== 'object' || item === null) continue;
    const b = item as Partial<Bookmark>;
    if (typeof b.url !== 'string' || !/^https?:\/\/[^\s]+$/i.test(b.url)) continue;
    const key = b.url.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    base.bookmarks.push({
      id: String(b.id ?? 'b' + key.length + Math.random().toString(36).slice(2, 8)),
      title: typeof b.title === 'string' ? b.title.slice(0, 200) : b.url,
      url: b.url,
      folder: typeof b.folder === 'string' ? b.folder.slice(0, 200) : '',
      createdAt: typeof b.createdAt === 'number' && Number.isFinite(b.createdAt) ? b.createdAt : Date.now()
    });
  }
  return base;
}

function loadInitial(): BookmarksState {
  return normalize(loadStore<unknown>(BOOKMARKS_KEY, BOOKMARKS_SCHEMA_VERSION));
}

export const bookmarksStore = signal<BookmarksState>(loadInitial());

function persist(): void {
  saveStore(BOOKMARKS_KEY, BOOKMARKS_SCHEMA_VERSION, bookmarksStore.value);
}

/** Merge bookmarks, deduped by normalized URL. Returns the kept count. */
export function mergeBookmarks(incoming: Bookmark[]): number {
  const existing = bookmarksStore.value.bookmarks;
  const seen = new Set(existing.map((b) => b.url.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase()));
  const additions: Bookmark[] = [];
  for (const item of incoming) {
    const key = item.url.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    additions.push({ ...item, id: 'b' + key.length + Math.random().toString(36).slice(2, 8), createdAt: item.createdAt || Date.now() });
    if (existing.length + additions.length >= BOOKMARKS_MAX) break;
  }
  bookmarksStore.value = { bookmarks: [...existing, ...additions] };
  persist();
  return additions.length;
}

export function removeBookmark(id: string): void {
  bookmarksStore.value = { bookmarks: bookmarksStore.value.bookmarks.filter((b) => b.id !== id) };
  persist();
}

export const bookmarkCount = computed(() => bookmarksStore.value.bookmarks.length);

/** Test seam. */
export function resetBookmarks(): void {
  bookmarksStore.value = { bookmarks: [] };
  persist();
}


