/**
 * Project management schema - pure validation (SPEC-PM Section 1).
 * v2: adds salah-window scheduling, priorities, subtasks, the barakah
 * ledger, work sessions, references and weekly plans. Normalization is
 * additive: a v1 payload (projects + tasks only) still loads with the new
 * fields defaulted.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */

export type ProjectStatus = 'active' | 'paused' | 'done' | 'archived';
export type TaskPriority = 'low' | 'normal' | 'high' | 'critical';
export type SalahWindow = 'any' | 'day' | 'night';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Project {
  id: string;
  name: string;
  status: ProjectStatus;
  /** unix ms */
  createdAt: number;
  /** optional unix ms deadline */
  due?: number;
  description?: string;
  /** Hijri-anchored goal, e.g. "finish khatm before Ramadan 1449" */
  hijriGoal?: string;
  tags: string[];
}

export interface Task {
  id: string;
  /** owning project; empty string = inbox task */
  projectId: string;
  title: string;
  done: boolean;
  /** unix ms */
  createdAt: number;
  /** page the task was clipped from */
  url?: string;
  priority: TaskPriority;
  /** salah window the due time must land in */
  salahWindow: SalahWindow;
  /** expected duration in minutes */
  estimateMin?: number;
  /** optional unix ms deadline */
  dueAt?: number;
  /** unix ms; set when done, cleared when reopened */
  completedAt?: number;
  subtasks: Subtask[];
}

export interface LedgerEntry {
  id: string;
  projectId: string;
  text: string;
  /** Hijri date label, e.g. "21 Jumada al-Akhirah 1448" */
  hijriDate: string;
  /** unix ms */
  createdAt: number;
}

export interface WorkSession {
  id: string;
  taskId?: string;
  projectId?: string;
  /** unix ms */
  startedAt: number;
  minutes: number;
  /** true when Salah Mode paused the tracker (SPEC-PM 9.3) */
  pausedDuringSalahMode: boolean;
}

export interface Reference {
  id: string;
  projectId: string;
  url: string;
  title: string;
  snippet?: string;
  /** unix ms */
  capturedAt: number;
}

export interface PlanBlock {
  id: string;
  title: string;
  taskId?: string;
  /** minutes since midnight, half-open interval [startMin, endMin) */
  startMin: number;
  endMin: number;
  /** weekdays 0=Sunday..6=Saturday */
  days: number[];
}

export interface Plan {
  id: string;
  name: string;
  blocks: PlanBlock[];
}

export interface PmState {
  projects: Project[];
  tasks: Task[];
  ledger: LedgerEntry[];
  sessions: WorkSession[];
  references: Reference[];
  plan: Plan | null;
}

export const PM_STATE_DEFAULTS: PmState = {
  projects: [],
  tasks: [],
  ledger: [],
  sessions: [],
  references: [],
  plan: null
};

export const MAX_PROJECTS = 100;
export const MAX_TASKS = 2000;
export const MAX_LEDGER_ENTRIES = 500;
export const MAX_SESSIONS = 2000;
export const MAX_REFERENCES = 1000;
export const MAX_PLAN_BLOCKS = 200;
export const MAX_SUBTASKS = 50;
export const MAX_TAGS = 20;
export const NAME_MAX = 120;
export const TITLE_MAX = 200;
export const TAG_MAX = 40;
export const DESCRIPTION_MAX = 2000;
export const HIJRI_GOAL_MAX = 200;
export const LEDGER_TEXT_MAX = 2000;
export const HIJRI_DATE_MAX = 40;
export const URL_MAX = 2048;
export const SNIPPET_MAX = 2000;

const STATUSES: ProjectStatus[] = ['active', 'paused', 'done', 'archived'];
const PRIORITIES: TaskPriority[] = ['low', 'normal', 'high', 'critical'];
const SALAH_WINDOWS: SalahWindow[] = ['any', 'day', 'night'];

export function makeId(): string {
  return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function sanitizeText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/[\u0000-\u001f]/g, ' ').trim();
  if (trimmed.length === 0) return null;
  return trimmed.slice(0, max);
}

/** Optional-string variant: absent or blank input yields undefined. */
function sanitizeOptionalText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.replace(/[\u0000-\u001f]/g, ' ').trim();
  if (trimmed.length === 0) return undefined;
  return trimmed.slice(0, max);
}

function sanitizeTimestamp(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

/** Strictly positive finite number (rounded); anything else is dropped. */
function sanitizePositiveNumber(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.round(value);
}

function sanitizeNonNegativeNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

function sanitizeSubtasks(value: unknown): Subtask[] {
  if (!Array.isArray(value)) return [];
  const out: Subtask[] = [];
  for (const item of value.slice(0, MAX_SUBTASKS)) {
    if (typeof item !== 'object' || item === null) continue;
    const s = item as Record<string, unknown>;
    const title = sanitizeText(s.title, TITLE_MAX);
    if (title === null) continue;
    out.push({ id: String(s.id ?? makeId()), title, done: s.done === true });
  }
  return out;
}

function sanitizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value.slice(0, MAX_TAGS)) {
    const tag = sanitizeText(item, TAG_MAX);
    if (tag === null || out.includes(tag)) continue;
    out.push(tag);
  }
  return out;
}

function sanitizeMinute(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const minute = Math.round(value);
  if (minute < 0 || minute > 1440) return null;
  return minute;
}

function sanitizeDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const out: number[] = [];
  for (const item of value) {
    if (typeof item !== 'number' || !Number.isInteger(item) || item < 0 || item > 6) continue;
    if (!out.includes(item)) out.push(item);
  }
  return out.sort((a, b) => a - b);
}

/** Validate a weekly plan; null when the input is not plan-shaped. */
export function normalizePlan(input: unknown): Plan | null {
  if (typeof input !== 'object' || input === null) return null;
  const raw = input as Record<string, unknown>;
  const name = sanitizeText(raw.name, NAME_MAX) ?? 'Plan';
  const blocks: PlanBlock[] = [];
  if (Array.isArray(raw.blocks)) {
    for (const item of raw.blocks.slice(0, MAX_PLAN_BLOCKS)) {
      if (typeof item !== 'object' || item === null) continue;
      const b = item as Record<string, unknown>;
      const title = sanitizeText(b.title, TITLE_MAX);
      const startMin = sanitizeMinute(b.startMin);
      const endMin = sanitizeMinute(b.endMin);
      if (title === null || startMin === null || endMin === null || endMin <= startMin) continue;
      const block: PlanBlock = {
        id: String(b.id ?? makeId()),
        title,
        startMin,
        endMin,
        days: sanitizeDays(b.days)
      };
      if (typeof b.taskId === 'string' && b.taskId.length > 0) block.taskId = b.taskId;
      blocks.push(block);
    }
  }
  return { id: String(raw.id ?? makeId()), name, blocks };
}

export function normalizePmState(input: unknown): PmState {
  const base: PmState = { projects: [], tasks: [], ledger: [], sessions: [], references: [], plan: null };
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
      const project: Project = {
        id: String(p.id ?? makeId()),
        name,
        status,
        createdAt,
        due: due ?? undefined,
        tags: sanitizeTags(p.tags)
      };
      const description = sanitizeOptionalText(p.description, DESCRIPTION_MAX);
      if (description !== undefined) project.description = description;
      const hijriGoal = sanitizeOptionalText(p.hijriGoal, HIJRI_GOAL_MAX);
      if (hijriGoal !== undefined) project.hijriGoal = hijriGoal;
      base.projects.push(project);
    }
  }

  if (Array.isArray(raw.tasks)) {
    for (const item of raw.tasks.slice(0, MAX_TASKS)) {
      if (typeof item !== 'object' || item === null) continue;
      const t = item as Record<string, unknown>;
      const title = sanitizeText(t.title, TITLE_MAX);
      const createdAt = sanitizeTimestamp(t.createdAt);
      if (title === null || createdAt === null) continue;
      const done = t.done === true;
      const task: Task = {
        id: String(t.id ?? makeId()),
        projectId: typeof t.projectId === 'string' ? t.projectId : '',
        title,
        done,
        createdAt,
        priority: PRIORITIES.includes(t.priority as TaskPriority) ? (t.priority as TaskPriority) : 'normal',
        salahWindow: SALAH_WINDOWS.includes(t.salahWindow as SalahWindow) ? (t.salahWindow as SalahWindow) : 'any',
        subtasks: sanitizeSubtasks(t.subtasks)
      };
      const url = sanitizeOptionalText(t.url, URL_MAX);
      if (url !== undefined) task.url = url;
      const dueAt = sanitizeTimestamp(t.dueAt);
      if (dueAt !== null) task.dueAt = dueAt;
      const estimateMin = sanitizePositiveNumber(t.estimateMin);
      if (estimateMin !== undefined) task.estimateMin = estimateMin;
      // completedAt is only meaningful on a done task
      if (done) {
        const completedAt = sanitizeTimestamp(t.completedAt);
        if (completedAt !== null) task.completedAt = completedAt;
      }
      base.tasks.push(task);
    }
  }

  if (Array.isArray(raw.ledger)) {
    for (const item of raw.ledger.slice(0, MAX_LEDGER_ENTRIES)) {
      if (typeof item !== 'object' || item === null) continue;
      const l = item as Record<string, unknown>;
      const text = sanitizeText(l.text, LEDGER_TEXT_MAX);
      const hijriDate = sanitizeText(l.hijriDate, HIJRI_DATE_MAX);
      const createdAt = sanitizeTimestamp(l.createdAt);
      if (text === null || hijriDate === null || createdAt === null) continue;
      base.ledger.push({
        id: String(l.id ?? makeId()),
        projectId: typeof l.projectId === 'string' ? l.projectId : '',
        text,
        hijriDate,
        createdAt
      });
    }
  }

  if (Array.isArray(raw.sessions)) {
    for (const item of raw.sessions.slice(0, MAX_SESSIONS)) {
      if (typeof item !== 'object' || item === null) continue;
      const s = item as Record<string, unknown>;
      const startedAt = sanitizeTimestamp(s.startedAt);
      const minutes = sanitizeNonNegativeNumber(s.minutes);
      if (startedAt === null || minutes === null) continue;
      const session: WorkSession = {
        id: String(s.id ?? makeId()),
        startedAt,
        minutes,
        pausedDuringSalahMode: s.pausedDuringSalahMode === true
      };
      if (typeof s.taskId === 'string' && s.taskId.length > 0) session.taskId = s.taskId;
      if (typeof s.projectId === 'string' && s.projectId.length > 0) session.projectId = s.projectId;
      base.sessions.push(session);
    }
  }

  if (Array.isArray(raw.references)) {
    for (const item of raw.references.slice(0, MAX_REFERENCES)) {
      if (typeof item !== 'object' || item === null) continue;
      const r = item as Record<string, unknown>;
      const url = sanitizeText(r.url, URL_MAX);
      const capturedAt = sanitizeTimestamp(r.capturedAt);
      if (url === null || capturedAt === null) continue;
      const reference: Reference = {
        id: String(r.id ?? makeId()),
        projectId: typeof r.projectId === 'string' ? r.projectId : '',
        url,
        title: sanitizeText(r.title, TITLE_MAX) ?? url,
        capturedAt
      };
      const snippet = sanitizeOptionalText(r.snippet, SNIPPET_MAX);
      if (snippet !== undefined) reference.snippet = snippet;
      base.references.push(reference);
    }
  }

  base.plan = normalizePlan(raw.plan);
  return base;
}

/**
 * Clamp a due time (minutes since midnight) into the chosen salah window.
 * 'day' clamps into [300, 1139] (05:00-18:59); 'night' wraps into
 * [1140, 1439] union [0, 299] (19:00-04:59 across midnight); 'any' returns
 * the input unchanged. A daytime due under 'night' moves to the nearest
 * night edge (before 12:00 wraps back to 04:59, from 12:00 on to 19:00).
 */
export function clampToSalahWindow(dueMinutesSinceMidnight: number, window: SalahWindow): number {
  if (window === 'any') return dueMinutesSinceMidnight;
  if (!Number.isFinite(dueMinutesSinceMidnight)) return 0;
  const m = ((Math.round(dueMinutesSinceMidnight) % 1440) + 1440) % 1440;
  if (window === 'day') return m < 300 ? 300 : m > 1139 ? 1139 : m;
  if (m >= 1140 || m <= 299) return m;
  return m <= 719 ? 299 : 1140;
}

/** First overlapping block pair that shares a weekday; half-open intervals. */
export function planConflicts(blocks: PlanBlock[]): { a: PlanBlock; b: PlanBlock } | null {
  for (let i = 0; i < blocks.length; i += 1) {
    const a = blocks[i];
    if (a === undefined) continue;
    for (let j = i + 1; j < blocks.length; j += 1) {
      const b = blocks[j];
      if (b === undefined) continue;
      const sharesDay = a.days.some((d) => b.days.includes(d));
      if (!sharesDay) continue;
      if (a.startMin < b.endMin && b.startMin < a.endMin) return { a, b };
    }
  }
  return null;
}

const PRIORITY_RANK: Record<TaskPriority, number> = { critical: 0, high: 1, normal: 2, low: 3 };

export function priorityRank(priority: TaskPriority): number {
  return PRIORITY_RANK[priority];
}

/** Overdue (due < now and not done) first, then priority rank, then createdAt. */
export function sortTasks(tasks: Task[], now: number): Task[] {
  return [...tasks].sort((a, b) => {
    const aOverdue = !a.done && a.dueAt !== undefined && a.dueAt < now;
    const bOverdue = !b.done && b.dueAt !== undefined && b.dueAt < now;
    if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;
    const rank = priorityRank(a.priority) - priorityRank(b.priority);
    if (rank !== 0) return rank;
    return a.createdAt - b.createdAt;
  });
}

export interface ParsedTaskRow {
  title: string;
  url?: string;
  priority?: TaskPriority;
}

export interface ParsedTasks {
  tasks: ParsedTaskRow[];
  /** data rows or non-empty lines examined (headers and blanks excluded) */
  read: number;
  /** examined rows or lines that produced no task */
  skipped: number;
}

const TITLE_HEADERS = ['title', 'name', 'content'];

function parsePriorityCell(value: string | undefined): TaskPriority | undefined {
  if (value === undefined) return undefined;
  const cell = value.trim().toLowerCase();
  if (cell === 'low' || cell === 'normal' || cell === 'high' || cell === 'critical') return cell;
  return undefined;
}

/** Split CSV text into field rows, honoring quoted commas and doubled quotes. */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charAt(i);
    if (inQuotes) {
      if (ch === '"') {
        if (text.charAt(i + 1) === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text.charAt(i + 1) === '\n') i += 1;
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/**
 * Parse a CSV export (Todoist/Trello/Asana style). The first row is treated
 * as a header when it names a title column ('title', 'name' or 'content');
 * otherwise every row is data and the first cell is the title. The UTF-8
 * BOM is stripped; empty rows are skipped and counted. Input size capping
 * (50 MB) is the caller's concern; row count is capped at MAX_TASKS.
 */
export function parseTasksCsv(text: string): ParsedTasks {
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows = parseCsvRows(clean);
  const tasks: ParsedTaskRow[] = [];
  let read = 0;
  let skipped = 0;
  let titleIndex = -1;
  let urlIndex = -1;
  let priorityIndex = -1;
  const header = rows[0];
  if (header !== undefined) {
    const cells = header.map((cell) => cell.trim().toLowerCase());
    titleIndex = cells.findIndex((cell) => TITLE_HEADERS.includes(cell));
    urlIndex = cells.findIndex((cell) => cell === 'url');
    priorityIndex = cells.findIndex((cell) => cell === 'priority');
  }
  for (let i = 0; i < rows.length; i += 1) {
    if (i === 0 && titleIndex >= 0) continue;
    const row = rows[i];
    if (row === undefined) continue;
    read += 1;
    const titleCell = titleIndex >= 0 ? row[titleIndex] : row[0];
    const title = titleCell !== undefined ? titleCell.trim() : '';
    if (title.length === 0 || tasks.length >= MAX_TASKS) {
      skipped += 1;
      continue;
    }
    const urlCell = urlIndex >= 0 ? row[urlIndex] : undefined;
    const url = urlCell !== undefined && urlCell.trim().length > 0 ? urlCell.trim() : undefined;
    const priority = parsePriorityCell(priorityIndex >= 0 ? row[priorityIndex] : undefined);
    tasks.push({ title, url, priority });
  }
  return { tasks, read, skipped };
}

const CHECKBOX_LINE = /^\s*[-*] \[( |x|X)\] (.+)$/;

/**
 * Parse a Markdown checklist. Checkbox lines become tasks (checked items
 * import as normal-priority todos, done state is not imported); when the
 * file contains no checkbox line at all, every non-empty line is skipped.
 */
export function parseTasksMarkdown(text: string): ParsedTasks {
  const lines = text.split(/\r?\n/);
  let hasCheckbox = false;
  for (const line of lines) {
    if (CHECKBOX_LINE.test(line)) {
      hasCheckbox = true;
      break;
    }
  }
  const tasks: ParsedTaskRow[] = [];
  let read = 0;
  let skipped = 0;
  for (const line of lines) {
    if (line.trim().length === 0) continue;
    read += 1;
    const match = CHECKBOX_LINE.exec(line);
    if (match === null || tasks.length >= MAX_TASKS) {
      skipped += 1;
      continue;
    }
    const rawTitle = match[2];
    const title = rawTitle !== undefined ? rawTitle.trim() : '';
    if (title.length === 0) {
      skipped += 1;
      continue;
    }
    const checked = match[1] !== ' ';
    tasks.push(checked ? { title, priority: 'normal' } : { title });
  }
  return { tasks, read, skipped };
}

/** Count a project's tasks, optionally filtered by done state. */
export function forCount(tasks: Task[], projectId: string, done: boolean | null = null): number {
  return tasks.filter((t) => t.projectId === projectId && (done === null || t.done === done)).length;
}
