/**
 * IMuslim Browser (BirrStack Edition) — preload bridge (sandboxed).
 *
 * Exposes exactly the InjectedShell shape of src/lib/bridge/shell-bridge.ts as
 * window.imuslimShell (shellName 'electron'), plus window.imuslimShellTabs —
 * the tab-strip IPC plumbing (create/activate/close/navigate/back/forward/
 * reload/suspend/restore + viewport + update events).
 *
 * canGoBack/canGoForward are synchronous per the contract, so the preload
 * keeps a mirror of the tab session (updated by every invoke response and by
 * the pushed 'shell-tabs-updated' event) and reads it synchronously.
 *
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Session mirror: { tabs, activeId, liveBudget, closedStack }
let cached = { tabs: [], activeId: null, liveBudget: 8, closedStack: [] };

const tabsListeners = new Set();   // (session) => void
const urlListeners = new Set();    // ({ tabId, url }) => void
const titleListeners = new Set();  // ({ tabId, title }) => void

function adoptSnapshot(snapshot) {
  if (snapshot && typeof snapshot === 'object' && Array.isArray(snapshot.tabs)) {
    cached = snapshot;
  }
  return snapshot;
}

function adoptResponse(response) {
  if (response && typeof response === 'object' && response.session) {
    adoptSnapshot(response.session);
  }
  return response;
}

async function invoke(channel, payload) {
  return adoptResponse(await ipcRenderer.invoke(channel, payload));
}

function activeRecord() {
  return cached.tabs.find((t) => t.id === cached.activeId) || null;
}

function emit(set, payload) {
  for (const cb of Array.from(set)) {
    try {
      cb(payload);
    } catch {
      /* a broken listener never breaks the shell */
    }
  }
}

ipcRenderer.on('shell-tabs-updated', (_e, snapshot) => {
  adoptSnapshot(snapshot);
  emit(tabsListeners, cached);
});

ipcRenderer.on('shell-url-updated', (_e, payload) => {
  if (payload && typeof payload === 'object') emit(urlListeners, { tabId: payload.tabId, url: payload.url });
});

ipcRenderer.on('shell-title-updated', (_e, payload) => {
  if (payload && typeof payload === 'object') emit(titleListeners, { tabId: payload.tabId, title: payload.title });
});

// Seed the synchronous mirror with the real session as fast as IPC allows.
ipcRenderer.invoke('shell-tabs:list').then(adoptSnapshot).catch(() => {});

function unsubscribeFrom(set, cb) {
  set.delete(cb);
}

function subscribe(set, cb) {
  if (typeof cb !== 'function') return () => {};
  set.add(cb);
  return () => unsubscribeFrom(set, cb);
}

function activeOrDefaultId(tabId) {
  return typeof tabId === 'string' && tabId.length > 0 ? tabId : null;
}

// ---------------------------------------------------------------------------
// ShellBridge — matches src/lib/bridge/shell-bridge.ts InjectedShell exactly.
// ---------------------------------------------------------------------------
contextBridge.exposeInMainWorld('imuslimShell', {
  shellName: 'electron',

  navigate(url) {
    return invoke('shell-tabs:navigate', { tabId: null, url: String(url ?? '') }).then(() => undefined);
  },

  canGoBack() {
    const rec = activeRecord();
    return !!(rec && rec.historyIndex > 0 && Array.isArray(rec.history));
  },

  canGoForward() {
    const rec = activeRecord();
    return !!(rec && Array.isArray(rec.history) && rec.historyIndex < rec.history.length - 1);
  },

  goBack() {
    return invoke('shell-tabs:back', { tabId: null }).then(() => undefined);
  },

  goForward() {
    return invoke('shell-tabs:forward', { tabId: null }).then(() => undefined);
  },

  reload() {
    return invoke('shell-tabs:reload', { tabId: null }).then(() => undefined);
  },

  /** Subscribe to engine URL changes (active tab only); returns unsubscribe. */
  onUrlChange(cb) {
    if (typeof cb !== 'function') return () => {};
    const wrapped = (payload) => {
      if (payload.tabId === cached.activeId) cb(payload.url);
    };
    urlListeners.add(wrapped);
    return () => unsubscribeFrom(urlListeners, wrapped);
  },

  /** Dialog in the main process; resolves 'granted' | 'denied'. */
  requestPermission(kind, reason) {
    return ipcRenderer
      .invoke('shell-request-permission', { kind: String(kind ?? ''), reason: String(reason ?? '') })
      .then((state) => (state === 'granted' ? 'granted' : 'denied'))
      .catch(() => 'denied');
  },

  /** http/https validated main-side before shell.openExternal. */
  openExternal(url) {
    invoke('shell-open-external', String(url ?? '')).catch(() => {});
  },

  /** Selection + title + url of the active engine surface; null when absent. */
  async clipPage() {
    const clip = await ipcRenderer.invoke('shell-clip-page');
    if (!clip || typeof clip !== 'object') return null;
    return {
      title: typeof clip.title === 'string' ? clip.title : '',
      url: typeof clip.url === 'string' ? clip.url : '',
      text: typeof clip.text === 'string' ? clip.text : ''
    };
  },

  /** Engine-native notification; false when the platform declines it. */
  async notify(title, body) {
    try {
      return (await ipcRenderer.invoke('shell-notify', { title: String(title ?? ''), body: String(body ?? '') })) === true;
    } catch {
      return false;
    }
  }
});

// ---------------------------------------------------------------------------
// Tab-strip plumbing (window.imuslimShellTabs).
// All commands resolve with { session, record|null } so the strip stays in
// sync without polling; onTabsUpdated pushes the same snapshot.
// ---------------------------------------------------------------------------
contextBridge.exposeInMainWorld('imuslimShellTabs', {
  list() {
    return invoke('shell-tabs:list').then((snapshot) => snapshot ?? cached);
  },

  create(spec) {
    const s = typeof spec === 'object' && spec !== null ? spec : {};
    return invoke('shell-tabs:create', {
      kind: s.kind === 'remote' || s.kind === 'internal' ? s.kind : undefined,
      target: s.target === undefined ? undefined : String(s.target),
      pinned: s.pinned === true
    });
  },

  activate(tabId) {
    return invoke('shell-tabs:activate', { tabId: String(tabId ?? '') });
  },

  close(tabId) {
    return invoke('shell-tabs:close', { tabId: String(tabId ?? '') });
  },

  navigate(tabId, url) {
    return invoke('shell-tabs:navigate', { tabId: activeOrDefaultId(tabId), url: String(url ?? '') });
  },

  back(tabId) {
    return invoke('shell-tabs:back', { tabId: activeOrDefaultId(tabId) });
  },

  forward(tabId) {
    return invoke('shell-tabs:forward', { tabId: activeOrDefaultId(tabId) });
  },

  reload(tabId) {
    return invoke('shell-tabs:reload', { tabId: activeOrDefaultId(tabId) });
  },

  suspend(tabId) {
    return invoke('shell-tabs:suspend', { tabId: String(tabId ?? '') });
  },

  /** Undo close: pops the closed stack and activates the restored tab. */
  restore() {
    return invoke('shell-tabs:restore');
  },

  /** Content-area bounds (x, y, width, height) for the engine surface. */
  setViewport(bounds) {
    const b = typeof bounds === 'object' && bounds !== null ? bounds : null;
    if (b === null) return invoke('shell-tabs:set-viewport', null);
    return invoke('shell-tabs:set-viewport', {
      x: Number(b.x) || 0,
      y: Number(b.y) || 0,
      width: Number(b.width) || 0,
      height: Number(b.height) || 0
    });
  },

  onTabsUpdated(cb) {
    return subscribe(tabsListeners, cb);
  },

  /** Every engine URL change, any tab ({ tabId, url }). */
  onUrlUpdated(cb) {
    return subscribe(urlListeners, cb);
  },

  /** Every page title change, any tab ({ tabId, title }). */
  onTitleUpdated(cb) {
    return subscribe(titleListeners, cb);
  }
});
