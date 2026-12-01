/**
 * IMuslim Browser (BirrStack Edition) — Electron desktop shell main process.
 * Self-contained Chromium 156.0.8078.109 (Electron 45.5.0, live-verified per
 * docs/ENGINE-ARCHITECTURE.md Section 1; rebuild rule: re-run the HTTP checks).
 *
 * Contract surfaces:
 *  - UI: the built BirrStack web app (dist/index.html) in a single BrowserWindow.
 *  - Engine: one WebContentsView per live remote tab (lazy, foreground only,
 *    destroyed on close/suspend) — ENGINE-ARCHITECTURE.md Section 3.
 *  - Bridge: window.imuslimShell + window.imuslimShellTabs via preload.cjs,
 *    matching src/lib/bridge/shell-bridge.ts InjectedShell exactly.
 *  - Session: userData/session.json, envelope {_app:'imuslim',_v:1,data}
 *    mirroring src/lib/core/tabs-schema.ts normalize (https-only targets,
 *    history 50 / tabs 200 / closedStack 25 / liveBudget 2-20).
 *
 * Unbloat (Section 0/3): sandbox:true, contextIsolation:true,
 * nodeIntegration:false, no menu, no devtools in production (IMUSLIM_DEV=1
 * gates them), no autoupdater, no crashReporter (Electron enables none unless
 * crashReporter.start() is called — it never is), backgroundThrottling on,
 * spellcheck off, single-instance lock.
 *
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
'use strict';

const { app, BrowserWindow, WebContentsView, ipcMain, Menu, dialog, shell, Notification, session: electronSession } = require('electron');
const path = require('path');
const fs = require('fs');

// ---------------------------------------------------------------------------
// Session schema constants — mirror src/lib/core/tabs-schema.ts exactly.
// ---------------------------------------------------------------------------
const MAX_TABS = 200;
const MAX_HISTORY = 50;
const CLOSED_STACK_MAX = 25;
const DRAFT_MAX = 64 * 1024;
const LIVE_BUDGET_BOUNDS = { min: 2, max: 20 };
const SESSION_DEFAULTS = { tabs: [], activeId: null, liveBudget: 8, closedStack: [] };
const TITLE_MAX = 200;
// src/lib/core/router.ts ROUTES
const ROUTES = ['dashboard', 'quran', 'hadith', 'adhkar', 'salah', 'khatm', 'projects', 'notes', 'search', 'calendar', 'settings'];

const DEV = process.env.IMUSLIM_DEV === '1';
const SMOKE = process.env.IMUSLIM_SMOKE === '1';

function isRouteId(value) {
  return ROUTES.includes(value);
}

function makeTabId() {
  return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** tabs-schema.ts sanitizeTarget: internal routes or https-only (http upgraded). */
function sanitizeTarget(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 2048) return null;
  if (isRouteId(trimmed)) return trimmed;
  if (/^https:\/\/[^\s]+$/i.test(trimmed)) return trimmed;
  if (/^http:\/\/[^\s]+$/i.test(trimmed)) return 'https://' + trimmed.slice(7);
  return null;
}

/** tabs-schema.ts sanitizeDraft. */
function sanitizeDraft(value) {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, DRAFT_MAX).trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

/** tabs-schema.ts tabTitle. */
function tabTitle(record) {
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

function sanitizeTitle(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, TITLE_MAX);
}

/** tabs-schema.ts normalizeSession — pure validation of a persisted session. */
function normalizeSession(input) {
  const base = { tabs: [], activeId: null, liveBudget: SESSION_DEFAULTS.liveBudget, closedStack: [] };
  if (typeof input !== 'object' || input === null) return base;
  const raw = input;

  const budget = typeof raw.liveBudget === 'number' && Number.isFinite(raw.liveBudget)
    ? Math.round(raw.liveBudget)
    : SESSION_DEFAULTS.liveBudget;
  base.liveBudget = Math.min(LIVE_BUDGET_BOUNDS.max, Math.max(LIVE_BUDGET_BOUNDS.min, budget));

  if (Array.isArray(raw.tabs)) {
    for (const item of raw.tabs.slice(0, MAX_TABS)) {
      if (typeof item !== 'object' || item === null) continue;
      const t = item;
      const target = sanitizeTarget(t.target);
      const createdAt = typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? Math.round(t.createdAt) : null;
      if (target === null || createdAt === null) continue;
      const kind = t.kind === 'remote' && /^https:\/\//i.test(target) ? 'remote' : 'internal';
      const history = Array.isArray(t.history)
        ? t.history.map(sanitizeTarget).filter((s) => s !== null).slice(-MAX_HISTORY)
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
    base.activeId = base.tabs[0].id;
  }

  if (Array.isArray(raw.closedStack)) {
    const stack = [];
    for (const item of raw.closedStack.slice(-CLOSED_STACK_MAX)) {
      if (typeof item !== 'object' || item === null) continue;
      const t = item;
      const target = sanitizeTarget(t.target);
      const createdAt = typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? Math.round(t.createdAt) : null;
      if (target === null || createdAt === null) continue;
      const kind = t.kind === 'remote' && /^https:\/\//i.test(target) ? 'remote' : 'internal';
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

// ---------------------------------------------------------------------------
// Persisted session (userData/session.json, atomic tmp+rename).
// ---------------------------------------------------------------------------
const SESSION_FILE = () => path.join(app.getPath('userData'), 'session.json');

let session = null; // { tabs, activeId, liveBudget, closedStack }
let saveTimer = null;

function sessionSnapshot() {
  return {
    tabs: session.tabs.map((t) => ({ ...t, history: [...t.history] })),
    activeId: session.activeId,
    liveBudget: session.liveBudget,
    closedStack: session.closedStack.map((t) => ({ ...t, history: [...t.history] }))
  };
}

function saveSessionNow() {
  try {
    const envelope = { _app: 'imuslim', _v: 1, data: sessionSnapshot() };
    const tmpPath = SESSION_FILE() + '.tmp-' + process.pid;
    fs.writeFileSync(tmpPath, JSON.stringify(envelope), 'utf8');
    fs.renameSync(tmpPath, SESSION_FILE()); // atomic on the same filesystem
  } catch (err) {
    console.error('[session] save failed:', err && err.message);
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveSessionNow();
  }, 400);
}

function flushSession() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (session) saveSessionNow();
}

function loadSession() {
  let restored = null;
  try {
    const raw = fs.readFileSync(SESSION_FILE(), 'utf8');
    const envelope = JSON.parse(raw);
    if (envelope && envelope._app === 'imuslim' && envelope._v === 1) {
      restored = normalizeSession(envelope.data);
    }
  } catch {
    restored = null; // missing or corrupt session: start clean, never crash
  }
  session = restored || normalizeSession(null);
  if (session.tabs.length === 0) createDefaultTab();
}

function createDefaultTab() {
  const record = {
    id: makeTabId(),
    kind: 'internal',
    target: 'dashboard',
    title: 'dashboard',
    state: 'live',
    pinned: false,
    createdAt: Date.now(),
    history: ['dashboard'],
    historyIndex: 0,
    draft: undefined
  };
  session.tabs.push(record);
  session.activeId = record.id;
  return record;
}

function getTab(tabId) {
  if (typeof tabId !== 'string') return null;
  return session.tabs.find((t) => t.id === tabId) || null;
}

// ---------------------------------------------------------------------------
// Engine surfaces: one WebContentsView per live remote tab.
// views: tabId -> WebContentsView; liveMeta: tabId -> { lastActivated }.
// ---------------------------------------------------------------------------
const views = new Map();
const liveMeta = new Map();
let win = null;
let attachedViewId = null;
let viewport = null; // { x, y, width, height } requested by the UI; null = full window

function sendToWindow(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function broadcastTabs() {
  sendToWindow('shell-tabs-updated', sessionSnapshot());
  scheduleSave();
}

function evictLRU(exceptTabId) {
  let victim = null;
  let oldest = Infinity;
  for (const [tabId, meta] of liveMeta) {
    if (tabId === exceptTabId || tabId === session.activeId) continue;
    if (meta.lastActivated < oldest) {
      oldest = meta.lastActivated;
      victim = tabId;
    }
  }
  if (victim) suspendTab(victim);
}

function currentUrlOf(tabId) {
  const view = views.get(tabId);
  if (view && !view.webContents.isDestroyed()) {
    const url = view.webContents.getURL();
    if (url && !url.startsWith('chrome-error://')) return url;
  }
  const rec = getTab(tabId);
  return rec ? (rec.history[rec.historyIndex] ?? rec.target) : '';
}

function ensureLive(tabId) {
  const rec = getTab(tabId);
  if (!rec || rec.kind !== 'remote') return null;
  let view = views.get(tabId);
  if (!view) {
    while (views.size >= Math.max(1, session.liveBudget)) evictLRU(tabId);
    view = createView(tabId, rec);
    views.set(tabId, view);
  }
  liveMeta.set(tabId, { lastActivated: Date.now() });
  rec.state = 'live';
  return view;
}

function applyViewport(view) {
  if (!win || !view) return;
  const content = win.getContentBounds();
  const b = viewport
    ? {
        x: Math.max(0, Math.min(viewport.x, content.width)),
        y: Math.max(0, Math.min(viewport.y, content.height)),
        width: Math.max(1, Math.min(viewport.width, content.width)),
        height: Math.max(1, Math.min(viewport.height, content.height))
      }
    : { x: 0, y: 0, width: content.width, height: content.height };
  view.setBounds(b);
}

function createView(tabId, rec) {
  const view = new WebContentsView({
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true, // suspended-background pages cost CPU only when shown
      spellcheck: false,
      session: electronSession.defaultSession // persistable profile (cookies/cache in userData)
    }
  });
  view.setBackgroundColor('#ffffff');
  wireView(tabId, view);
  view.webContents.loadURL(rec.history[rec.historyIndex] ?? rec.target);
  return view;
}

function wireView(tabId, view) {
  const wc = view.webContents;

  wc.on('did-navigate', (_e, url) => {
    const rec = getTab(tabId);
    if (!rec || rec.kind !== 'remote') return;
    if (rec.history[rec.historyIndex] !== url) {
      rec.history = rec.history.slice(0, rec.historyIndex + 1);
      rec.history.push(url);
      rec.history = rec.history.slice(-MAX_HISTORY);
      rec.historyIndex = rec.history.length - 1;
      rec.target = url;
    }
    sendToWindow('shell-url-updated', { tabId, url });
    scheduleSave();
  });

  wc.on('did-navigate-in-page', (_e, url, isMainFrame) => {
    if (!isMainFrame) return;
    const rec = getTab(tabId);
    if (!rec || rec.kind !== 'remote') return;
    rec.history[rec.historyIndex] = url;
    rec.target = url;
    sendToWindow('shell-url-updated', { tabId, url });
    scheduleSave();
  });

  wc.on('page-title-updated', (_e, title) => {
    const rec = getTab(tabId);
    if (!rec) return;
    rec.title = sanitizeTitle(title) || rec.title;
    sendToWindow('shell-title-updated', { tabId, title: rec.title });
    scheduleSave();
  });

  // https-only engine surfaces: page-initiated http is upgraded, other schemes denied.
  wc.on('will-navigate', (e, url) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      e.preventDefault();
      return;
    }
    if (parsed.protocol === 'http:') {
      e.preventDefault();
      wc.loadURL('https://' + url.slice(7));
      return;
    }
    if (parsed.protocol !== 'https:') e.preventDefault();
  });

  // Popups never become engine surfaces (one foreground view per tab); http(s)
  // goes to the OS handler, everything else is denied.
  wc.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  wc.on('render-process-gone', (_e, details) => {
    if (details.reason === 'clean-exit') return;
    destroyView(tabId);
    const rec = getTab(tabId);
    if (rec) rec.state = 'suspended';
    broadcastTabs();
  });

  wc.on('destroyed', () => {
    if (views.get(tabId) === view) views.delete(tabId);
    liveMeta.delete(tabId);
    if (attachedViewId === tabId) attachedViewId = null;
  });

  wc.on('context-menu', (_e, params) => showContextMenu(wc, params));
  gateDevtools(wc);
}

function isHttpUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function attachView(tabId) {
  const view = ensureLive(tabId);
  if (!view || !win) return;
  if (attachedViewId !== tabId) {
    detachActiveView();
    win.contentView.addChildView(view);
    attachedViewId = tabId;
  }
  applyViewport(view);
}

function detachActiveView() {
  if (win && attachedViewId) {
    const view = views.get(attachedViewId);
    if (view) {
      try {
        win.contentView.removeChildView(view);
      } catch {
        /* already detached */
      }
    }
  }
  attachedViewId = null;
}

function destroyView(tabId) {
  const view = views.get(tabId);
  if (!view) return;
  views.delete(tabId);
  liveMeta.delete(tabId);
  if (attachedViewId === tabId && win) {
    try {
      win.contentView.removeChildView(view);
    } catch {
      /* already detached */
    }
    attachedViewId = null;
  }
  try {
    if (!view.webContents.isDestroyed()) view.webContents.close();
  } catch {
    /* already gone */
  }
}

// ---------------------------------------------------------------------------
// Tab commands (also the IPC handlers' bodies).
// ---------------------------------------------------------------------------
function activateTab(tabId) {
  const rec = getTab(tabId);
  if (!rec) throw new Error('unknown tab: ' + tabId);
  session.activeId = rec.id;
  if (rec.kind === 'remote') {
    attachView(rec.id);
    sendToWindow('shell-url-updated', { tabId: rec.id, url: currentUrlOf(rec.id) });
  } else {
    detachActiveView();
  }
  rec.state = 'live';
  broadcastTabs();
  return rec;
}

function closeTab(tabId) {
  const rec = getTab(tabId);
  if (!rec) throw new Error('unknown tab: ' + tabId);
  const index = session.tabs.findIndex((t) => t.id === tabId);
  destroyView(tabId);
  session.tabs.splice(index, 1);
  const closed = { ...rec, history: [...rec.history] };
  session.closedStack.push(closed);
  session.closedStack = session.closedStack.slice(-CLOSED_STACK_MAX);
  if (session.activeId === tabId) {
    const next = session.tabs[index] || session.tabs[index - 1];
    if (next) {
      activateTab(next.id);
    } else {
      createDefaultTab();
    }
  }
  broadcastTabs();
  return rec;
}

function navigateTab(tabId, url) {
  const target = sanitizeTarget(url);
  if (target === null) throw new Error('invalid target');
  const rec = getTab(tabId) || getTab(session.activeId);
  if (!rec) throw new Error('no tab to navigate');
  // An internal tab pointed at a URL becomes a remote tab (omnibox behavior).
  if (rec.kind === 'internal' && !isRouteId(target)) rec.kind = 'remote';
  rec.history = rec.history.slice(0, rec.historyIndex + 1);
  rec.history.push(target);
  rec.history = rec.history.slice(-MAX_HISTORY);
  rec.historyIndex = rec.history.length - 1;
  rec.target = target;
  if (rec.kind === 'internal') {
    rec.title = tabTitle(rec);
    rec.state = 'live';
  } else {
    const view = views.get(rec.id);
    if (view && !view.webContents.isDestroyed()) {
      rec.state = 'live';
      view.webContents.loadURL(target);
    } else {
      rec.state = 'suspended'; // loads lazily on next activation
    }
    if (session.activeId === rec.id) {
      attachView(rec.id);
      sendToWindow('shell-url-updated', { tabId: rec.id, url: target });
    }
  }
  broadcastTabs();
  return rec;
}

function goHistory(tabId, delta) {
  const rec = getTab(tabId) || getTab(session.activeId);
  if (!rec) throw new Error('no tab');
  const index = rec.historyIndex + delta;
  if (index < 0 || index >= rec.history.length) return rec;
  rec.historyIndex = index;
  rec.target = rec.history[index];
  if (rec.kind === 'remote') {
    const view = views.get(rec.id);
    if (view && !view.webContents.isDestroyed()) {
      view.webContents.loadURL(rec.target);
      if (session.activeId === rec.id) sendToWindow('shell-url-updated', { tabId: rec.id, url: rec.target });
    }
  }
  broadcastTabs();
  return rec;
}

function reloadTab(tabId) {
  const rec = getTab(tabId) || getTab(session.activeId);
  if (!rec || rec.kind !== 'remote') return rec;
  const view = views.get(rec.id);
  if (view && !view.webContents.isDestroyed()) view.webContents.reload();
  return rec; // suspended remote tabs load on next activation instead
}

function suspendTab(tabId) {
  const rec = getTab(tabId);
  if (!rec) return null;
  destroyView(tabId);
  rec.state = 'suspended'; // an O(KB) record, never a live engine surface
  broadcastTabs();
  return rec;
}

function restoreClosedTab() {
  const record = session.closedStack.pop();
  if (!record) return null;
  if (session.tabs.length >= MAX_TABS) {
    session.closedStack.push(record); // nowhere to restore into: keep it undoable
    throw new Error('tab limit reached');
  }
  record.id = makeTabId(); // fresh id: the old one may collide with a live tab
  record.state = 'suspended';
  record.pinned = false;
  session.tabs.push(record);
  activateTab(record.id);
  return record;
}

function setViewportBounds(bounds) {
  if (typeof bounds !== 'object' || bounds === null) {
    viewport = null;
    return;
  }
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
  viewport = { x: num(bounds.x), y: num(bounds.y), width: num(bounds.width), height: num(bounds.height) };
  if (attachedViewId) applyViewport(views.get(attachedViewId));
}

// ---------------------------------------------------------------------------
// Minimal copy/paste context menu (no devtools in production).
// ---------------------------------------------------------------------------
function showContextMenu(wc, params) {
  const items = [];
  if (params.linkURL) items.push({ role: 'copyLink', label: 'Copy Link Address' });
  if (params.mediaType === 'image' && params.hasImageContents) items.push({ role: 'copyImage', label: 'Copy Image' });
  if (params.selectionText && params.selectionText.length > 0 && !params.isEditable) {
    items.push({ role: 'copy', label: 'Copy' });
  }
  if (params.isEditable) {
    if (params.editFlags.canCut) items.push({ role: 'cut', label: 'Cut' });
    if (params.editFlags.canCopy) items.push({ role: 'copy', label: 'Copy' });
    if (params.editFlags.canPaste) items.push({ role: 'paste', label: 'Paste' });
    items.push({ role: 'selectAll', label: 'Select All' });
  }
  if (items.length === 0) return; // nothing actionable: no menu at all
  if (DEV) items.push({ type: 'sep' }, { role: 'toggleDevTools', label: 'Inspect Element' });
  Menu.buildFromTemplate(items).popup({ window: win });
}

/** F12 / Ctrl+Shift+I open devtools only with IMUSLIM_DEV=1. */
function gateDevtools(wc) {
  wc.on('before-input-event', (e, input) => {
    const isF12 = input.type === 'keyDown' && input.key === 'F12';
    const isCtrlShiftI = input.type === 'keyDown' && input.control && input.shift && (input.key === 'I' || input.key === 'i');
    if (!isF12 && !isCtrlShiftI) return;
    e.preventDefault();
    if (DEV && !wc.isDestroyed()) wc.toggleDevTools();
  });
}

// ---------------------------------------------------------------------------
// IPC: the ShellBridge + tab-strip plumbing the preload exposes.
// ---------------------------------------------------------------------------
function registerIpc() {
  ipcMain.handle('shell-tabs:list', () => sessionSnapshot());

  ipcMain.handle('shell-tabs:create', (_e, spec) => {
    const kind = typeof spec === 'object' && spec !== null ? spec.kind : undefined;
    const rawTarget = typeof spec === 'object' && spec !== null ? spec.target : undefined;
    const pinned = typeof spec === 'object' && spec !== null && spec.pinned === true;
    let record;
    if (kind === 'remote' || (kind === undefined && !isRouteId(String(rawTarget ?? '')))) {
      const target = sanitizeTarget(rawTarget);
      if (target === null || !/^https:\/\//i.test(target)) throw new Error('remote tab needs an https target');
      record = {
        id: makeTabId(),
        kind: 'remote',
        target,
        title: tabTitle({ kind: 'remote', target }),
        state: 'suspended',
        pinned,
        createdAt: Date.now(),
        history: [target],
        historyIndex: 0,
        draft: undefined
      };
    } else {
      const target = isRouteId(String(rawTarget ?? '')) ? String(rawTarget) : 'dashboard';
      record = {
        id: makeTabId(),
        kind: 'internal',
        target,
        title: target,
        state: 'suspended',
        pinned,
        createdAt: Date.now(),
        history: [target],
        historyIndex: 0,
        draft: undefined
      };
    }
    if (session.tabs.length >= MAX_TABS) throw new Error('tab limit reached (200)');
    session.tabs.push(record);
    broadcastTabs();
    return { session: sessionSnapshot(), record };
  });

  ipcMain.handle('shell-tabs:activate', (_e, payload) => {
    const rec = activateTab(typeof payload === 'object' && payload !== null ? payload.tabId : payload);
    return { session: sessionSnapshot(), record: rec };
  });

  ipcMain.handle('shell-tabs:close', (_e, payload) => {
    const rec = closeTab(typeof payload === 'object' && payload !== null ? payload.tabId : payload);
    return { session: sessionSnapshot(), record: rec };
  });

  ipcMain.handle('shell-tabs:navigate', (_e, payload) => {
    const p = typeof payload === 'object' && payload !== null ? payload : {};
    const rec = navigateTab(p.tabId || null, p.url);
    return { session: sessionSnapshot(), record: rec };
  });

  ipcMain.handle('shell-tabs:back', (_e, payload) => {
    const p = typeof payload === 'object' && payload !== null ? payload : {};
    const rec = goHistory(p.tabId || null, -1);
    return { session: sessionSnapshot(), record: rec };
  });

  ipcMain.handle('shell-tabs:forward', (_e, payload) => {
    const p = typeof payload === 'object' && payload !== null ? payload : {};
    const rec = goHistory(p.tabId || null, 1);
    return { session: sessionSnapshot(), record: rec };
  });

  ipcMain.handle('shell-tabs:reload', (_e, payload) => {
    const p = typeof payload === 'object' && payload !== null ? payload : {};
    const rec = reloadTab(p.tabId || null);
    return { session: sessionSnapshot(), record: rec };
  });

  ipcMain.handle('shell-tabs:suspend', (_e, payload) => {
    const rec = suspendTab(typeof payload === 'object' && payload !== null ? payload.tabId : payload);
    return { session: sessionSnapshot(), record: rec };
  });

  ipcMain.handle('shell-tabs:restore', () => {
    const rec = restoreClosedTab();
    return { session: sessionSnapshot(), record: rec };
  });

  ipcMain.handle('shell-tabs:set-viewport', (_e, bounds) => {
    setViewportBounds(bounds);
    return { session: sessionSnapshot(), record: null };
  });

  // ShellBridge.requestPermission: OS-level dialog, never silent.
  ipcMain.handle('shell-request-permission', async (_e, payload) => {
    const kind = sanitizeTitle(typeof payload === 'object' && payload !== null ? payload.kind : '');
    const reason = sanitizeTitle(typeof payload === 'object' && payload !== null ? payload.reason : '');
    if (!kind) return 'denied';
    try {
      const r = await dialog.showMessageBox(win, {
        type: 'question',
        title: 'Permission request',
        message: 'Allow "' + kind + '"?',
        detail: reason ? reason.slice(0, 500) : 'The app is asking for this engine permission.',
        buttons: ['Deny', 'Grant'],
        defaultId: 1,
        cancelId: 0,
        noLink: true
      });
      return r.response === 1 ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  });

  // ShellBridge.openExternal: http/https validated here, in the main process.
  ipcMain.handle('shell-open-external', (_e, url) => {
    if (!isHttpUrl(String(url ?? ''))) throw new Error('only http/https URLs leave the shell');
    shell.openExternal(String(url)).catch(() => {});
    return true;
  });

  // ShellBridge.clipPage: selection + title + url of the active engine surface.
  ipcMain.handle('shell-clip-page', async () => {
    const rec = getTab(session.activeId);
    if (!rec || rec.kind !== 'remote') return null;
    const view = views.get(rec.id);
    if (!view || view.webContents.isDestroyed()) return null;
    try {
      const wc = view.webContents;
      const text = await wc.executeJavaScript(
        '(function(){ try { var s = window.getSelection(); return s ? String(s) : ""; } catch (e) { return ""; } })()',
        true
      );
      return {
        title: sanitizeTitle(wc.getTitle()) || rec.title,
        url: String(wc.getURL() || rec.target),
        text: String(text ?? '').slice(0, DRAFT_MAX)
      };
    } catch {
      return null;
    }
  });

  // ShellBridge.notify: engine-native notification; honest false when declined.
  ipcMain.handle('shell-notify', (_e, payload) => {
    const p = typeof payload === 'object' && payload !== null ? payload : {};
    if (!Notification.isSupported()) return false;
    try {
      const n = new Notification({
        title: sanitizeTitle(p.title).slice(0, 120) || 'IMuslim Browser',
        body: sanitizeTitle(p.body).slice(0, 500)
      });
      n.show();
      return true;
    } catch {
      return false;
    }
  });
}

// Chromium permission requests from remote pages map to the same honest dialog.
function registerPermissionHandlers() {
  const KIND_MAP = { notifications: 'notifications', geolocation: 'location', media: 'camera' };
  electronSession.defaultSession.setPermissionRequestHandler(async (_wc, permission, cb) => {
    const kind = KIND_MAP[permission];
    if (!kind) {
      cb(false);
      return;
    }
    try {
      const r = await dialog.showMessageBox(win, {
        type: 'question',
        title: 'Permission request',
        message: 'Allow "' + kind + '" for this page?',
        detail: 'Requested by the page through the engine.',
        buttons: ['Deny', 'Grant'],
        defaultId: 1,
        cancelId: 0,
        noLink: true
      });
      cb(r.response === 1);
    } catch {
      cb(false);
    }
  });
  electronSession.defaultSession.setPermissionCheckHandler(() => false);
}

// ---------------------------------------------------------------------------
// Window + lifecycle.
// ---------------------------------------------------------------------------
function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 480,
    minHeight: 480,
    show: false,
    title: 'IMuslim Browser',
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true,
      spellcheck: false
    }
  });

  Menu.setApplicationMenu(null); // no menu, no default accelerators, no devtools entry

  const uiIndex = app.isPackaged
    ? path.join(process.resourcesPath, 'dist', 'index.html')
    : path.join(__dirname, 'dist', 'index.html');
  win.loadFile(uiIndex);

  win.once('ready-to-show', () => win.show());
  win.on('resize', () => {
    if (attachedViewId) applyViewport(views.get(attachedViewId));
  });
  win.on('closed', () => {
    win = null;
  });

  // The bundled app IS the UI: the shell window never navigates away, and no
  // webview may attach to it. Remote content lives only in WebContentsViews.
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  win.webContents.on('context-menu', (_e, params) => showContextMenu(win.webContents, params));
  gateDevtools(win.webContents);
}

function bootstrap() {
  loadSession();
  registerIpc();
  registerPermissionHandlers();
  createWindow();
  console.log('[shell] ready: ui=' + (app.isPackaged ? 'resources/dist' : 'local dist') + ' tabs=' + session.tabs.length);

  if (SMOKE) {
    setTimeout(() => {
      flushSession(); // exercises the atomic session write before exiting
      console.log('SMOKE_OK');
      app.exit(0);
    }, 3000);
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(bootstrap).catch((err) => {
    console.error('[shell] fatal:', err);
    app.exit(1);
  });
}

app.on('window-all-closed', () => {
  flushSession();
  app.quit();
});

app.on('before-quit', flushSession);
