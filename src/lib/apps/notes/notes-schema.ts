/**
 * Notes schema - pure validation (SPEC Section 12; UI-UX-REBUILD §9 Notes).
 * v2 (R2 rebuild): tags, pinned, and the clip source URL arrive additively —
 * v1 payloads load unchanged with the new fields defaulted. Notes are user
 * input and are never injected as HTML anywhere (SPEC Section 15.1); they
 * render as plain text with paragraph breaks. At-rest encryption lands with
 * the passphrase app-lock (settings milestone) via the encrypted KV layer.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */

export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  updatedAt: number;
  /** up to 10 short tags, comma-split in the editor */
  tags: string[];
  pinned: boolean;
  /** clip source page (https/http only), set when captured from the browser */
  url?: string;
}

export interface NotesState {
  notes: Note[];
}

export const NOTES_STATE_DEFAULTS: NotesState = { notes: [] };

export const MAX_NOTES = 500;
export const NOTE_TITLE_MAX = 140;
export const NOTE_BODY_MAX = 50000;
export const NOTE_TAGS_MAX = 10;
export const NOTE_TAG_MAX = 24;

export function makeNoteId(): string {
  return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function sanitizeText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\u0000\u0001\u0002\u0003\u0004\u0005\u0006\u0007\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const trimmed = cleaned.trim();
  if (trimmed.length === 0) return null;
  return trimmed.slice(0, max);
}

function sanitizeTimestamp(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

function sanitizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const tags: string[] = [];
  for (const item of value.slice(0, NOTE_TAGS_MAX)) {
    const tag = sanitizeText(item, NOTE_TAG_MAX);
    if (tag !== null && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

function sanitizeUrl(value: unknown): string | undefined {
  const url = sanitizeText(value, 2000);
  if (url === null) return undefined;
  if (url.startsWith('https://') || url.startsWith('http://')) return url;
  return undefined;
}

export function normalizeNotesState(input: unknown): NotesState {
  const base: NotesState = { notes: [] };
  if (typeof input !== 'object' || input === null) return base;
  const raw = input as Record<string, unknown>;
  if (!Array.isArray(raw.notes)) return base;

  for (const item of raw.notes.slice(0, MAX_NOTES)) {
    if (typeof item !== 'object' || item === null) continue;
    const n = item as Record<string, unknown>;
    const title = sanitizeText(n.title, NOTE_TITLE_MAX);
    const body = typeof n.body === 'string' ? n.body.slice(0, NOTE_BODY_MAX) : '';
    const createdAt = sanitizeTimestamp(n.createdAt);
    if (title === null || createdAt === null) continue;
    const updatedAt = sanitizeTimestamp(n.updatedAt) ?? createdAt;
    base.notes.push({
      id: String(n.id ?? makeNoteId()),
      title,
      body,
      createdAt,
      updatedAt,
      tags: sanitizeTags(n.tags),
      pinned: n.pinned === true,
      url: sanitizeUrl(n.url)
    });
  }

  base.notes.sort((a, b) => b.updatedAt - a.updatedAt);
  return base;
}

export function searchNotes(notes: Note[], query: string): Note[] {
  const q = query.trim().toLowerCase();
  if (q === '') return notes;
  const terms = q.split(/\s+/).filter((t) => t.length > 0);
  return notes.filter((note) => {
    const hay = (note.title + '\n' + note.body + '\n' + note.tags.join('\n')).toLowerCase();
    return terms.every((term) => hay.includes(term));
  });
}

/** Pinned first, then most recently updated (UI-UX-REBUILD Notes view). */
export function sortNotesForList(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

export function notePreview(body: string, max = 90): string {
  const first = body.split(/\n/).find((line) => line.trim().length > 0) ?? '';
  return first.length > max ? first.slice(0, max - 1) + '…' : first;
}

/** Whitespace-separated word count for the editor footer. */
export function wordCount(body: string): number {
  const words = body.trim().split(/\s+/).filter((w) => w.length > 0);
  return words.length;
}

/** Split a comma-separated tag field into clean tags. */
export function parseTagField(value: string): string[] {
  return sanitizeTags(value.split(','));
}
