/**
 * IMuslim Browser - internal hash router.
 * Internal apps render inside the shell webview; remote content never shares
 * this router (ARCHITECTURE Section 3.5).
 */

export const ROUTES = [
  'dashboard',
  'quran',
  'hadith',
  'adhkar',
  'salah',
  'khatm',
  'projects',
  'notes',
  'search',
  'calendar',
  'settings'
] as const;

export type RouteId = (typeof ROUTES)[number];

export function isRouteId(value: string): value is RouteId {
  return (ROUTES as readonly string[]).includes(value);
}

export function parseHash(hash: string): RouteId {
  const stripped = hash.replace(/^#\/?/, '').split(/[?#]/, 1)[0]?.trim() ?? '';
  return isRouteId(stripped) ? stripped : 'dashboard';
}

export function hashFor(route: RouteId): string {
  return `#/${route}`;
}

let listeners: Array<() => void> = [];

/** Subscribe to hash changes. Returns an unsubscribe function. */
export function onRouteChange(handler: () => void): () => void {
  listeners.push(handler);
  return () => {
    listeners = listeners.filter((l) => l !== handler);
  };
}

export function navigate(route: RouteId): void {
  if (typeof globalThis.location === 'undefined') return;
  globalThis.location.hash = hashFor(route);
}

export function currentRoute(): RouteId {
  if (typeof globalThis.location === 'undefined') return 'dashboard';
  return parseHash(globalThis.location.hash);
}

/** Installed in main.ts; forwards native hashchange events to subscribers. */
export function installRouter(): void {
  if (typeof globalThis.addEventListener === 'undefined') return;
  globalThis.addEventListener('hashchange', () => {
    for (const l of listeners) l();
  });
}
