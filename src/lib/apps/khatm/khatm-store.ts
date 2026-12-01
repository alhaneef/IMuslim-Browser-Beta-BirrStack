/**
 * Khatm plan state (BirrStack signals) driving the pure khatm engine
 * (SPEC Section 10). The engine stays pure; this store owns the persisted
 * state envelope and forwards every mutation through the engine functions.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { computed, signal } from 'birrstack-core';
import { loadStore, saveStore } from '../../core/storage';
import {
  assignForAnchor,
  closeDay,
  computeProgress,
  createEngineState,
  markPagesRead,
  recordAssignment,
  type AnchorKind,
  type KhatmAnchor,
  type KhatmAssignment,
  type KhatmDayLedger,
  type KhatmEngineState,
  type KhatmPlan,
  type KhatmProgress
} from '../../islamic/khatm';

const KHATM_KEY = 'imuslim.khatm';
const KHATM_SCHEMA_VERSION = 1;

export interface KhatmEnvelope {
  plan: KhatmPlan;
  readPages: number[];
  cursor: number;
  debt: number;
  streak: number;
  /** dayKey -> ledger for the recent history (bounded to 60 days) */
  ledgers: Record<string, { plannedPages: number; readPages: number }>;
}

export const KHATM_DEFAULTS: KhatmEnvelope = {
  plan: { pagesPerDay: 20, endDate: null, anchors: [{ kind: 'morning', pages: 10 }, { kind: 'evening', pages: 10 }], azm: false, debtFirst: false },
  readPages: [],
  cursor: 0,
  debt: 0,
  streak: 0,
  ledgers: {}
};

function normalizeEnvelope(input: unknown): KhatmEnvelope {
  if (typeof input !== 'object' || input === null) return { ...KHATM_DEFAULTS };
  const raw = input as Partial<KhatmEnvelope>;
  const plan = typeof raw.plan === 'object' && raw.plan !== null ? raw.plan : KHATM_DEFAULTS.plan;
  const readPages = Array.isArray(raw.readPages)
    ? raw.readPages.filter((p): p is number => typeof p === 'number' && p >= 1 && p <= 604)
    : [];
  return {
    plan: {
      pagesPerDay: typeof plan.pagesPerDay === 'number' && plan.pagesPerDay >= 1 && plan.pagesPerDay <= 604 ? plan.pagesPerDay : KHATM_DEFAULTS.plan.pagesPerDay,
      endDate: typeof plan.endDate === 'string' ? plan.endDate : null,
      anchors: Array.isArray(plan.anchors)
        ? plan.anchors.filter((a): a is KhatmAnchor => typeof a === 'object' && a !== null && typeof a.kind === 'string' && typeof a.pages === 'number' && a.pages >= 1)
        : KHATM_DEFAULTS.plan.anchors,
      azm: plan.azm === true,
      debtFirst: plan.debtFirst === true
    },
    readPages: [...new Set(readPages)].sort((a, b) => a - b),
    cursor: typeof raw.cursor === 'number' && raw.cursor >= 0 ? raw.cursor : 0,
    debt: typeof raw.debt === 'number' && raw.debt >= 0 ? raw.debt : 0,
    streak: typeof raw.streak === 'number' && raw.streak >= 0 ? raw.streak : 0,
    ledgers: typeof raw.ledgers === 'object' && raw.ledgers !== null ? raw.ledgers : {}
  };
}

function loadInitial(): KhatmEnvelope {
  return normalizeEnvelope(loadStore<unknown>(KHATM_KEY, KHATM_SCHEMA_VERSION));
}

export const khatm = signal<KhatmEnvelope>(loadInitial());

function toEngineState(envelope: KhatmEnvelope): KhatmEngineState {
  return createEngineState(envelope.plan, envelope.readPages);
}

function persist(): void {
  saveStore(KHATM_KEY, KHATM_SCHEMA_VERSION, khatm.value);
}

export const progress = computed<KhatmProgress>(() => computeProgress(toEngineState(khatm.value)));

/** Draw the next unread range for an anchor (SPEC 10.1: continuous queue). */
export function assignmentForAnchor(kind: AnchorKind, pages: number): KhatmAssignment | null {
  return assignForAnchor(toEngineState(khatm.value), { kind, pages });
}

/** Commit a drawn assignment (advances the cursor; not yet "read"). */
export function commitAssignment(assignment: KhatmAssignment): void {
  const next = recordAssignment(toEngineState(khatm.value), assignment);
  khatm.value = { ...khatm.value, cursor: next.cursor, readPages: khatm.value.readPages };
  persist();
}

/** Mark a page range as read today (SPEC 10.3: explicit confirmation). */
export function markRead(fromPage: number, toPage: number, dayKey: string): void {
  const engineNext = markPagesRead(toEngineState(khatm.value), fromPage, toPage);
  const ledger = khatm.value.ledgers[dayKey] ?? { plannedPages: khatm.value.plan.pagesPerDay, readPages: 0 };
  const added = Math.max(0, toPage - fromPage + 1);
  const ledgers = {
    ...khatm.value.ledgers,
    [dayKey]: { plannedPages: ledger.plannedPages, readPages: ledger.readPages + added }
  };
  const debt = Math.max(0, engineNext.debt);
  const streak = debt === 0 ? khatm.value.streak + 1 : 0;
  khatm.value = { ...khatm.value, readPages: engineNext.readPages, cursor: engineNext.cursor, debt, streak, ledgers };
  persist();
}

/** Close the Hijri day: Azm debt accounting per SPEC 10.2. */
export function closeKhatmDay(dayKey: string): void {
  const envelope = khatm.value;
  const ledger: KhatmDayLedger = envelope.ledgers[dayKey]
    ? { dayKey, plannedPages: envelope.ledgers[dayKey].plannedPages, readPages: envelope.ledgers[dayKey].readPages }
    : { dayKey, plannedPages: envelope.plan.pagesPerDay, readPages: 0 };
  const engineNext = closeDay(toEngineState(envelope), ledger);
  const ledgers = { ...envelope.ledgers };
  delete ledgers[dayKey];
  khatm.value = { ...envelope, debt: engineNext.debt, streak: engineNext.streak, ledgers };
  persist();
}

export function setPlan(plan: KhatmPlan): void {
  khatm.value = { ...khatm.value, plan: { ...plan, anchors: plan.anchors.map((a) => ({ ...a })) } };
  persist();
}

export function setAzm(azm: boolean): void {
  khatm.value = { ...khatm.value, plan: { ...khatm.value.plan, azm } };
  persist();
}

export type { AnchorKind, KhatmAnchor, KhatmAssignment, KhatmPlan, KhatmProgress };
