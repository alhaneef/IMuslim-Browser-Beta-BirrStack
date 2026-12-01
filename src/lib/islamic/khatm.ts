/**
 * Khatm (whole-Qur'an completion) plan engine - pure arithmetic over the
 * Madani 604-page mushaf (SPEC Section 10). No UI imports, no persistence;
 * the caller feeds state in and receives the next state out.
 *
 * Assignment model: a monotonically advancing cursor over pages 1..604 skips
 * already-read pages; every anchor (morning, evening, new tab, new window)
 * draws the next contiguous unread range of its configured size. With Azm
 * active, a day that ends with unmet planned pages creates debt that is
 * re-drawn first (debt-first mode pauses fresh assignments until it clears).
 */

export const TOTAL_MUSHAF_PAGES = 604;

export type AnchorKind = 'morning' | 'evening' | 'newTab' | 'newWindow' | 'appLaunch';

export interface KhatmAnchor {
  kind: AnchorKind;
  pages: number;
}

export interface KhatmPlan {
  pagesPerDay: number;
  endDate: string | null; // ISO date, when the pace should be derived from it
  anchors: KhatmAnchor[];
  azm: boolean;
  debtFirst: boolean;
}

export interface KhatmProgress {
  pagesRead: number;
  percent: number;
  pagesRemaining: number;
}

export interface KhatmAssignment {
  fromPage: number;
  toPage: number;
}

export interface KhatmDayLedger {
  /** Hijri day key, e.g. "1448-06-21" */
  dayKey: string;
  plannedPages: number;
  readPages: number;
}

export interface KhatmEngineState {
  plan: KhatmPlan;
  /** sorted ascending list of read page numbers (compact ranges stored by the caller) */
  readPages: number[];
  /** cursor: highest page handed out by an assignment so far */
  cursor: number;
  /** active debt in pages (Azm mode) */
  debt: number;
  /** today's ledger being accumulated */
  today: KhatmDayLedger | null;
  /** consecutive Hijri days (including today when debt-free) with zero debt */
  streak: number;
}

export function createEngineState(plan: KhatmPlan, readPages: number[] = []): KhatmEngineState {
  return {
    plan,
    readPages: [...new Set(readPages)].sort((a, b) => a - b).filter((p) => p >= 1 && p <= TOTAL_MUSHAF_PAGES),
    cursor: 0,
    debt: 0,
    today: null,
    streak: 0
  };
}

function isRead(readPages: number[], page: number): boolean {
  // readPages is sorted; binary search
  let lo = 0;
  let hi = readPages.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const value = readPages[mid] ?? 0;
    if (value === page) return true;
    if (value < page) lo = mid + 1;
    else hi = mid - 1;
  }
  return false;
}

export function nextUnreadPage(state: KhatmEngineState, from: number): number | null {
  for (let p = Math.max(1, from); p <= TOTAL_MUSHAF_PAGES; p++) {
    if (!isRead(state.readPages, p)) return p;
  }
  return null;
}

/**
 * Draw the next assignment for an anchor. Returns null when the mushaf is
 * complete or (debt-first Azm) when debt must be cleared first: non-core
 * anchors pause entirely while debt exists; morning/evening continue so the
 * daily habit survives.
 */
export function assignForAnchor(state: KhatmEngineState, anchor: KhatmAnchor): KhatmAssignment | null {
  const size = Math.max(1, Math.min(anchor.pages, TOTAL_MUSHAF_PAGES));
  if (state.plan.debtFirst && state.debt > 0 && anchor.kind !== 'morning' && anchor.kind !== 'evening') {
    return null;
  }
  const start = nextUnreadPage(state, state.cursor + 1);
  if (start === null) return null;
  const end = Math.min(start + size - 1, TOTAL_MUSHAF_PAGES);
  return { fromPage: start, toPage: end };
}

export function recordAssignment(state: KhatmEngineState, assignment: KhatmAssignment): KhatmEngineState {
  return { ...state, cursor: Math.max(state.cursor, assignment.toPage) };
}

export function markPagesRead(state: KhatmEngineState, fromPage: number, toPage: number): KhatmEngineState {
  const lo = Math.max(1, Math.min(fromPage, toPage));
  const hi = Math.min(TOTAL_MUSHAF_PAGES, Math.max(fromPage, toPage));
  const set = new Set(state.readPages);
  for (let p = lo; p <= hi; p++) set.add(p);
  const readPages = [...set].sort((a, b) => a - b);
  let next = { ...state, readPages };

  // clear matching debt (Azm): reading reduces debt first, in page terms.
  if (next.debt > 0) {
    const newlyRead = hi - lo + 1;
    const cleared = Math.min(next.debt, newlyRead);
    next = { ...next, debt: next.debt - cleared };
  }
  if (next.today) {
    next.today = { ...next.today, readPages: next.today.readPages + (hi - lo + 1) };
  }
  return next;
}

/** Planned pages for a Hijri day: base pace plus anchor allocations. */
export function plannedPagesForDay(plan: KhatmPlan): number {
  return plan.pagesPerDay;
}

/** Close the day under Azm rules: unmet planned pages become debt. */
export function closeDay(state: KhatmEngineState, ledger: KhatmDayLedger): KhatmEngineState {
  if (!state.plan.azm) {
    return { ...state, today: null, streak: ledger.readPages >= plannedPagesForDay(state.plan) ? state.streak + 1 : 0 };
  }
  const unmet = Math.max(0, ledger.plannedPages - ledger.readPages);
  const debt = state.debt + unmet;
  const streak = debt === 0 ? state.streak + 1 : 0;
  return { ...state, debt, today: null, streak };
}

export function computeProgress(state: KhatmEngineState): KhatmProgress {
  const pagesRead = state.readPages.length;
  return {
    pagesRead,
    percent: Math.round((pagesRead / TOTAL_MUSHAF_PAGES) * 10000) / 100,
    pagesRemaining: TOTAL_MUSHAF_PAGES - pagesRead
  };
}

/** Pages per day needed to finish by an end date (inclusive start, exclusive end). */
export function paceForEndDate(startDateISO: string, endDateISO: string, pagesAlreadyRead: number): number {
  const start = new Date(startDateISO);
  const end = new Date(endDateISO);
  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
  const remaining = Math.max(0, TOTAL_MUSHAF_PAGES - pagesAlreadyRead);
  return Math.max(1, Math.ceil(remaining / days));
}

/** Split 1..TOTAL into contiguous unread ranges (for dashboard display). */
export function unreadRanges(readPages: number[], limit: number): KhatmAssignment[] {
  const read = new Set(readPages);
  const ranges: KhatmAssignment[] = [];
  let start: number | null = null;
  for (let p = 1; p <= TOTAL_MUSHAF_PAGES; p++) {
    const unread = !read.has(p);
    if (unread && start === null) start = p;
    if ((!unread || p === TOTAL_MUSHAF_PAGES) && start !== null) {
      const end = unread ? p : p - 1;
      ranges.push({ fromPage: start, toPage: end });
      start = null;
      if (ranges.length >= limit) break;
    }
  }
  return ranges;
}
