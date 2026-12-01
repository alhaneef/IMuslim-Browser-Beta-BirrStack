/**
 * Recitation audio engine (SPEC Section 8.4): continuous adhkar recitation
 * support, manifest-driven. BismiLLAH Ar-Rahman Ar-Raheem.
 *
 * Recitation audio ships as an optional pack (`data/recitation/manifest.json`
 * + audio files, subject to recitation licensing recorded in
 * docs/DATA_SOURCES.md). With no pack bundled the engine reports "not
 * installed" and every surface degrades honestly — no fake playback, no
 * silent dead controls. When the pack is present, playback runs through the
 * validated native audio capability where a native runtime is registered,
 * falling back to the platform audio element on plain web.
 */
import { invokeCapability } from '../../core/capabilities';
import { loadDataset } from '../../data/loader';

export interface RecitationTrack {
  id: string;
  /** chapter id from the adhkar corpus, when the track maps to a chapter */
  chapterId?: number;
  title: string;
  /** bundled audio file path relative to the app root */
  src: string;
}

export interface RecitationManifest {
  source: string;
  attribution: string;
  tracks: RecitationTrack[];
}

export interface RecitationHandle {
  pause(): void;
  resume(): void;
  stop(): void;
}

let manifestCache: Promise<RecitationManifest | null> | null = null;

/** Test seam: inject the manifest loader (fs resolver in tests). */
let manifestLoader: (() => Promise<RecitationManifest | null>) | null = null;

export function setRecitationManifestLoader(loader: () => Promise<RecitationManifest | null>): void {
  manifestLoader = loader;
  manifestCache = null;
}

async function defaultLoader(): Promise<RecitationManifest | null> {
  try {
    const manifest = await loadDataset<RecitationManifest>('recitation/manifest.json');
    if (!Array.isArray(manifest.tracks)) return null;
    return manifest;
  } catch {
    // No recitation pack bundled (or integrity failure): surface degrades honestly.
    return null;
  }
}

export async function loadRecitationManifest(): Promise<RecitationManifest | null> {
  if (manifestCache === null) {
    const loader = manifestLoader ?? defaultLoader;
    manifestCache = loader().catch(() => null);
  }
  return manifestCache;
}

export async function recitationAvailable(): Promise<boolean> {
  const manifest = await loadRecitationManifest();
  return manifest !== null && manifest.tracks.length > 0;
}

let currentAudio: HTMLAudioElement | null = null;
let currentTrackId: string | null = null;

function stopWebAudio(): void {
  if (currentAudio !== null) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      /* already released */
    }
    currentAudio = null;
    currentTrackId = null;
  }
}

/**
 * Play a track continuously (looped). Returns a handle; returns null when
 * no recitation pack is installed (callers surface the honest degraded state).
 */
export async function playRecitation(trackId: string): Promise<RecitationHandle | null> {
  const manifest = await loadRecitationManifest();
  if (manifest === null) return null;
  const track = manifest.tracks.find((t) => t.id === trackId);
  if (!track) return null;

  const nativeHandle = await invokeCapability<RecitationHandle>('audio.playRecitation', {
    src: track.src,
    loop: true
  });
  if (nativeHandle !== null) return nativeHandle;

  // Plain web fallback: platform audio element.
  stopWebAudio();
  try {
    const audio = new Audio(track.src);
    audio.loop = true;
    await audio.play();
    currentAudio = audio;
    currentTrackId = track.id;
    return {
      pause: () => audio.pause(),
      resume: () => {
        void audio.play();
      },
      stop: stopWebAudio
    };
  } catch {
    return null;
  }
}

export function stopRecitation(): void {
  stopWebAudio();
  void invokeCapability('audio.stop');
}

export function nowPlayingTrackId(): string | null {
  return currentTrackId;
}

/** Test seam: release engine state. */
export function resetRecitationEngine(): void {
  stopWebAudio();
  manifestCache = null;
  manifestLoader = null;
}
