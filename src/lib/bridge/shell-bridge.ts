/**
 * ShellBridge — the single contract between the BirrStack web app and the
 * native shells (ENGINE-ARCHITECTURE.md §2). The Electron shell exposes it
 * through contextBridge as window.imuslimShell; the GeckoView shell injects
 * the same shape through its messaging channel. When neither is present the
 * web-alpha fallback is returned: every capability it cannot provide is an
 * honest null/false — never a fake.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import type { PermissionKind, PermissionState } from '../stores/settings-schema';

export interface PageClip {
  title: string;
  url: string;
  text: string;
}

export interface ShellBridge {
  /** Which shell is hosting the app right now. */
  readonly name: 'electron' | 'geckoview' | 'web';
  /** Load a URL in the engine surface (native shells; web-alpha no-op). */
  navigate(url: string): void;
  canGoBack(): boolean;
  canGoForward(): boolean;
  goBack(): void;
  goForward(): void;
  reload(): void;
  /** Subscribe to engine URL changes; returns an unsubscribe function. */
  onUrlChange(cb: (url: string) => void): () => void;
  /** Ask the OS/engine for a permission; persists to the ledger via the caller. */
  requestPermission(kind: PermissionKind, reason: string): Promise<PermissionState>;
  /** Open a URL with the OS handler (web alpha: a real new browser tab). */
  openExternal(url: string): void;
  /** Capture the foreground page for Notes/PM (native shells). */
  clipPage(): Promise<PageClip | null>;
  /** Engine-native notification; false when the platform declines it. */
  notify(title: string, body: string): Promise<boolean>;
}

/** The shape both shells inject as window.imuslimShell. */
export interface InjectedShell {
  readonly shellName: 'electron' | 'geckoview';
  navigate?(url: string): void;
  canGoBack?(): boolean;
  canGoForward?(): boolean;
  goBack?(): void;
  goForward?(): void;
  reload?(): void;
  onUrlChange?(cb: (url: string) => void): () => void;
  requestPermission?(kind: string, reason: string): Promise<string>;
  openExternal?(url: string): void;
  clipPage?(): Promise<{ title: string; url: string; text: string } | null>;
  notify?(title: string, body: string): Promise<boolean>;
}

function isInjectedShell(value: unknown): value is InjectedShell {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return v['shellName'] === 'electron' || v['shellName'] === 'geckoview';
}

type WindowLike = { imuslimShell?: unknown; open?(url: string, target?: string): unknown };

/** Compose the bridge over a detected injected shell, else the web fallback. */
export function detectBridge(win: WindowLike | undefined): ShellBridge {
  if (win && isInjectedShell(win.imuslimShell)) {
    const shell = win.imuslimShell;
    const hasNavigate = typeof shell.navigate === 'function';
    return {
      name: shell.shellName,
      navigate(url) {
        if (hasNavigate) shell.navigate!(url);
      },
      canGoBack: () => (typeof shell.canGoBack === 'function' ? shell.canGoBack!() : false),
      canGoForward: () => (typeof shell.canGoForward === 'function' ? shell.canGoForward!() : false),
      goBack() {
        shell.goBack?.();
      },
      goForward() {
        shell.goForward?.();
      },
      reload() {
        shell.reload?.();
      },
      onUrlChange(cb) {
        if (typeof shell.onUrlChange === 'function') return shell.onUrlChange!(cb);
        return () => {};
      },
      async requestPermission(kind, reason) {
        if (typeof shell.requestPermission !== 'function') return 'denied';
        const answer = await shell.requestPermission(kind, reason);
        return answer === 'granted' || answer === 'denied' || answer === 'prompt' ? answer : 'denied';
      },
      openExternal(url) {
        if (typeof shell.openExternal === 'function') shell.openExternal!(url);
      },
      async clipPage() {
        if (typeof shell.clipPage !== 'function') return null;
        const clip = await shell.clipPage();
        if (!clip) return null;
        return {
          title: typeof clip.title === 'string' ? clip.title : '',
          url: typeof clip.url === 'string' ? clip.url : '',
          text: typeof clip.text === 'string' ? clip.text : ''
        };
      },
      async notify(title, body) {
        if (typeof shell.notify !== 'function') return false;
        try {
          return (await shell.notify(title, body)) === true;
        } catch {
          return false;
        }
      }
    };
  }
  // Web alpha fallback: honest capabilities only.
  return {
    name: 'web',
    navigate() {
      /* no engine surface in the web alpha */
    },
    canGoBack: () => false,
    canGoForward: () => false,
    goBack() {},
    goForward() {},
    reload() {},
    onUrlChange() {
      return () => {};
    },
    async requestPermission() {
      return 'denied';
    },
    openExternal(url) {
      try {
        win?.open?.(url, '_blank');
      } catch {
        /* popup blocked: the caller surfaces the copyable URL instead */
      }
    },
    async clipPage() {
      return null;
    },
    async notify() {
      return false;
    }
  };
}

let current: ShellBridge | null = null;

/** The process-wide bridge; lazily detected against the real window. */
export function getShellBridge(): ShellBridge {
  if (current === null) {
    current = detectBridge(
      typeof window !== 'undefined' ? (window as unknown as WindowLike) : undefined
    );
  }
  return current;
}

/** Test seam: force a bridge instance. */
export function setShellBridge(bridge: ShellBridge | null): void {
  current = bridge;
}
