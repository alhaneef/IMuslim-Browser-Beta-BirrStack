/**
 * Capability facade over the official BirrStack native bridge.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 *
 * SPEC Section 15.2: deny-by-default capability access. The allowlist below
 * is configured once at startup (immutable by contract) and every entry maps
 * to a validated command family in the native core (M13). On plain web the
 * bridge is simply not registered; invokeCapability degrades to null instead
 * of crashing, so every surface that calls a capability must handle the
 * degraded state (SPEC 3.4 graceful degradation).
 */
import {
  CapabilityDeniedError,
  configureNative,
  getPlatform,
  isCapabilityAllowed,
  isNativeConfigured,
  native,
  type Platform
} from 'birrstack-native';

/** Exact capability names (no wildcards — the bridge forbids them). */
export const CAPABILITIES = [
  'notify.desktop',
  'notify.adhkarReminder',
  'audio.playRecitation',
  'audio.pause',
  'audio.resume',
  'audio.stop',
  'storage.secureGet',
  'storage.secureSet',
  'storage.secureDelete',
  'salahMode.lockSurface',
  'salahMode.unlockSurface'
] as const;

export type Capability = (typeof CAPABILITIES)[number];

/**
 * Configure the official bridge allowlist exactly once per native session.
 * The allowlist is immutable by contract; after resetNative() (trusted
 * contexts and tests only) the facade re-configures on the next call.
 */
export function initCapabilities(): void {
  if (isNativeConfigured()) return;
  configureNative({ capabilities: [...CAPABILITIES] });
}

export function capabilityAllowed(capability: Capability): boolean {
  initCapabilities();
  return isCapabilityAllowed(capability);
}

export function currentPlatform(): Platform {
  return getPlatform();
}

export function nativeRuntimeReady(): boolean {
  initCapabilities();
  return isNativeConfigured();
}

/**
 * Invoke a capability through the official bridge. Returns null when no
 * native runtime is registered (plain web preview) or the capability is
 * denied; throws only on genuine bridge errors (validated arguments, runtime
 * failures) so failures stay loud and diagnosable.
 */
export async function invokeCapability<T = unknown>(
  capability: Capability,
  ...args: unknown[]
): Promise<T | null> {
  initCapabilities();
  try {
    return await native<T>(capability, ...args);
  } catch (err) {
    if (err instanceof CapabilityDeniedError) return null;
    if (err instanceof Error && err.message.includes('bridge not registered')) return null;
    throw err;
  }
}
