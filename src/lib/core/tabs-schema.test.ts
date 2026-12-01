import { describe, expect, it } from 'vitest';
import {
  CLOSED_STACK_MAX,
  DRAFT_MAX,
  MAX_HISTORY,
  SESSION_DEFAULTS,
  normalizeSession,
  sanitizeDraft,
  sanitizeTarget,
  tabTitle
} from './tabs-schema';

describe('tab session schema', () => {
  it('falls back to defaults for garbage input', () => {
    expect(normalizeSession('x')).toEqual(SESSION_DEFAULTS);
    expect(normalizeSession(null)).toEqual(SESSION_DEFAULTS);
  });

  it('accepts internal routes and https URLs only', () => {
    expect(sanitizeTarget('quran')).toBe('quran');
    expect(sanitizeTarget('https://example.com/page')).toBe('https://example.com/page');
    expect(sanitizeTarget('http://example.com')).toBe('https://example.com');
    expect(sanitizeTarget('javascript:alert(1)')).toBeNull();
    expect(sanitizeTarget('file:///etc/passwd')).toBeNull();
    expect(sanitizeTarget('')).toBeNull();
  });

  it('marks restored tabs suspended and pins the first as active', () => {
    const session = normalizeSession({
      tabs: [
        { id: 'a', kind: 'internal', target: 'dashboard', createdAt: 1 },
        { id: 'b', kind: 'remote', target: 'https://example.org', createdAt: 2 }
      ],
      activeId: 'b'
    });
    expect(session.tabs).toHaveLength(2);
    expect(session.tabs.every((t) => t.state === 'suspended')).toBe(true);
    expect(session.activeId).toBe('b');
    expect(session.tabs[1]?.kind).toBe('remote');
  });

  it('drops unknown active ids and clamps the live budget', () => {
    const session = normalizeSession({ tabs: [{ id: 'a', target: 'salah', createdAt: 1 }], activeId: 'ghost', liveBudget: 99 });
    expect(session.activeId).toBe('a');
    expect(session.liveBudget).toBe(20);
  });

  it('bounds history and sanitizes drafts', () => {
    const history = Array.from({ length: 80 }, (_, i) => 'quran');
    const session = normalizeSession({ tabs: [{ id: 'a', target: 'quran', createdAt: 1, history, historyIndex: 79 }] });
    expect(session.tabs[0]?.history.length).toBeLessThanOrEqual(MAX_HISTORY);
    const draft = sanitizeDraft('x'.repeat(DRAFT_MAX + 10) + '\u0000\u0001');
    expect(draft).toHaveLength(DRAFT_MAX);
    expect(sanitizeDraft('   ')).toBeUndefined();
  });

  it('titles internal tabs by route and remote by host', () => {
    expect(tabTitle({ kind: 'internal', target: 'quran' })).toBe('quran');
    expect(tabTitle({ kind: 'remote', target: 'https://example.com/a/b' })).toBe('example.com/a/b');
  });

  it('keeps the undo stack of closed records bounded', () => {
    const records = Array.from({ length: 60 }, (_, i) => ({ id: 'x' + i, kind: 'internal', target: 'dashboard', createdAt: i }));
    const session = normalizeSession({ closedStack: records });
    expect(session.closedStack).toHaveLength(CLOSED_STACK_MAX);
    expect(session.closedStack.every((r) => typeof r.id === 'string')).toBe(true);
  });
});
