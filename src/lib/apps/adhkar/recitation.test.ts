import { describe, expect, it } from 'vitest';
import {
  loadRecitationManifest,
  playRecitation,
  recitationAvailable,
  resetRecitationEngine,
  setRecitationManifestLoader
} from './recitation';

describe('recitation engine (manifest-driven, SPEC 8.4)', () => {
  it('reports unavailability when no recitation pack is bundled', async () => {
    resetRecitationEngine();
    setRecitationManifestLoader(async () => null);
    expect(await recitationAvailable()).toBe(false);
    expect(await playRecitation('any')).toBeNull();
  });

  it('loads the manifest and exposes tracks when a pack is installed', async () => {
    resetRecitationEngine();
    setRecitationManifestLoader(async () => ({
      source: 'test pack',
      attribution: 'test',
      tracks: [{ id: 'morning', title: 'Morning adhkar', src: 'audio/morning.mp3' }]
    }));
    expect(await recitationAvailable()).toBe(true);
    const manifest = await loadRecitationManifest();
    expect(manifest?.tracks[0]?.id).toBe('morning');
  });

  it('returns null for unknown track ids even when a pack exists', async () => {
    resetRecitationEngine();
    setRecitationManifestLoader(async () => ({
      source: 'test pack',
      attribution: 'test',
      tracks: [{ id: 'morning', title: 'Morning adhkar', src: 'audio/morning.mp3' }]
    }));
    expect(await playRecitation('nonexistent')).toBeNull();
  });
});
