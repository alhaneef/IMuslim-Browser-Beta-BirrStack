/**
 * Dataset access layer with integrity enforcement (SPEC Section 6.9,
 * ARCHITECTURE Section 3.3, DATA_SOURCES Section 1):
 * - every file is verified against the SHA-256 recorded in data/manifest.json
 *   before it is parsed;
 * - a file whose hash mismatches is refused (never rendered);
 * - parsed datasets live in a byte-budgeted LRU cache so large collections
 *   load on demand without pinning the whole corpus in memory.
 */

export interface ManifestFile {
  path: string;
  sha256: string;
  bytes: number;
}

export interface ManifestDataset {
  id: string;
  source: string;
  license?: string;
  attribution?: string;
  fetchDate: string;
  files: ManifestFile[];
}

export interface Manifest {
  generatedAt: string;
  datasets: ManifestDataset[];
}

/** Resolves a data-relative path (e.g. "data/quran/001.json") to its raw text.
 *  The web build serves the public/ directory; the Rust core swaps in the
 *  bundled-asset resolver. */
export type ContentResolver = (path: string) => Promise<string>;

export const defaultResolver: ContentResolver = async (path) => {
  const response = await fetch(`/${path}`);
  if (!response.ok) {
    throw new Error(`data: ${path} HTTP ${response.status}`);
  }
  return response.text();
};

let resolver: ContentResolver = defaultResolver;

/** Test seam / native-runtime seam. */
export function setContentResolver(next: ContentResolver): void {
  resolver = next;
}

let manifestPromise: Promise<Manifest> | null = null;

export function loadManifest(): Promise<Manifest> {
  if (!manifestPromise) {
    manifestPromise = resolver('data/manifest.json').then((raw) => {
      const manifest = JSON.parse(raw) as Manifest;
      if (!Array.isArray(manifest.datasets) || !manifest.generatedAt) {
        throw new Error('data: malformed manifest');
      }
      return manifest;
    });
  }
  return manifestPromise;
}

/** Test seam: clear the cached manifest promise. */
export function resetManifestCache(): void {
  manifestPromise = null;
}

class LruCache {
  private entries = new Map<string, { value: unknown; bytes: number }>();
  private totalBytes = 0;

  constructor(private maxBytes: number) {}

  get(key: string): unknown | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    // refresh recency
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  put(key: string, value: unknown, bytes: number): void {
    while (this.totalBytes + bytes > this.maxBytes && this.entries.size > 0) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      this.totalBytes -= oldest?.bytes ?? 0;
    }
    if (bytes <= this.maxBytes) {
      this.entries.set(key, { value, bytes });
      this.totalBytes += bytes;
    }
  }

  get size(): number {
    return this.entries.size;
  }
}

const DEFAULT_CACHE_BUDGET_BYTES = 24 * 1024 * 1024;
let cache = new LruCache(DEFAULT_CACHE_BUDGET_BYTES);

/** Test seam: resize the dataset cache budget. */
export function setDataCacheBudget(bytes: number): void {
  cache = new LruCache(bytes);
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Load a dataset file with integrity verification and caching. */
export async function loadDataset<T>(relPath: string): Promise<T> {
  const cached = cache.get(relPath);
  if (cached !== undefined) return cached as T;

  const manifest = await loadManifest();
  const expected = manifest.datasets.flatMap((d) => d.files).find((f) => f.path === `data/${relPath}`);
  if (!expected) {
    throw new Error(`data: ${relPath} is not recorded in the manifest`);
  }
  const raw = await resolver(`data/${relPath}`);
  const hash = await sha256Hex(raw);
  if (hash !== expected.sha256) {
    throw new Error(`data: integrity check failed for ${relPath}`);
  }
  const parsed = JSON.parse(raw) as T;
  cache.put(relPath, parsed, expected.bytes);
  return parsed;
}

/* ------------------------- typed accessors ------------------------- */

export interface QuranAyah {
  n: number;
  t: string;
  en?: string;
  page: number;
  juz: number;
  sajda?: unknown;
}

export interface QuranSurah {
  n: number;
  name: string;
  en: string;
  enT?: string;
  rev: string;
  ayahs: QuranAyah[];
}

export interface QuranIndexEntry {
  n: number;
  name: string;
  en: string;
  enT?: string;
  rev: string;
  ayahs: number;
  pageStart: number;
  pageEnd: number;
}

export interface HadithEntry {
  /** The editions differ: Bukhari/Nawawi carry `an`, Muslim carries only `ref`. */
  n?: number;
  an?: number;
  ar: string;
  en?: string;
  ref: { book: number; hadith: number };
  grades: Array<{ name: string; grade: string }>;
}

export interface HadithCollection {
  name: string;
  sections: Record<string, string>;
  hadiths: HadithEntry[];
}

export interface AdhkarChapter {
  id: number;
  category: string;
  items: Array<{ id: number; text: string; repeat?: number }>;
}

export interface AdhkarDataset {
  source: string;
  reciter: string;
  chapters: AdhkarChapter[];
}

export function surahPath(surah: number): string {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
    throw new Error(`data: invalid surah number ${surah}`);
  }
  return `quran/${String(surah).padStart(3, '0')}.json`;
}

export async function loadQuranIndex(): Promise<QuranIndexEntry[]> {
  return loadDataset<QuranIndexEntry[]>('quran/index.json');
}

export async function loadSurah(surah: number): Promise<QuranSurah> {
  return loadDataset<QuranSurah>(surahPath(surah));
}

export async function loadHadithCollection(id: string): Promise<HadithCollection> {
  return loadDataset<HadithCollection>(`hadith/${id}.json`);
}

export async function loadAdhkar(): Promise<AdhkarDataset> {
  return loadDataset<AdhkarDataset>('adhkar/hisn-almuslim.json');
}
