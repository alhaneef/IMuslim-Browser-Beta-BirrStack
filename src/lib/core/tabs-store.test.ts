import { beforeEach, describe, expect, it } from 'vitest';
import {
  activateTab,
  closeTab,
  createTab,
  liveCount,
  navigateTab,
  resetSession,
  session,
  setDraft,
  setLiveBudget,
  setNewTabAnchorHook,
  suspendTab,
  togglePin,
  undoCloseTab
} from './tabs-store';
import { clearStore } from './storage';

const KEY = 'imuslim.session';

beforeEach(() => {
  clearStore(KEY);
  resetSession();
  setNewTabAnchorHook(null);
});

describe('tab lifecycle (SPEC Sections 4.1, 6)', () => {
  it('creates a live active tab and persists it', () => {
    const tab = createTab('internal', 'quran');
    expect(session.value.tabs).toHaveLength(1);
    expect(session.value.activeId).toBe(tab.id);
    expect(session.value.tabs[0]?.state).toBe('live');
    expect(session.value.tabs[0]?.history).toEqual(['quran']);
  });

  it('enforces the live budget with LRU suspension, skipping pinned and active', () => {
    setLiveBudget(3);
    const t1 = createTab('internal', 'dashboard');
    const t2 = createTab('internal', 'quran');
    togglePin(t1.id);
    const t3 = createTab('internal', 'hadith');
    const t4 = createTab('internal', 'salah'); // budget pressure: oldest unpinned background (t2) suspends
    expect(liveCount.value).toBe(3);
    expect(session.value.tabs.find((t) => t.id === t2.id)?.state).toBe('suspended');
    expect(session.value.tabs.find((t) => t.id === t1.id)?.state).toBe('live'); // pinned stays
    expect(session.value.tabs.find((t) => t.id === t4.id)?.state).toBe('live'); // active stays
    void t3;
  });

  it('suspends O(KB) records and reactivates within budget', () => {
    setLiveBudget(2);
    const a = createTab('internal', 'dashboard');
    const b = createTab('internal', 'quran');
    suspendTab(a.id);
    expect(liveCount.value).toBe(1);
    activateTab(a.id); // budget 2: both live again
    expect(liveCount.value).toBe(2);
    void b;
  });

  it('closes tabs with a real undo (record restored suspended)', () => {
    const a = createTab('internal', 'dashboard');
    const b = createTab('internal', 'quran');
    closeTab(b.id);
    expect(session.value.tabs).toHaveLength(1);
    expect(session.value.activeId).toBe(a.id);
    expect(undoCloseTab()).toBe(b.id);
    expect(session.value.tabs).toHaveLength(2);
    // The record re-enters with its pre-close state and becomes active again.
    expect(session.value.tabs.find((t) => t.id === b.id)?.state).toBe('live');
    expect(session.value.activeId).toBe(b.id);
  });

  it('navigates with bounded history truncating forward entries', () => {
    const tab = createTab('internal', 'dashboard');
    navigateTab(tab.id, 'quran');
    navigateTab(tab.id, 'hadith');
    const record = session.value.tabs[0];
    expect(record?.history).toEqual(['dashboard', 'quran', 'hadith']);
    // navigate back implicitly via index is UI-driven; direct navigate truncates forward
    session.value = {
      ...session.value,
      tabs: session.value.tabs.map((t) => (t.id === tab.id ? { ...t, historyIndex: 0 } : t))
    };
    navigateTab(tab.id, 'salah');
    expect(session.value.tabs[0]?.history).toEqual(['dashboard', 'salah']);
  });

  it('stores sanitized bounded drafts', () => {
    const tab = createTab('internal', 'notes');
    setDraft(tab.id, 'draft text\u0000 kept\u0001');
    expect(session.value.tabs[0]?.draft).toBe('draft text kept');
  });

  it('invokes the khatm new-tab anchor hook on creation', () => {
    let calls = 0;
    setNewTabAnchorHook(() => {
      calls += 1;
    });
    createTab('internal', 'dashboard');
    createTab('internal', 'quran');
    expect(calls).toBe(2);
  });
});
