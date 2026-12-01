/**
 * Project management schema - pure validation (SPEC Section 12).
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */

export type ProjectStatus = 'active' | 'paused' | 'done';

export interface Project {
  id: string;
  name: string;
  status: ProjectStatus;
  /** unix ms */
  createdAt: number;
  /** optional unix ms deadline */
  due?: number;
}

export interface Task {
  id: string;
  /** owning project; empty string = inbox task */
  projectId: string;
  title: string;
  done: boolean;
  /** unix ms */
  createdAt: number;
}

export interface PmState {
  projects: Project[];
  tasks: Task[];
}

export const PM_STATE_DEFAULTS: PmState = { projects: [], tasks: [] };

export const MAX_PROJECTS = 100;
export const MAX_TASKS = 2000;
export const NAME_MAX = 120;
export const TITLE_MAX = 200;

const STATUSES: ProjectStatus[] = ['active', 'paused', 'done'];

export function makeId(): string {
  return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function sanitizeText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/[\u0000-\u001f]/g, ' ').trim();
  if (trimmed.length === 0) return null;
  return trimmed.slice(0, max);
}

function sanitizeTimestamp(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

export function normalizePmState(input: unknown): PmState {
  const base: PmState = { projects: [], tasks: [] };
  if (typeof input !== 'object' || input === null) return base;
  const raw = input as Record<string, unknown>;

  if (Array.isArray(raw.projects)) {
    for (const item of raw.projects.slice(0, MAX_PROJECTS)) {
      if (typeof item !== 'object' || item === null) continue;
      const p = item as Record<string, unknown>;
      const name = sanitizeText(p.name, NAME_MAX);
      const createdAt = sanitizeTimestamp(p.createdAt);
      if (name === null || createdAt === null) continue;
      const status = STATUSES.includes(p.status as ProjectStatus) ? (p.status as ProjectStatus) : 'active';
      const due = sanitizeTimestamp(p.due);
      base.projects.push({ id: String(p.id ?? makeId()), name, status, createdAt, due: due ?? undefined });
    }
  }

  if (Array.isArray(raw.tasks)) {
    for (const item of raw.tasks.slice(0, MAX_TASKS)) {
      if (typeof item !== 'object' || item === null) continue;
      const t = item as Record<string, unknown>;
      const title = sanitizeText(t.title, TITLE_MAX);
      const createdAt = sanitizeTimestamp(t.createdAt);
      if (title === null || createdAt === null) continue;
      base.tasks.push({
        id: String(t.id ?? makeId()),
        projectId: typeof t.projectId === 'string' ? t.projectId : '',
        title,
        done: t.done === true,
        createdAt
      });
    }
  }

  return base;
}

/** Count a project's tasks, optionally filtered by done state. */
export function forCount(tasks: Task[], projectId: string, done: boolean | null = null): number {
  return tasks.filter((t) => t.projectId === projectId && (done === null || t.done === done)).length;
}
