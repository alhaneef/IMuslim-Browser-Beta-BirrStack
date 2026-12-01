import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clampToSalahWindow,
  forCount,
  makeId,
  MAX_TASKS,
  normalizePmState,
  parseTasksCsv,
  parseTasksMarkdown,
  planConflicts,
  PM_STATE_DEFAULTS,
  priorityRank,
  sortTasks,
  TITLE_MAX,
  type PlanBlock,
  type Task,
  type TaskPriority
} from './pm-schema';

describe('pm schema normalization', () => {
  it('falls back to defaults for garbage input', () => {
    expect(normalizePmState('x')).toEqual(PM_STATE_DEFAULTS);
    expect(normalizePmState(42)).toEqual(PM_STATE_DEFAULTS);
  });

  it('keeps valid projects and tasks, drops invalid rows', () => {
    const state = normalizePmState({
      projects: [
        { id: 'a', name: 'Mushaf revision', createdAt: 1000, status: 'active' },
        { name: 'no createdAt', createdAt: 'x' },
        { id: 'b', name: '   ', createdAt: 1000 }
      ],
      tasks: [
        { id: 't1', projectId: 'a', title: 'Review page 12', done: false, createdAt: 1000 },
        { title: 'no createdAt' },
        { id: 't2', projectId: 'a', title: 'x'.repeat(TITLE_MAX + 5), createdAt: 1000 }
      ]
    });
    expect(state.projects).toHaveLength(1);
    expect(state.projects[0]?.name).toBe('Mushaf revision');
    expect(state.tasks).toHaveLength(2);
    expect(state.tasks[1]?.title).toHaveLength(TITLE_MAX);
  });

  it('caps collections at the declared bounds', () => {
    const projects = Array.from({ length: 150 }, (_, i) => ({ id: 'p' + i, name: 'P' + i, createdAt: i }));
    const state = normalizePmState({ projects });
    expect(state.projects).toHaveLength(100);
  });

  it('normalizes unknown statuses to active and coerces missing ids', () => {
    const state = normalizePmState({ projects: [{ name: 'P', createdAt: 1, status: 'bogus' }] });
    expect(state.projects[0]?.status).toBe('active');
    expect(typeof state.projects[0]?.id).toBe('string');
    expect(state.projects[0]?.id?.length).toBeGreaterThan(2);
  });

  it('accepts the archived project status', () => {
    const state = normalizePmState({ projects: [{ id: 'a', name: 'Old', createdAt: 1, status: 'archived' }] });
    expect(state.projects[0]?.status).toBe('archived');
  });

  it('migrates a v1 payload additively (projects and tasks gain the new defaults)', () => {
    const state = normalizePmState({
      projects: [{ id: 'p1', name: 'Hifz plan', status: 'active', createdAt: 5, due: 100 }],
      tasks: [{ id: 't1', projectId: 'p1', title: 'Review page 12', done: true, createdAt: 6 }]
    });
    expect(state.projects[0]).toEqual({
      id: 'p1',
      name: 'Hifz plan',
      status: 'active',
      createdAt: 5,
      due: 100,
      tags: []
    });
    expect(state.projects[0]?.description).toBeUndefined();
    expect(state.projects[0]?.hijriGoal).toBeUndefined();
    expect(state.tasks[0]).toEqual({
      id: 't1',
      projectId: 'p1',
      title: 'Review page 12',
      done: true,
      createdAt: 6,
      priority: 'normal',
      salahWindow: 'any',
      subtasks: []
    });
    expect(state.tasks[0]?.completedAt).toBeUndefined();
    expect(state.ledger).toEqual([]);
    expect(state.sessions).toEqual([]);
    expect(state.references).toEqual([]);
    expect(state.plan).toBeNull();
  });

  it('validates v2 task fields with strict fallbacks', () => {
    const state = normalizePmState({
      tasks: [
        {
          id: 'a',
          title: 'junk fields',
          createdAt: 1,
          priority: 'urgent',
          salahWindow: 'noon',
          estimateMin: -5,
          completedAt: 99
        },
        {
          id: 'b',
          title: 'valid fields',
          createdAt: 2,
          done: true,
          priority: 'critical',
          salahWindow: 'night',
          url: '  https://quran.example/tafsir  ',
          dueAt: 500,
          estimateMin: 25.4,
          completedAt: 300,
          subtasks: [{ id: 's1', title: 'step one', done: false }, { title: 'no id' }, 'junk']
        }
      ]
    });
    const a = state.tasks[0];
    expect(a?.priority).toBe('normal');
    expect(a?.salahWindow).toBe('any');
    expect(a?.estimateMin).toBeUndefined();
    expect(a?.completedAt).toBeUndefined();
    const b = state.tasks[1];
    expect(b?.priority).toBe('critical');
    expect(b?.salahWindow).toBe('night');
    expect(b?.url).toBe('https://quran.example/tafsir');
    expect(b?.dueAt).toBe(500);
    expect(b?.estimateMin).toBe(25);
    expect(b?.completedAt).toBe(300);
    expect(b?.subtasks).toHaveLength(2);
    expect(b?.subtasks[0]).toEqual({ id: 's1', title: 'step one', done: false });
    expect(b?.subtasks[1]?.title).toBe('no id');
  });

  it('validates v2 project fields with strict fallbacks', () => {
    const state = normalizePmState({
      projects: [
        {
          id: 'p1',
          name: 'Tafsir reading',
          createdAt: 1,
          status: 'paused',
          description: '  Weekly tafsir circle notes  ',
          hijriGoal: 'Finish before Ramadan 1449',
          tags: ['quran', '  ', 'quran', 42]
        }
      ]
    });
    expect(state.projects[0]?.description).toBe('Weekly tafsir circle notes');
    expect(state.projects[0]?.hijriGoal).toBe('Finish before Ramadan 1449');
    expect(state.projects[0]?.tags).toEqual(['quran']);
  });

  it('bounds and drops v2 collections', () => {
    const ledger = Array.from({ length: 600 }, (_, i) => ({
      id: 'l' + i,
      projectId: 'p',
      text: 'milestone ' + i,
      hijriDate: '1448-06-21',
      createdAt: i
    }));
    const sessions = Array.from({ length: 2100 }, (_, i) => ({
      id: 's' + i,
      startedAt: i,
      minutes: i % 60,
      pausedDuringSalahMode: i % 2 === 0
    }));
    const references = Array.from({ length: 1100 }, (_, i) => ({
      id: 'r' + i,
      projectId: 'p',
      url: 'https://sunnah.example/' + i,
      title: 'T' + i,
      capturedAt: i
    }));
    const state = normalizePmState({
      ledger,
      sessions,
      references,
      plan: {
        id: 'pl',
        name: 'Exam week',
        blocks: [
          { id: 'b1', title: 'After-Fajr revision', startMin: 330, endMin: 390, days: [3, 1, 1] },
          { id: 'b2', title: 'inverted', startMin: 400, endMin: 100 },
          { id: 'b3', title: '   ', startMin: 0, endMin: 10 },
          { id: 'b4', title: 'bad minutes', startMin: 'x', endMin: 20 },
          'junk'
        ]
      }
    });
    expect(state.ledger).toHaveLength(500);
    expect(state.sessions).toHaveLength(2000);
    expect(state.references).toHaveLength(1000);
    expect(state.plan?.name).toBe('Exam week');
    expect(state.plan?.blocks).toHaveLength(1);
    expect(state.plan?.blocks[0]?.days).toEqual([1, 3]);
    expect(state.sessions[0]?.pausedDuringSalahMode).toBe(true);
    expect(normalizePmState({ plan: 'nope' }).plan).toBeNull();
    expect(normalizePmState({ plan: null }).plan).toBeNull();
  });

  it('drops ledger entries without text or hijri date and references without url', () => {
    const state = normalizePmState({
      ledger: [
        { id: 'l1', projectId: 'p', text: 'Alhamdulillah', hijriDate: '1448-06-21', createdAt: 1 },
        { id: 'l2', projectId: 'p', text: '   ', hijriDate: '1448-06-21', createdAt: 2 },
        { id: 'l3', projectId: 'p', text: 'no date', createdAt: 3 },
        { id: 'l4', projectId: 'p', text: 'bad time', hijriDate: '1448-06-21', createdAt: 'x' }
      ],
      references: [
        { id: 'r1', projectId: 'p', url: 'https://a.b', title: 'T', capturedAt: 1 },
        { id: 'r2', projectId: 'p', url: '', title: 'T', capturedAt: 2 },
        { id: 'r3', projectId: 'p', url: 'https://c.d', title: 'no time' }
      ],
      sessions: [
        { id: 's1', taskId: 't1', projectId: 'p', startedAt: 10, minutes: 25 },
        { id: 's2', startedAt: -1, minutes: 5 },
        { id: 's3', taskId: 't1', startedAt: 10, minutes: 'x' }
      ]
    });
    expect(state.ledger).toHaveLength(1);
    expect(state.ledger[0]?.text).toBe('Alhamdulillah');
    expect(state.references).toHaveLength(1);
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0]?.taskId).toBe('t1');
    expect(state.sessions[0]?.projectId).toBe('p');
  });

  it('makeId produces unique ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => makeId()));
    expect(ids.size).toBe(200);
  });

  it('forCount filters by project and done state', () => {
    const tasks = normalizePmState({
      tasks: [
        { id: '1', projectId: 'a', title: 'x', done: true, createdAt: 1 },
        { id: '2', projectId: 'a', title: 'y', done: false, createdAt: 1 },
        { id: '3', projectId: 'b', title: 'z', done: true, createdAt: 1 }
      ]
    }).tasks;
    expect(forCount(tasks, 'a', true)).toBe(1);
    expect(forCount(tasks, 'a', false)).toBe(1);
    expect(forCount(tasks, 'a')).toBe(2);
    expect(forCount(tasks, 'b', true)).toBe(1);
  });
});

describe('clampToSalahWindow', () => {
  it('returns any-window dues unchanged', () => {
    expect(clampToSalahWindow(0, 'any')).toBe(0);
    expect(clampToSalahWindow(1139, 'any')).toBe(1139);
    expect(clampToSalahWindow(1500, 'any')).toBe(1500);
    expect(clampToSalahWindow(-60, 'any')).toBe(-60);
  });

  it('clamps day dues into 05:00-18:59', () => {
    expect(clampToSalahWindow(300, 'day')).toBe(300);
    expect(clampToSalahWindow(1139, 'day')).toBe(1139);
    expect(clampToSalahWindow(299, 'day')).toBe(300);
    expect(clampToSalahWindow(1140, 'day')).toBe(1139);
    expect(clampToSalahWindow(0, 'day')).toBe(300);
    expect(clampToSalahWindow(1439, 'day')).toBe(1139);
  });

  it('wraps night dues over midnight into 19:00-04:59', () => {
    expect(clampToSalahWindow(1140, 'night')).toBe(1140);
    expect(clampToSalahWindow(1439, 'night')).toBe(1439);
    expect(clampToSalahWindow(299, 'night')).toBe(299);
    expect(clampToSalahWindow(0, 'night')).toBe(0);
    expect(clampToSalahWindow(300, 'night')).toBe(299);
    expect(clampToSalahWindow(1139, 'night')).toBe(1140);
    expect(clampToSalahWindow(1500, 'night')).toBe(60);
    expect(clampToSalahWindow(-60, 'night')).toBe(1380);
  });
});

describe('planConflicts', () => {
  const block = (id: string, startMin: number, endMin: number, days: number[]): PlanBlock => ({
    id,
    title: id,
    startMin,
    endMin,
    days
  });

  it('finds the first overlapping pair sharing a weekday', () => {
    const a = block('a', 300, 400, [1]);
    const b = block('b', 350, 500, [1, 2]);
    const c = block('c', 400, 500, [1]);
    expect(planConflicts([a, b, c])).toEqual({ a, b });
    const weekendA = block('wa', 300, 400, [0, 6]);
    const weekendB = block('wb', 350, 500, [6]);
    expect(planConflicts([weekendA, weekendB])).toEqual({ a: weekendA, b: weekendB });
  });

  it('ignores adjacent blocks and different-day overlaps', () => {
    expect(planConflicts([block('a', 300, 400, [1]), block('b', 400, 500, [1])])).toBeNull();
    expect(planConflicts([block('a', 300, 400, [1]), block('b', 350, 500, [2])])).toBeNull();
    expect(planConflicts([])).toBeNull();
    expect(planConflicts([block('a', 300, 400, [])])).toBeNull();
  });
});

describe('task ordering', () => {
  it('ranks priorities critical first', () => {
    expect(priorityRank('critical')).toBe(0);
    expect(priorityRank('high')).toBe(1);
    expect(priorityRank('normal')).toBe(2);
    expect(priorityRank('low')).toBe(3);
  });

  const mk = (id: string, priority: TaskPriority, createdAt: number, dueAt?: number, done = false): Task => ({
    id,
    projectId: '',
    title: id,
    done,
    createdAt,
    priority,
    salahWindow: 'any',
    subtasks: [],
    ...(dueAt !== undefined ? { dueAt } : {})
  });

  it('sorts overdue first, then priority, then createdAt', () => {
    const now = 1000;
    const tasks = [
      mk('later-low', 'low', 3, 900),
      mk('overdue-critical', 'critical', 2, 500),
      mk('future-high', 'high', 4, 2000),
      mk('no-due-normal', 'normal', 5),
      mk('done-overdue', 'low', 1, 400, true)
    ];
    expect(sortTasks(tasks, now).map((t) => t.id)).toEqual([
      'overdue-critical',
      'later-low',
      'future-high',
      'no-due-normal',
      'done-overdue'
    ]);
  });

  it('breaks priority ties by createdAt', () => {
    const now = 1000;
    const tied = [mk('b', 'high', 20, 500), mk('a', 'high', 10, 600)];
    expect(sortTasks(tied, now).map((t) => t.id)).toEqual(['a', 'b']);
    expect(sortTasks([], now)).toEqual([]);
  });
});

describe('parseTasksCsv', () => {
  it('strips the BOM and reads quoted commas and escaped quotes', () => {
    const parsed = parseTasksCsv('\uFEFFtitle,url\n"Fix salaah, then eat",https://a.b\n"Say ""bismillah"" first",\n');
    expect(parsed.tasks).toEqual([
      { title: 'Fix salaah, then eat', url: 'https://a.b' },
      { title: 'Say "bismillah" first' }
    ]);
    expect(parsed.read).toBe(2);
    expect(parsed.skipped).toBe(0);
  });

  it('accepts header variants and priority values', () => {
    const parsed = parseTasksCsv('CONTENT,PRIORITY\nMemorize Ayat al-Kursi,high\nReview tafsir,bogus\n');
    expect(parsed.tasks[0]).toEqual({ title: 'Memorize Ayat al-Kursi', priority: 'high' });
    expect(parsed.tasks[1]).toEqual({ title: 'Review tafsir' });
    const byName = parseTasksCsv('name\nRead Surah al-Kahf\n');
    expect(byName.tasks[0]?.title).toBe('Read Surah al-Kahf');
    const crlf = parseTasksCsv('title,url\r\nBuy dates,https://a.b\r\n');
    expect(crlf.tasks).toEqual([{ title: 'Buy dates', url: 'https://a.b' }]);
  });

  it('skips empty rows and counts honestly', () => {
    const parsed = parseTasksCsv('title\n\n   \nReal task\n\n');
    expect(parsed.tasks.map((t) => t.title)).toEqual(['Real task']);
    expect(parsed.read).toBe(4);
    expect(parsed.skipped).toBe(3);
  });

  it('falls back to the first column when no header matches', () => {
    const parsed = parseTasksCsv('Card,Description\nBuy dates,from the market\n');
    expect(parsed.tasks).toEqual([{ title: 'Card' }, { title: 'Buy dates' }]);
    expect(parsed.read).toBe(2);
    expect(parsed.skipped).toBe(0);
  });

  it('caps imports at MAX_TASKS and counts the overflow as skipped', () => {
    const lines = ['title'];
    for (let i = 0; i < MAX_TASKS + 5; i += 1) lines.push('Task ' + i);
    const parsed = parseTasksCsv(lines.join('\n'));
    expect(parsed.tasks).toHaveLength(MAX_TASKS);
    expect(parsed.skipped).toBe(5);
    expect(parsed.read).toBe(MAX_TASKS + 5);
  });
});

describe('parseTasksMarkdown', () => {
  it('imports checkbox lines; checked items come in as normal-priority todos', () => {
    const parsed = parseTasksMarkdown('# Plan\n- [ ] Recite Surah al-Mulk\n* [X] Reply to the imam\n- plain bullet\ntext line\n');
    expect(parsed.tasks).toEqual([{ title: 'Recite Surah al-Mulk' }, { title: 'Reply to the imam', priority: 'normal' }]);
    expect(parsed.read).toBe(5);
    expect(parsed.skipped).toBe(3);
  });

  it('counts every non-empty line as skipped when no checkbox line exists', () => {
    const parsed = parseTasksMarkdown('- item without brackets\nplain\n\n');
    expect(parsed.tasks).toEqual([]);
    expect(parsed.read).toBe(2);
    expect(parsed.skipped).toBe(2);
  });
});

describe('pm store (v2)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  afterEach(() => {
    localStorage.clear();
  });

  async function freshStore(): Promise<typeof import('./pm-store')> {
    return import('./pm-store');
  }

  it('migrates a stored v1 envelope and rewrites it as v2', async () => {
    localStorage.setItem(
      'imuslim.pm',
      JSON.stringify({
        _app: 'imuslim',
        _v: 1,
        data: {
          projects: [{ id: 'p1', name: 'Legacy project', status: 'paused', createdAt: 10 }],
          tasks: [{ id: 't1', projectId: 'p1', title: 'Legacy task', done: true, createdAt: 11 }]
        }
      })
    );
    const store = await freshStore();
    const state = store.pm.value;
    expect(state.projects[0]?.name).toBe('Legacy project');
    expect(state.projects[0]?.tags).toEqual([]);
    expect(state.tasks[0]?.title).toBe('Legacy task');
    expect(state.tasks[0]?.priority).toBe('normal');
    expect(state.tasks[0]?.salahWindow).toBe('any');
    expect(state.tasks[0]?.subtasks).toEqual([]);
    expect(state.tasks[0]?.completedAt).toBeUndefined();
    expect(state.ledger).toEqual([]);
    expect(state.sessions).toEqual([]);
    expect(state.references).toEqual([]);
    expect(state.plan).toBeNull();
    const rewritten = JSON.parse(localStorage.getItem('imuslim.pm') ?? '{}') as { _v?: unknown };
    expect(rewritten._v).toBe(2);
  });

  it('toggleTask sets completedAt on done and clears it on undone', async () => {
    const store = await freshStore();
    const task = store.addTask('Ship the rebuild');
    expect(task).not.toBeNull();
    store.toggleTask(task!.id);
    let stored = store.pm.value.tasks[0];
    expect(stored?.done).toBe(true);
    expect(typeof stored?.completedAt).toBe('number');
    store.toggleTask(task!.id);
    stored = store.pm.value.tasks[0];
    expect(stored?.done).toBe(false);
    expect(stored?.completedAt).toBeUndefined();
  });

  it('addTaskFull records url, priority, window, due and estimate', async () => {
    const store = await freshStore();
    const task = store.addTaskFull({
      title: 'Read tafsir',
      url: 'https://quran.example/tafsir',
      priority: 'high',
      salahWindow: 'day',
      dueAt: 5000,
      estimateMin: 45
    });
    expect(task?.url).toBe('https://quran.example/tafsir');
    expect(task?.priority).toBe('high');
    expect(task?.salahWindow).toBe('day');
    expect(task?.dueAt).toBe(5000);
    expect(task?.estimateMin).toBe(45);
    expect(store.addTaskFull({ title: '   ' })).toBeNull();
    const inbox = store.addTaskFull({ title: 'Inbox capture' });
    expect(inbox?.projectId).toBe('');
    expect(inbox?.priority).toBe('normal');
    expect(inbox?.salahWindow).toBe('any');
  });

  it('tracks subtasks, priority, salah window, ledger and references', async () => {
    const store = await freshStore();
    const task = store.addTask('Write khutbah notes');
    const sub = store.addSubtask(task!.id, 'Collect ayat');
    expect(sub).not.toBeNull();
    store.toggleSubtask(task!.id, sub!.id);
    expect(store.pm.value.tasks[0]?.subtasks[0]?.done).toBe(true);
    store.setTaskPriority(task!.id, 'critical');
    store.setTaskSalahWindow(task!.id, 'night');
    expect(store.pm.value.tasks[0]?.priority).toBe('critical');
    expect(store.pm.value.tasks[0]?.salahWindow).toBe('night');

    const entry = store.addLedgerEntry('p1', 'Finished the first khatm', '21 Jumada al-Akhirah 1448');
    expect(entry?.projectId).toBe('p1');
    expect(store.addLedgerEntry('p1', '   ', '1448')).toBeNull();
    store.deleteLedgerEntry(entry!.id);
    expect(store.pm.value.ledger).toHaveLength(0);

    const ref = store.addReference('p1', 'https://sunnah.example', 'Sunnah search', 'hadith on gratitude');
    expect(ref?.title).toBe('Sunnah search');
    expect(ref?.snippet).toBe('hadith on gratitude');
    expect(store.addReference('p1', '   ', 'nope')).toBeNull();
  });

  it('tracks work sessions through the active-session seam', async () => {
    const store = await freshStore();
    const started = store.startSession('t1', 'p1');
    expect(started?.minutes).toBe(0);
    expect(store.activeSession.value?.id).toBe(started?.id);
    const ended = store.endSession(started!.id, true);
    expect(ended?.pausedDuringSalahMode).toBe(true);
    expect(store.pm.value.sessions).toHaveLength(1);
    expect(store.activeSession.value).toBeNull();
    expect(store.endSession('nope', false)).toBeNull();
    expect(store.startSession()).not.toBeNull();
    expect(store.startSession()).toBeNull();
  });

  it('setPlan stores a normalized weekly plan and clearPlan removes it', async () => {
    const store = await freshStore();
    store.setPlan({
      id: 'plan1',
      name: 'Exam week',
      blocks: [{ id: 'b1', title: 'After-Fajr revision', startMin: 330, endMin: 390, days: [4, 0, 2] }]
    });
    expect(store.pm.value.plan?.name).toBe('Exam week');
    expect(store.pm.value.plan?.blocks[0]?.days).toEqual([0, 2, 4]);
    store.clearPlan();
    expect(store.pm.value.plan).toBeNull();
  });

  it('importTasks keeps only valid rows and reports the honest count', async () => {
    const store = await freshStore();
    const kept = store.importTasks({
      tasks: [{ title: 'A' }, { title: '   ' }, { title: 'B', priority: 'critical', url: 'https://a.b' }],
      read: 7,
      skipped: 4
    });
    expect(kept.kept).toBe(2);
    expect(store.pm.value.tasks).toHaveLength(2);
    expect(store.pm.value.tasks[0]?.projectId).toBe('');
    expect(store.pm.value.tasks[1]?.priority).toBe('critical');
  });

  it('todayTasks returns not-done tasks due today or overdue, sorted', async () => {
    const store = await freshStore();
    const now = new Date(2026, 11, 1, 10, 0, 0).getTime();
    const todayLater = new Date(2026, 11, 1, 18, 0, 0).getTime();
    const yesterday = now - 86400000;
    const tomorrow = now + 86400000;
    store.addTaskFull({ title: 'overdue-low', priority: 'low', dueAt: yesterday });
    store.addTaskFull({ title: 'overdue-critical', priority: 'critical', dueAt: yesterday - 1 });
    store.addTaskFull({ title: 'today-high', priority: 'high', dueAt: todayLater });
    store.addTaskFull({ title: 'tomorrow', priority: 'critical', dueAt: tomorrow });
    const done = store.addTaskFull({ title: 'done-overdue', priority: 'critical', dueAt: yesterday - 2 });
    store.toggleTask(done!.id);
    expect(store.todayTasks(now).map((t) => t.title)).toEqual([
      'overdue-critical',
      'overdue-low',
      'today-high'
    ]);
  });
});
