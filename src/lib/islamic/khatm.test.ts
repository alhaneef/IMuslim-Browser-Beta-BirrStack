import { describe, expect, it } from 'vitest';
import {
  assignForAnchor,
  closeDay,
  computeProgress,
  createEngineState,
  markPagesRead,
  nextUnreadPage,
  paceForEndDate,
  recordAssignment,
  TOTAL_MUSHAF_PAGES,
  unreadRanges,
  type KhatmPlan
} from './khatm';

const plan: KhatmPlan = {
  pagesPerDay: 4,
  endDate: null,
  anchors: [
    { kind: 'morning', pages: 2 },
    { kind: 'evening', pages: 2 },
    { kind: 'newTab', pages: 1 }
  ],
  azm: true,
  debtFirst: false
};

describe('khatm assignments', () => {
  it('assigns contiguous ranges that never repeat or overlap', () => {
    let state = createEngineState(plan);
    const a1 = assignForAnchor(state, { kind: 'morning', pages: 2 });
    expect(a1).toEqual({ fromPage: 1, toPage: 2 });
    state = recordAssignment(state, a1!);
    const a2 = assignForAnchor(state, { kind: 'evening', pages: 2 });
    expect(a2).toEqual({ fromPage: 3, toPage: 4 });
    state = recordAssignment(state, a2!);
    const a3 = assignForAnchor(state, { kind: 'newTab', pages: 1 });
    expect(a3).toEqual({ fromPage: 5, toPage: 5 });
  });

  it('skips already-read pages when drawing', () => {
    const state = createEngineState(plan, [1, 2, 3, 10]);
    const a = assignForAnchor(state, { kind: 'morning', pages: 2 });
    expect(a).toEqual({ fromPage: 4, toPage: 5 });
  });

  it('clamps the final assignment to page 604 and returns null when complete', () => {
    const lastPages = Array.from({ length: TOTAL_MUSHAF_PAGES - 1 }, (_, i) => i + 1);
    let state = createEngineState(plan, lastPages);
    const a = assignForAnchor(state, { kind: 'morning', pages: 5 });
    expect(a).toEqual({ fromPage: TOTAL_MUSHAF_PAGES, toPage: TOTAL_MUSHAF_PAGES });
    state = recordAssignment(state, a!);
    const finalState = markPagesRead(state, TOTAL_MUSHAF_PAGES, TOTAL_MUSHAF_PAGES);
    expect(assignForAnchor(finalState, { kind: 'morning', pages: 2 })).toBeNull();
  });

  it('nextUnreadPage finds the first unread page', () => {
    const state = createEngineState(plan, [1, 2]);
    expect(nextUnreadPage(state, 1)).toBe(3);
  });
});

describe('marking pages read', () => {
  it('marks ranges and computes progress', () => {
    let state = createEngineState(plan);
    state = markPagesRead(state, 1, 10);
    const progress = computeProgress(state);
    expect(progress.pagesRead).toBe(10);
    expect(progress.percent).toBeCloseTo(1.66, 1);
    expect(progress.pagesRemaining).toBe(TOTAL_MUSHAF_PAGES - 10);
  });

  it('tolerates reversed and out-of-bounds ranges', () => {
    const state = markPagesRead(createEngineState(plan), 8, 5);
    expect(computeProgress(state).pagesRead).toBe(4);
    const clamped = markPagesRead(createEngineState(plan), -5, 0);
    expect(clamped.readPages).toHaveLength(0);
  });
});

describe('azm debt and streak', () => {
  it('creates debt for unmet planned pages and resets the streak', () => {
    let state = createEngineState(plan);
    state = closeDay(state, { dayKey: '1448-06-20', plannedPages: 4, readPages: 2 });
    expect(state.debt).toBe(2);
    expect(state.streak).toBe(0);
  });

  it('extends the streak on a debt-free day', () => {
    let state = createEngineState(plan);
    state = { ...state, streak: 5 };
    state = closeDay(state, { dayKey: '1448-06-21', plannedPages: 4, readPages: 4 });
    expect(state.debt).toBe(0);
    expect(state.streak).toBe(6);
  });

  it('marking pages read clears debt first', () => {
    let state = createEngineState(plan);
    state = { ...state, debt: 3 };
    state = markPagesRead(state, 100, 102);
    expect(state.debt).toBe(0);
  });

  it('debt-first mode pauses non-core anchors but keeps morning/evening', () => {
    const planDebtFirst: KhatmPlan = { ...plan, debtFirst: true };
    let state = createEngineState(planDebtFirst);
    state = { ...state, debt: 5, cursor: 10 };
    expect(assignForAnchor(state, { kind: 'newTab', pages: 1 })).toBeNull();
    const morning = assignForAnchor(state, { kind: 'morning', pages: 2 });
    expect(morning).toEqual({ fromPage: 11, toPage: 12 });
  });
});

describe('pace and ranges', () => {
  it('computes pace for an end date', () => {
    const pace = paceForEndDate('2026-12-01', '2027-12-01', 0);
    expect(pace).toBe(2); // 604 pages over ~365 days
  });

  it('lists unread ranges', () => {
    const ranges = unreadRanges([1, 2, 3, 10], 5);
    expect(ranges[0]).toEqual({ fromPage: 4, toPage: 9 });
    expect(ranges[1]).toEqual({ fromPage: 11, toPage: TOTAL_MUSHAF_PAGES });
  });
});
