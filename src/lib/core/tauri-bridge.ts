/**
 * Tauri native bridge (M13): registers the official BirrStack NativeBridge
 * backed by Tauri invoke, mapping the capability allowlist to the validated
 * Rust command families (src-tauri/src/lib.rs). No-ops when running on plain
 * web — the facade degrades honestly.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { registerNativeBridge } from 'birrstack-native';

interface TauriInternals {
  invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function tauriInvoke(cmd: string, args?: Record<string, unknown>): Promise<unknown> {
  const internals = (window as unknown as { __TAURI_INTERNALS__: TauriInternals }).__TAURI_INTERNALS__;
  const invoke = internals.invoke;
  if (typeof invoke !== 'function') throw new Error('bridge: tauri invoke unavailable');
  return invoke(cmd, args);
}

/** Register the bridge when inside the native shell. Returns whether it did. */
export function registerTauriBridge(): boolean {
  if (!isTauriRuntime()) return false;
  registerNativeBridge({
    get: async <T,>(capability: string, ...args: unknown[]): Promise<T> => {
      switch (capability) {
        case 'notify.desktop':
        case 'notify.adhkarReminder': {
          const payload = (args[0] ?? {}) as { title?: string; body?: string };
          await tauriInvoke('notify_desktop', { title: payload.title ?? '', body: payload.body ?? '' });
          return true as T;
        }
        case 'storage.secureGet': {
          const key = String(args[0] ?? '');
          return (await tauriInvoke('secure_get', { key })) as T;
        }
        case 'storage.secureSet': {
          const payload = (args[0] ?? {}) as { key?: string; value?: string };
          await tauriInvoke('secure_set', { key: payload.key ?? '', value: payload.value ?? '' });
          return true as T;
        }
        case 'storage.secureDelete': {
          await tauriInvoke('secure_delete', { key: String(args[0] ?? '') });
          return true as T;
        }
        default:
          // audio.* and salahMode.* fall back to web implementations; the
          // native audio session lands with the engine milestone (ADR-002).
          throw new Error('bridge: capability has no native handler: ' + capability);
      }
    },
    perform: async () => undefined,
    on: () => () => {}
  });
  return true;
}
