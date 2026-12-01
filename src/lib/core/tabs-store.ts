/**
 * Tab session state (BirrStack signals) — the browser machinery (SPEC
 * Sections 4.1, 6). Live-webview budget enforcement, LRU suspension, bounded
 * history, undoable close, draft snapshots, and the Khatm new-tab anchor
 * (SPEC Section 10.1). The remote-tab paint surface is the native core's
 * engine webview (ADR-002, M13); this store owns the full record lifecycle.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { computed, signal } from 'birrstack-core';
import { loadStore, saveStore } from './storage';
import {
  CLOSED_STACK_MAX,
  MAX_HISTORY,
  SESSION_DEFAULTS,
  makeTabId,
  normalizeSession,
  tabTitle,
  type SessionState,
  type TabKind,
  type TabRecord
} from './tabs-schema';

const SESSION_KEY = 'imuslim.session';
const SESSION_SCHEMA_VERSION = 1;

function loadInitial(): SessionState {
  return normalizeSession(loadStore<unknown>(SESSION_KEY, SESSION_SCHEMA_VERSION));
}

export const session = signal<SessionState>(loadInitial());

function persist(): void {
  saveStore(SESSION_KEY, SESSION_SCHEMA_VERSION, session.value);
}

/** Optional hook the shell installs (khatm anchor draw on new tabs). */
type NewTabAnchorHook = () => void;
let newTabAnchorHook: NewTabAnchorHook | null = null;

export function setNewTabAnchorHook(hook: NewTabAnchorHook | null): void {
  newTabAnchorHook = hook;
}

/** Oldest unpinned background live tab, for LRU suspension. */
function lruSuspendCandidate(tabs: TabRecord[], activeId: string | null): string | null {
  let oldest: TabRecord | null = null;
  for (const t of tabs) {
    if (t.state !== 'live' || t.pinned || t.id === activeId) continue;
    if (oldest === null || t.createdAt < oldest.createdAt) oldest = t;
  }
  return oldest ? oldest.id : null;
}

function ensureLiveBudget(state: SessionState, activeId: string | null): SessionState {
  let next = state;
  let live = next.tabs.filter((t) => t.state === 'live').length;
  while (live > next.liveBudget) {
    const candidate = lruSuspendCandidate(next.tabs, activeId);
    if (candidate === null) break;
    next = {
      ...next,
      tabs: next.tabs.map((t) => (t.id === candidate ? { ...t, state: 'suspended' as const } : t))
    };
    live -= 1;
  }
  return next;
}

export function createTab(kind: TabKind, target: string): TabRecord {
  const record: TabRecord = {
    id: makeTabId(),
    kind,
    target,
    title: tabTitle({ kind, target }),
    state: 'live',
    pinned: false,
    createdAt: Date.now(),
    history: [target],
    historyIndex: 0
  };
  let next: SessionState = {
    ...session.value,
    tabs: [...session.value.tabs, record],
    activeId: record.id
  };
  next = ensureLiveBudget(next, record.id);
  session.value = next;
  persist();
  if (newTabAnchorHook !== null) newTabAnchorHook();
  return record;
}

export function activateTab(id: string): void {
  const tab = session.value.tabs.find((t) => t.id === id);
  if (!tab) return;
  let next: SessionState = {
    ...session.value,
    tabs: session.value.tabs.map((t) => (t.id === id ? { ...t, state: 'live' as const } : t)),
    activeId: id
  };
  next = ensureLiveBudget(next, id);
  session.value = next;
  persist();
}

export function suspendTab(id: string): void {
  session.value = {
    ...session.value,
    tabs: session.value.tabs.map((t) => (t.id === id ? { ...t, state: 'suspended' as const } : t))
  };
  persist();
}

export function closeTab(id: string): void {
  const record = session.value.tabs.find((t) => t.id === id);
  if (!record) return;
  const remaining = session.value.tabs.filter((t) => t.id !== id);
  const wasActive = session.value.activeId === id;
  const closedStack = [...session.value.closedStack, record].slice(-CLOSED_STACK_MAX);
  const activeId = wasActive ? (remaining[remaining.length - 1]?.id ?? null) : session.value.activeId;
  session.value = { ...session.value, tabs: remaining, activeId, closedStack };
  persist();
}

/** Reopen the most recently closed tab: the record is restored suspended and activated. */
export function undoCloseTab(): string | null {
  const stack = session.value.closedStack;
  const record = stack[stack.length - 1];
  if (record === undefined) return null;
  const alreadyExists = session.value.tabs.some((t) => t.id === record.id);
  const tabs = alreadyExists ? session.value.tabs : [...session.value.tabs, record];
  session.value = { ...session.value, tabs, activeId: record.id, closedStack: stack.slice(0, -1) };
  persist();
  return record.id;
}

export function togglePin(id: string): void {
  session.value = {
    ...session.value,
    tabs: session.value.tabs.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t))
  };
  persist();
}

export function navigateTab(id: string, target: string): void {
  const tab = session.value.tabs.find((t) => t.id === id);
  if (!tab) return;
  const truncated = tab.history.slice(0, tab.historyIndex + 1);
  const history = [...truncated, target].slice(-MAX_HISTORY);
  session.value = {
    ...session.value,
    tabs: session.value.tabs.map((t) =>
      t.id === id
        ? {
            ...t,
            history,
            historyIndex: history.length - 1,
            target,
            title: tabTitle({ kind: t.kind, target }),
            draft: undefined
          }
        : t
    )
  };
  persist();
}

export function setDraft(id: string, draft: string): void {
  session.value = {
    ...session.value,
    tabs: session.value.tabs.map((t) => {
      if (t.id !== id) return t;
      const cleaned = draft.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 64 * 1024);
      return { ...t, draft: cleaned.length > 0 ? cleaned : undefined };
    })
  };
  persist();
}

export function setLiveBudget(budget: number): void {
  const clamped = Math.min(20, Math.max(2, Math.round(budget)));
  session.value = ensureLiveBudget({ ...session.value, liveBudget: clamped }, session.value.activeId);
  persist();
}

export const tabs = computed(() => session.value.tabs);
export const activeTab = computed(() => session.value.tabs.find((t) => t.id === session.value.activeId) ?? null);
export const liveCount = computed(() => session.value.tabs.filter((t) => t.state === 'live').length);

/** Test seam. */
export function resetSession(state: SessionState = SESSION_DEFAULTS): void {
  session.value = normalizeSession(state);
  persist();
}
