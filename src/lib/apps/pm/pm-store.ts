/**
 * Project management state (BirrStack signals), persisted through the
 * schema-versioned store. Pure validation lives in pm-schema.ts. PM text is
 * user input and is never injected as HTML anywhere (SPEC Section 15.1).
 * v2 (SPEC-PM): adds the barakah ledger, work sessions, references and
 * weekly plans. Loading migrates a v1 envelope additively, so existing
 * payloads keep their projects and tasks with the new fields defaulted.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { computed, signal } from 'birrstack-core';
import { loadStore, saveStore } from '../../core/storage';
import {
  HIJRI_DATE_MAX,
  LEDGER_TEXT_MAX,
  MAX_LEDGER_ENTRIES,
  MAX_REFERENCES,
  MAX_SESSIONS,
  MAX_SUBTASKS,
  MAX_TASKS,
  SNIPPET_MAX,
  TITLE_MAX,
  URL_MAX,
  makeId,
  normalizePlan,
  normalizePmState,
  sortTasks,
  type LedgerEntry,
  type Plan,
  type Project,
  type ProjectStatus,
  type PmState,
  type ParsedTasks,
  type Reference,
  type SalahWindow,
  type Subtask,
  type Task,
  type TaskPriority,
  type WorkSession
} from './pm-schema';

const PM_KEY = 'imuslim.pm';
const PM_SCHEMA_VERSION = 2;
const PM_LEGACY_VERSION = 1;

function loadInitial(): PmState {
  // A raw read comes first: loadStore quarantines version mismatches, which
  // would destroy a legacy envelope before it can be migrated.
  const raw = readRawEnvelope();
  if (raw !== null) {
    const migrated = normalizePmState(raw.data);
    if (raw.version !== PM_SCHEMA_VERSION) saveStore(PM_KEY, PM_SCHEMA_VERSION, migrated);
    return migrated;
  }
  return normalizePmState(loadStore<unknown>(PM_KEY, PM_SCHEMA_VERSION));
}

/** Parse a persisted PM envelope; accepts the current and legacy versions. */
function readRawEnvelope(): { version: number; data: unknown } | null {
  try {
    const candidate: unknown = globalThis.localStorage;
    if (typeof candidate !== 'object' || candidate === null) return null;
    const storage = candidate as Storage;
    const stored = storage.getItem(PM_KEY);
    if (stored === null) return null;
    const envelope: unknown = JSON.parse(stored);
    if (typeof envelope !== 'object' || envelope === null) return null;
    const env = envelope as Record<string, unknown>;
    const version = env['_v'];
    if (
      env['_app'] !== 'imuslim' ||
      (version !== PM_SCHEMA_VERSION && version !== PM_LEGACY_VERSION) ||
      !('data' in env)
    ) {
      return null;
    }
    return { version: version as number, data: env['data'] };
  } catch {
    return null;
  }
}

export const pm = signal<PmState>(loadInitial());

/** The session currently being tracked; in-memory only, never persisted. */
export const activeSession = signal<WorkSession | null>(null);

function persist(): void {
  saveStore(PM_KEY, PM_SCHEMA_VERSION, pm.value);
}

export function addProject(name: string): Project | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return null;
  const project: Project = { id: makeId(), name: trimmed, status: 'active', createdAt: Date.now(), tags: [] };
  pm.value = { ...pm.value, projects: [...pm.value.projects, project] };
  persist();
  return project;
}

export function setProjectStatus(id: string, status: ProjectStatus): void {
  pm.value = {
    ...pm.value,
    projects: pm.value.projects.map((p) => (p.id === id ? { ...p, status } : p))
  };
  persist();
}

export function deleteProject(id: string): void {
  pm.value = {
    ...pm.value,
    projects: pm.value.projects.filter((p) => p.id !== id),
    tasks: pm.value.tasks.filter((t) => t.projectId !== id),
    ledger: pm.value.ledger.filter((l) => l.projectId !== id),
    references: pm.value.references.filter((r) => r.projectId !== id)
  };
  persist();
}

export function addTask(title: string, projectId = ''): Task | null {
  const trimmed = title.trim();
  if (trimmed.length === 0) return null;
  const task: Task = {
    id: makeId(),
    projectId,
    title: trimmed,
    done: false,
    createdAt: Date.now(),
    priority: 'normal',
    salahWindow: 'any',
    subtasks: []
  };
  pm.value = { ...pm.value, tasks: [...pm.value.tasks, task] };
  persist();
  return task;
}

export interface AddTaskInput {
  title: string;
  projectId?: string;
  url?: string;
  priority?: TaskPriority;
  salahWindow?: SalahWindow;
  /** unix ms deadline */
  dueAt?: number;
  estimateMin?: number;
}

export function addTaskFull(partial: AddTaskInput): Task | null {
  const trimmed = partial.title.trim();
  if (trimmed.length === 0) return null;
  if (pm.value.tasks.length >= MAX_TASKS) return null;
  const task: Task = {
    id: makeId(),
    projectId: partial.projectId ?? '',
    title: trimmed,
    done: false,
    createdAt: Date.now(),
    priority: partial.priority ?? 'normal',
    salahWindow: partial.salahWindow ?? 'any',
    subtasks: []
  };
  const url = partial.url?.trim();
  if (url !== undefined && url.length > 0) task.url = url.slice(0, URL_MAX);
  if (partial.dueAt !== undefined && Number.isFinite(partial.dueAt) && partial.dueAt >= 0) {
    task.dueAt = Math.round(partial.dueAt);
  }
  if (partial.estimateMin !== undefined && Number.isFinite(partial.estimateMin) && partial.estimateMin > 0) {
    task.estimateMin = Math.round(partial.estimateMin);
  }
  pm.value = { ...pm.value, tasks: [...pm.value.tasks, task] };
  persist();
  return task;
}

export function addSubtask(taskId: string, title: string): Subtask | null {
  const trimmed = title.trim();
  if (trimmed.length === 0) return null;
  const target = pm.value.tasks.find((t) => t.id === taskId);
  if (target === undefined || target.subtasks.length >= MAX_SUBTASKS) return null;
  const subtask: Subtask = { id: makeId(), title: trimmed, done: false };
  pm.value = {
    ...pm.value,
    tasks: pm.value.tasks.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, subtask] } : t))
  };
  persist();
  return subtask;
}

export function toggleSubtask(taskId: string, subtaskId: string): void {
  pm.value = {
    ...pm.value,
    tasks: pm.value.tasks.map((t) =>
      t.id === taskId
        ? { ...t, subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s)) }
        : t
    )
  };
  persist();
}

export function setTaskPriority(id: string, priority: TaskPriority): void {
  pm.value = {
    ...pm.value,
    tasks: pm.value.tasks.map((t) => (t.id === id ? { ...t, priority } : t))
  };
  persist();
}

export function setTaskSalahWindow(id: string, salahWindow: SalahWindow): void {
  pm.value = {
    ...pm.value,
    tasks: pm.value.tasks.map((t) => (t.id === id ? { ...t, salahWindow } : t))
  };
  persist();
}

export function toggleTask(id: string): void {
  const now = Date.now();
  pm.value = {
    ...pm.value,
    tasks: pm.value.tasks.map((t) => {
      if (t.id !== id) return t;
      if (t.done) return { ...t, done: false, completedAt: undefined };
      return { ...t, done: true, completedAt: now };
    })
  };
  persist();
}

export function deleteTask(id: string): void {
  pm.value = { ...pm.value, tasks: pm.value.tasks.filter((t) => t.id !== id) };
  persist();
}

export function addLedgerEntry(projectId: string, text: string, hijriDate: string): LedgerEntry | null {
  const cleanText = text.trim().slice(0, LEDGER_TEXT_MAX);
  const cleanDate = hijriDate.trim().slice(0, HIJRI_DATE_MAX);
  if (cleanText.length === 0 || cleanDate.length === 0) return null;
  if (pm.value.ledger.length >= MAX_LEDGER_ENTRIES) return null;
  const entry: LedgerEntry = { id: makeId(), projectId, text: cleanText, hijriDate: cleanDate, createdAt: Date.now() };
  pm.value = { ...pm.value, ledger: [entry, ...pm.value.ledger] };
  persist();
  return entry;
}

export function deleteLedgerEntry(id: string): void {
  pm.value = { ...pm.value, ledger: pm.value.ledger.filter((l) => l.id !== id) };
  persist();
}

export function addReference(
  projectId: string,
  url: string,
  title: string,
  snippet?: string
): Reference | null {
  const cleanUrl = url.trim().slice(0, URL_MAX);
  if (cleanUrl.length === 0) return null;
  if (pm.value.references.length >= MAX_REFERENCES) return null;
  const cleanTitle = title.trim().slice(0, TITLE_MAX);
  const reference: Reference = {
    id: makeId(),
    projectId,
    url: cleanUrl,
    title: cleanTitle.length > 0 ? cleanTitle : cleanUrl,
    capturedAt: Date.now()
  };
  const cleanSnippet = snippet?.trim();
  if (cleanSnippet !== undefined && cleanSnippet.length > 0) {
    reference.snippet = cleanSnippet.slice(0, SNIPPET_MAX);
  }
  pm.value = { ...pm.value, references: [reference, ...pm.value.references] };
  persist();
  return reference;
}

export function startSession(taskId?: string, projectId?: string): WorkSession | null {
  if (activeSession.value !== null) return null;
  const session: WorkSession = {
    id: makeId(),
    startedAt: Date.now(),
    minutes: 0,
    pausedDuringSalahMode: false
  };
  if (taskId !== undefined && taskId.length > 0) session.taskId = taskId;
  if (projectId !== undefined && projectId.length > 0) session.projectId = projectId;
  activeSession.value = session;
  return session;
}

export function endSession(id: string, pausedDuringSalahMode: boolean): WorkSession | null {
  const open = activeSession.value;
  if (open === null || open.id !== id) return null;
  activeSession.value = null;
  const ended: WorkSession = {
    ...open,
    minutes: Math.max(0, Math.round((Date.now() - open.startedAt) / 60000)),
    pausedDuringSalahMode
  };
  if (pm.value.sessions.length >= MAX_SESSIONS) return null;
  pm.value = { ...pm.value, sessions: [ended, ...pm.value.sessions] };
  persist();
  return ended;
}

export function setPlan(plan: Plan): void {
  const normalized = normalizePlan(plan);
  if (normalized === null) return;
  pm.value = { ...pm.value, plan: normalized };
  persist();
}

export function clearPlan(): void {
  pm.value = { ...pm.value, plan: null };
  persist();
}

/** Import parsed rows into the inbox; validation reruns, count stays honest. */
export function importTasks(parsed: ParsedTasks): { kept: number } {
  const capacity = Math.max(0, MAX_TASKS - pm.value.tasks.length);
  const rows = parsed.tasks.slice(0, capacity).map((row) => {
    const raw: Record<string, unknown> = { title: row.title, projectId: '', done: false, createdAt: Date.now() };
    if (row.url !== undefined) raw['url'] = row.url;
    if (row.priority !== undefined) raw['priority'] = row.priority;
    return raw;
  });
  const validated = normalizePmState({ tasks: rows }).tasks;
  if (validated.length === 0) return { kept: 0 };
  pm.value = { ...pm.value, tasks: [...pm.value.tasks, ...validated] };
  persist();
  return { kept: validated.length };
}

function startOfLocalDay(ms: number): number {
  const day = new Date(ms);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

/** Not-done tasks due today or overdue, ordered by the board sort. */
export function todayTasks(now: number): Task[] {
  const dayEnd = startOfLocalDay(now) + 86400000;
  return sortTasks(
    pm.value.tasks.filter((t) => !t.done && t.dueAt !== undefined && t.dueAt < dayEnd),
    now
  );
}

export const inboxTasks = computed(() => pm.value.tasks.filter((t) => t.projectId === ''));

export type {
  LedgerEntry,
  Plan,
  Project,
  ProjectStatus,
  PmState,
  Reference,
  SalahWindow,
  Subtask,
  Task,
  TaskPriority,
  WorkSession
};
