# SPEC-PM: IMuslim Projects — Browser-Integrated Project Management (Ground-Up Spec + Implementation Contract)

Bismillah Ar-Rahman Ar-Raheem. Astaghfirullaaha wa atoobu ilayh.

Version: 1.0 — binding for the Alpha Preview 0.00001 rebuild. Hijri-first: 21 Jumada al-Akhirah 1448 AH (01-12-2026).

## 0. Thesis

Every mainstream PM tool (Jira, Asana, Trello, Notion, Todoist, ClickUp) is a walled silo: you browse in one app and manage work in another, and the browser context — the pages, the reading, the research — is lost. IMuslim Projects is built INTO the browser: the page you are on becomes the task, the note, the reference, and the plan, with worship time (salah windows, Hijri days) as first-class scheduling constraints. That integration, plus zero-account local-first data, is what makes it far better than the standalone tools for the IMuslim user.

## 1. Data model (typed, tested, versioned schema)

- `Project { id, name, description, color, status: active|paused|done|archived, hijriGoal?, createdAt, dueHijri?, tags[] }`
- `Task { id, projectId?, title, notes?, url?, dueAt?, priority: low|normal|high|critical, status: todo|doing|blocked|done, salahWindow: 'any'|'day'|'night', estimateMin?, createdAt, completedAt?, subtasks: Subtask[] }`
- `Subtask { id, title, done }`
- `Plan { id, name, blocks: PlanBlock[] }` where `PlanBlock { taskId?, title, startMin, endMin, days: number[] }` — a weekly schedule aligned to salah windows.
- `WorkSession { id, taskId?, projectId?, startedAt, endedMin, capturedPages: string[] }` — time tracking; paused during Salah Mode (SPEC 9.3).
- `Reference { id, projectId?, url, title, snippet?, capturedAt }` — page attached to a project.
- Storage: the existing settings-persist module with atomic writes and a versioned envelope (migration-ready), no mocks.

## 2. Views (all rebuilt per UI-UX-REBUILD, mobile-first)

1. **Board**: projects as columns (desktop) / swipeable sheets (mobile), tasks as clean cards with priority bars, drag or long-press move.
2. **Today**: the salah-aligned day view — Fajr→Dhuhr→Asr→Maghrib→Isha→night windows as the schedule frame, tasks and plan blocks placed inside them, overdue pull-forward, khatm anchor row on top.
3. **Timeline**: week grid (Hijri-first headers), plan blocks and task due times.
4. **Focus**: one task fullscreen with a session timer; completing a focus session offers a Tasbeeh card (Adhkar integration).
5. **Inbox**: captures from the browser (clipped pages, quick tasks) awaiting triage.

## 3. Browser integration points (the differentiators — implemented via the shell bridge)

1. **Tab → Task** (omnibox action + tab context menu): records URL/title as a task, optional due and salah-window.
2. **Page → Project reference**: attach the live page as project reference material (URL + title + selected text).
3. **Clipped reading → Inbox**: reader-mode text into Notes and Inbox in one action.
4. **Search → Save**: IMuslim Search result cards carry "save as task/reference" actions.
5. **Session plans × Salah Mode**: plan blocks never schedule across a salah window; Salah Mode pauses the Focus timer and the session tracker (M5 lock respected).
6. **Dashboard widgets**: Today's top tasks and the next plan block appear on the new-tab dashboard (SPEC 10), with one-tap start-focus.
7. **Deep links**: `imuslim://task/<id>`, `imuslim://project/<id>` open from anywhere in the shell; omnibox recognizes them.

## 4. Features beyond parity with mainstream PM

- **Barakah ledger**: per project, a private journal of milestones with Hijri dates and gratitude entries (no other PM has this).
- **Salah-aware due times**: due times clamp into the salah window the user chose; a due "before Maghrib" is a real scheduling constraint, not a note.
- **Priority semantics**: `critical` is reserved for obligations (debt, promise, prayer-linked) and renders distinctly; the app nags gently with adhkar-linked reminders, never red badges spam.
- **Weekly review ritual**: Friday-driven review (Jumu'ah) with guided questions; stored locally.
- **Import**: CSV (Todoist/Trello/Asana exports) and Markdown checklists import with a documented mapping; export always available.
- **Offline-first**: every mutation is local-first, atomic, and replayable; no network required for any PM feature.

## 5. Testing contract (protocol Section 3)

- Unit tests: schema round-trips, salah-window clamping arithmetic, plan conflict detection (overlapping blocks), priority ordering, import parsers (CSV + Markdown), inbox triage reducer, focus timer with Salah-Mode pause.
- Journey tests: create project → tab→task → board move → focus session paused by Salah Mode → complete → board reflects done; mobile viewport renders swipeable sheets without horizontal scroll.

## 6. Implementation plan (this rebuild)

1. `src/lib/apps/pm/schema.ts` + stores + tests (M-R1).
2. Board/Today/Timeline/Focus/Inbox views as BirrStack apps with the new UI kit (M-R1).
3. Bridge actions (`pm.clip`, `pm.tabTask`, `pm.attachReference`) wired to shell contracts (M-R2 desktop bridge, Android message channel).
4. Dashboard widgets + deep links (M-R2).

Astaghfirullaaha wa atoobu ilayh.
