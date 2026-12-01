/**
 * Notes state (BirrStack signals), persisted through the schema-versioned
 * store. Pure validation lives in notes-schema.ts. At-rest encryption for
 * notes lands with the passphrase app-lock (settings milestone) via the
 * encrypted KV layer; until then notes are local-only plaintext, like every
 * other store (SPEC Section 15.4 records the plan).
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { computed, signal } from 'birrstack-core';
import { loadStore, saveStore } from '../../core/storage';
import { makeNoteId, normalizeNotesState, sortNotesForList, type Note, type NotesState } from './notes-schema';

const NOTES_KEY = 'imuslim.notes';
const NOTES_SCHEMA_VERSION = 1;

function loadInitial(): NotesState {
  return normalizeNotesState(loadStore<unknown>(NOTES_KEY, NOTES_SCHEMA_VERSION));
}

export const notes = signal<NotesState>(loadInitial());

function persist(): void {
  saveStore(NOTES_KEY, NOTES_SCHEMA_VERSION, notes.value);
}

export function createNote(title: string, body: string): Note | null {
  const cleanTitle = title.trim();
  if (cleanTitle.length === 0) return null;
  const now = Date.now();
  const note: Note = { id: makeNoteId(), title: cleanTitle, body: body.slice(0, 50000), createdAt: now, updatedAt: now, tags: [], pinned: false };
  notes.value = { notes: [note, ...notes.value.notes] };
  persist();
  return note;
}

/** Browser-integrated capture: a note carrying its source page (SPEC-NOTES). */
export function createClipNote(title: string, body: string, url: string): Note | null {
  const cleanTitle = title.trim();
  if (cleanTitle.length === 0) return null;
  const now = Date.now();
  const note: Note = {
    id: makeNoteId(),
    title: cleanTitle.slice(0, 140),
    body: body.slice(0, 50000),
    createdAt: now,
    updatedAt: now,
    tags: [],
    pinned: false,
    url: url.startsWith('https://') || url.startsWith('http://') ? url : undefined
  };
  notes.value = { notes: [note, ...notes.value.notes] };
  persist();
  return note;
}

export function updateNote(id: string, title: string, body: string, tags?: string[]): boolean {
  const cleanTitle = title.trim();
  if (cleanTitle.length === 0) return false;
  const now = Date.now();
  let updated = false;
  notes.value = {
    notes: notes.value.notes.map((n) => {
      if (n.id !== id) return n;
      updated = true;
      return { ...n, title: cleanTitle, body: body.slice(0, 50000), tags: tags ?? n.tags, updatedAt: now };
    })
  };
  if (updated) persist();
  return updated;
}

export function togglePin(id: string): void {
  notes.value = {
    notes: notes.value.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned, updatedAt: Date.now() } : n))
  };
  persist();
}

export function setTags(id: string, tags: string[]): void {
  notes.value = {
    notes: notes.value.notes.map((n) => (n.id === id ? { ...n, tags: tags.slice(0, 10), updatedAt: Date.now() } : n))
  };
  persist();
}

export function deleteNote(id: string): void {
  notes.value = { notes: notes.value.notes.filter((n) => n.id !== id) };
  persist();
}

export function findNote(id: string): Note | null {
  return notes.value.notes.find((n) => n.id === id) ?? null;
}

export const sortedNotes = computed(() => sortNotesForList(notes.value.notes));

export type { Note, NotesState };
