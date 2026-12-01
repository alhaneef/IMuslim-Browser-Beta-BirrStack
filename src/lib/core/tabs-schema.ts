/**
 * Tab session schema - pure validation (SPEC Sections 4.1, 5.2, 6).
 * A suspended tab costs an O(KB) record, never a live engine surface.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { isRouteId } from './router';

export type TabKind = 'internal' | 'remote';
export type TabState = 'live' | 'suspended';

export interface TabRecord {
  id: string;
  kind: TabKind;
  /** internal route for internal tabs; https URL for remote tabs */
  target: string;
  title: string;
  state: TabState;
  pinned: boolean;
  createdAt: number;
  /** bounded navigation history (targets), index = current position */
  history: string[];
  historyIndex: number;
  /** sanitized form-draft snapshot, bounded (SPEC Section 6.2); never in private tabs */
  draft?: string;
}

export interface SessionState {
  tabs: TabRecord[];
  activeId: string | null;
  liveBudget: number;
  /** undoable close stack (ids of closed records, most recent last) */
  /** full records of recently closed tabs (real undo, SPEC Section 6) */
  closedStack: TabRecord[];
}

export const SESSION_DEFAULTS: SessionState = { tabs: [], activeId: null, liveBudget: 8, closedStack: [] };

export const MAX_TABS = 200;
export const MAX_HISTORY = 50;
export const DRAFT_MAX = 64 * 1024;
export const CLOSED_STACK_MAX = 25;
export const LIVE_BUDGET_BOUNDS = { min: 2, max: 20 } as const;

export function makeTabId(): string {
  return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function sanitizeTarget(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 2048) return null;
  if (isRouteId(trimmed)) return trimmed;
  // remote URLs: https only (SPEC 15.2; http is upgraded at the command layer)
  if (/^https:\/\/[^\s]+$/i.test(trimmed)) return trimmed;
  if (/^http:\/\/[^\s]+$/i.test(trimmed)) return 'https://' + trimmed.slice(7);
  return null;
}

export function sanitizeDraft(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, DRAFT_MAX).trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

export function tabTitle(record: { kind: TabKind; target: string }): string {
  if (record.kind === 'internal') {
    return isRouteId(record.target) ? record.target : 'dashboard';
  }
  try {
    const url = new URL(record.target);
    return url.host + (url.pathname === '/' ? '' : url.pathname);
  } catch {
    return record.target.slice(0, 64);
  }
}

export function normalizeSession(input: unknown): SessionState {
  const base: SessionState = { tabs: [], activeId: null, liveBudget: SESSION_DEFAULTS.liveBudget, closedStack: [] };
  if (typeof input !== 'object' || input === null) return base;
  const raw = input as Record<string, unknown>;

  const budget = typeof raw.liveBudget === 'number' && Number.isFinite(raw.liveBudget)
    ? Math.round(raw.liveBudget)
    : SESSION_DEFAULTS.liveBudget;
  base.liveBudget = Math.min(LIVE_BUDGET_BOUNDS.max, Math.max(LIVE_BUDGET_BOUNDS.min, budget));

  if (Array.isArray(raw.tabs)) {
    for (const item of raw.tabs.slice(0, MAX_TABS)) {
      if (typeof item !== 'object' || item === null) continue;
      const t = item as Record<string, unknown>;
      const target = sanitizeTarget(t.target);
      const createdAt = typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? Math.round(t.createdAt) : null;
      if (target === null || createdAt === null) continue;
      const kind: TabKind = t.kind === 'remote' && /^https:\/\//i.test(target) ? 'remote' : 'internal';
      const history = Array.isArray(t.history)
        ? (t.history.map(sanitizeTarget).filter((s): s is string => s !== null)).slice(-MAX_HISTORY)
        : [target];
      const historyIndex = typeof t.historyIndex === 'number' && history.length > 0
        ? Math.min(Math.max(0, Math.round(t.historyIndex)), history.length - 1)
        : Math.max(0, history.length - 1);
      base.tabs.push({
        id: String(t.id ?? makeTabId()),
        kind,
        target: history[historyIndex] ?? target,
        title: tabTitle({ kind, target: history[historyIndex] ?? target }),
        state: 'suspended', // restored sessions start suspended; activation revives
        pinned: t.pinned === true,
        createdAt,
        history,
        historyIndex,
        draft: sanitizeDraft(t.draft)
      });
    }
  }

  if (typeof raw.activeId === 'string' && base.tabs.some((t) => t.id === raw.activeId)) {
    base.activeId = raw.activeId;
  } else if (base.tabs.length > 0) {
    base.activeId = base.tabs[0]?.id ?? null;
  }

  if (Array.isArray(raw.closedStack)) {
    const stack: TabRecord[] = [];
    for (const item of raw.closedStack.slice(-CLOSED_STACK_MAX)) {
      if (typeof item !== 'object' || item === null) continue;
      const t = item as Record<string, unknown>;
      const target = sanitizeTarget(t.target);
      const createdAt = typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? Math.round(t.createdAt) : null;
      if (target === null || createdAt === null) continue;
      const kind: TabKind = t.kind === 'remote' && /^https:\/\//i.test(target) ? 'remote' : 'internal';
      stack.push({
        id: String(t.id ?? makeTabId()),
        kind,
        target,
        title: tabTitle({ kind, target }),
        state: 'suspended',
        pinned: false,
        createdAt,
        history: [target],
        historyIndex: 0,
        draft: sanitizeDraft(t.draft)
      });
    }
    base.closedStack = stack.slice(-CLOSED_STACK_MAX);
  }

  return base;
}
