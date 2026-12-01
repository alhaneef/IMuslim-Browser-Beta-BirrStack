import { describe, expect, it } from 'vitest';
import {
  makeNoteId,
  normalizeNotesState,
  notePreview,
  NOTES_STATE_DEFAULTS,
  NOTE_BODY_MAX,
  NOTE_TITLE_MAX,
  searchNotes
} from './notes-schema';

describe('notes schema normalization', () => {
  it('falls back to defaults for garbage input', () => {
    expect(normalizeNotesState('x')).toEqual(NOTES_STATE_DEFAULTS);
    expect(normalizeNotesState(null)).toEqual(NOTES_STATE_DEFAULTS);
  });

  it('keeps valid notes, drops rows without title or createdAt', () => {
    const state = normalizeNotesState({
      notes: [
        { id: 'a', title: 'Tafsir notes', body: 'Page 12 ayah 5', createdAt: 100, updatedAt: 200 },
        { title: 'no createdAt' },
        { id: 'b', title: '   ', createdAt: 100 }
      ]
    });
    expect(state.notes).toHaveLength(1);
    expect(state.notes[0]?.title).toBe('Tafsir notes');
    expect(state.notes[0]?.updatedAt).toBe(200);
  });

  it('caps title/body length and collection size', () => {
    const many = Array.from({ length: 600 }, (_, i) => ({ title: 'N' + i, createdAt: i, body: '' }));
    const state = normalizeNotesState({ notes: many });
    expect(state.notes).toHaveLength(500);
    const long = normalizeNotesState({
      notes: [{ title: 'x'.repeat(NOTE_TITLE_MAX + 10), body: 'b'.repeat(NOTE_BODY_MAX + 10), createdAt: 1 }]
    });
    expect(long.notes[0]?.title).toHaveLength(NOTE_TITLE_MAX);
    expect(long.notes[0]?.body).toHaveLength(NOTE_BODY_MAX);
  });

  it('sorts by updatedAt descending', () => {
    const state = normalizeNotesState({
      notes: [
        { id: 'old', title: 'old', createdAt: 1, updatedAt: 1 },
        { id: 'new', title: 'new', createdAt: 5, updatedAt: 9 }
      ]
    });
    expect(state.notes[0]?.id).toBe('new');
  });

  it('searchNotes requires every term', () => {
    const notes = normalizeNotesState({
      notes: [
        { id: 'a', title: 'Hijri calendar', body: 'Umm al-Qura', createdAt: 1 },
        { id: 'b', title: 'Shopping', body: 'groceries', createdAt: 2 }
      ]
    }).notes;
    expect(searchNotes(notes, 'hijri')).toHaveLength(1);
    expect(searchNotes(notes, 'hijri umm')).toHaveLength(1);
    expect(searchNotes(notes, 'groceries umm')).toHaveLength(0);
    expect(searchNotes(notes, '')).toHaveLength(2);
  });

  it('notePreview takes the first non-empty line', () => {
    expect(notePreview('\n\nsecond line here')).toBe('second line here');
    expect(notePreview('x'.repeat(120))).toHaveLength(90);
  });

  it('makeNoteId produces unique ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => makeNoteId()));
    expect(ids.size).toBe(200);
  });
});
