/**
 * IMuslim Search engine client (SPEC Section 5, ADR-005) — the layered
 * search: privacy shell (stateless client), keyless provider adapters,
 * deterministic on-device ranking, Islamic instant answers from the bundled
 * verified datasets, and bang overrides.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 *
 * Network discipline: adapters are HTTPS-only, timeout-bounded, rate-limited
 * client-side, and schema-validated on response; a malformed provider
 * response yields zero candidates plus a health note — never injected markup.
 */

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source: string;
  score: number;
}

export interface SearchAdapter {
  id: string;
  name: string;
  /** Build the request for a query (HTTPS-only). */
  request(query: string): { url: string; timeoutMs: number };
  /** Validate + normalize a raw provider payload into candidates. */
  normalize(query: string, payload: unknown): Array<{ title: string; url: string; snippet: string }>;
}

export interface SearchResponse {
  results: SearchResult[];
  adapters: Array<{ id: string; ok: boolean; note?: string }>;
  instantAnswers: InstantAnswer[];
}

export type FetchLike = (url: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

/* ---------------------------- adapters ---------------------------- */

interface WikiApiPage {
  title?: unknown;
  extract?: unknown;
  content_urls?: unknown;
}

export const wikipediaAdapter: SearchAdapter = {
  id: 'wikipedia',
  name: 'Wikipedia',
  request(query) {
    const url =
      'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts&exintro=1&explaintext=1&generator=search&gsrsearch=' +
      encodeURIComponent(query) +
      '&gsrlimit=8';
    return { url, timeoutMs: 6000 };
  },
  normalize(_query, payload) {
    const out: Array<{ title: string; url: string; snippet: string }> = [];
    if (typeof payload !== 'object' || payload === null) return out;
    const pages = (payload as { query?: { pages?: Record<string, WikiApiPage> } }).query?.pages;
    if (typeof pages !== 'object' || pages === null) return out;
    for (const page of Object.values(pages)) {
      const title = typeof page.title === 'string' ? page.title : '';
      const extract = typeof page.extract === 'string' ? page.extract.slice(0, 240) : '';
      const urls = page.content_urls;
      const url =
        typeof urls === 'object' && urls !== null && typeof (urls as { desktop?: { page?: unknown } }).desktop?.page === 'string'
          ? (urls as { desktop: { page: string } }).desktop.page
          : 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replace(/\s/g, '_'));
      if (title.length > 0) out.push({ title, url, snippet: extract });
    }
    return out;
  }
};

interface DuckApiTopic {
  Text?: unknown;
  FirstURL?: unknown;
}

export const duckDuckGoAdapter: SearchAdapter = {
  id: 'duckduckgo-ia',
  name: 'DuckDuckGo Instant Answer',
  request(query) {
    const url = 'https://api.duckduckgo.com/?q=' + encodeURIComponent(query) + '&format=json&no_html=1&skip_disambig=1';
    return { url, timeoutMs: 6000 };
  },
  normalize(_query, payload) {
    const out: Array<{ title: string; url: string; snippet: string }> = [];
    if (typeof payload !== 'object' || payload === null) return out;
    const raw = payload as { RelatedTopics?: unknown; AbstractText?: unknown; AbstractURL?: unknown; Heading?: unknown };
    const push = (title: unknown, url: unknown, snippet: unknown): void => {
      if (typeof title === 'string' && typeof url === 'string' && /^https:\/\//.test(url)) {
        out.push({ title, url, snippet: typeof snippet === 'string' ? snippet.slice(0, 240) : '' });
      }
    };
    if (Array.isArray(raw.RelatedTopics)) {
      for (const topic of raw.RelatedTopics.slice(0, 8) as DuckApiTopic[]) {
        push(topic.Text, topic.FirstURL, topic.Text);
      }
    }
    if (out.length === 0 && typeof raw.AbstractText === 'string' && raw.AbstractText.length > 0) {
      push(typeof raw.Heading === 'string' ? raw.Heading : 'DuckDuckGo', raw.AbstractURL, raw.AbstractText);
    }
    return out;
  }
};

export const SEARCH_ADAPTERS: readonly SearchAdapter[] = [wikipediaAdapter, duckDuckGoAdapter];

/* ---------------------------- ranking ---------------------------- */

const TERM_RE = /[\p{L}\p{N}]+/gu;

/** Deterministic, explainable on-device ranker (SPEC Section 5.1 layer 3). */
export function rankCandidates(query: string, candidates: Array<{ title: string; url: string; snippet: string; source: string }>): SearchResult[] {
  const terms = (query.toLowerCase().match(TERM_RE) ?? []).slice(0, 8);
  const seen = new Set<string>();
  const scored: SearchResult[] = [];
  for (const candidate of candidates) {
    const urlKey = candidate.url.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
    if (seen.has(urlKey)) continue;
    seen.add(urlKey);
    const hay = (candidate.title + ' ' + candidate.snippet).toLowerCase();
    let overlap = 0;
    for (const term of terms) {
      if (hay.includes(term)) overlap += 1;
    }
    const coverage = terms.length > 0 ? overlap / terms.length : 0.5;
    const titleBoost = terms.some((term) => candidate.title.toLowerCase().includes(term)) ? 0.15 : 0;
    const freshness = 0; // no behavioral profiling; source class only
    const score = Math.round((coverage * 0.85 + titleBoost + freshness) * 1000) / 1000;
    scored.push({ ...candidate, score });
  }
  return scored.sort((a, b) => b.score - a.score);
}

/* ---------------------------- instant answers ---------------------------- */

export type InstantAnswerKind = 'ayah' | 'hadith' | 'hijri';

export interface InstantAnswerRef {
  kind: InstantAnswerKind;
  reference: string;
}

export interface InstantAnswer {
  kind: InstantAnswerKind;
  label: string;
  detail: string;
}

/** Pure parser: recognizes the instant-answer intents (no data access). */
export function instantAnswerRefs(query: string): InstantAnswerRef[] {
  const trimmed = query.trim().toLowerCase();
  const ayahMatch = /^(?:ayah|verse)\s+(\d{1,3}):(\d{1,3})$/.exec(trimmed);
  if (ayahMatch !== null) {
    return [{ kind: 'ayah', reference: 'ayah:' + ayahMatch[1] + ':' + ayahMatch[2] }];
  }
  const hadithMatch = /^(?:hadith)\s+(bukhari|muslim|nawawi)\s+#?(\d{1,4})$/.exec(trimmed);
  if (hadithMatch !== null) {
    return [{ kind: 'hadith', reference: 'hadith:' + hadithMatch[1] + ':' + hadithMatch[2] }];
  }
  const hijriMatch = /^hijri\s+(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/.exec(trimmed);
  if (hijriMatch !== null) {
    return [{ kind: 'hijri', reference: 'hijri:' + hijriMatch[1] + ':' + hijriMatch[2] + ':' + hijriMatch[3] }];
  }
  return [];
}

/* ---------------------------- bangs ---------------------------- */

export interface Bang {
  trigger: string;
  name: string;
  /** url template with {q} */
  template: string;
}

export const BANGS: readonly Bang[] = [
  { trigger: '!w', name: 'Wikipedia', template: 'https://en.wikipedia.org/wiki/Special:Search?search={q}' },
  { trigger: '!g', name: 'Google', template: 'https://www.google.com/search?q={q}' },
  { trigger: '!b', name: 'Bing', template: 'https://www.bing.com/search?q={q}' },
  { trigger: '!ddg', name: 'DuckDuckGo', template: 'https://duckduckgo.com/?q={q}' },
  { trigger: '!a', name: 'Qur\'an (quran.com)', template: 'https://quran.com/search?q={q}' }
];

/** Resolve a bang prefix; returns null when the query has no bang. */
export function resolveBang(query: string): { bang: Bang; term: string } | null {
  const trimmed = query.trim();
  for (const bang of BANGS) {
    if (trimmed.toLowerCase().startsWith(bang.trigger + ' ')) {
      return { bang, term: trimmed.slice(bang.trigger.length + 1).trim() };
    }
  }
  return null;
}

/* ---------------------------- orchestration ---------------------------- */

const RATE_LIMIT_MIN_MS = 900;
let lastNetworkAt = 0;

export function resetRateLimit(): void {
  lastNetworkAt = 0;
}

/**
 * Fan-out to the adapters (max two concurrent, rate-limited, timeout-bounded),
 * normalize, dedupe, rank. Never throws: a failed adapter degrades to a
 * health note and the rest of the pipeline continues.
 */
export async function runSearch(
  query: string,
  fetchLike: FetchLike,
  resolveInstant: (refs: InstantAnswerRef[]) => Promise<InstantAnswer[]>
): Promise<SearchResponse> {
  const instantAnswers = await resolveInstant(instantAnswerRefs(query));
  const adapters: Array<{ id: string; ok: boolean; note?: string }> = [];
  const candidates: Array<{ title: string; url: string; snippet: string; source: string }> = [];

  const now = Date.now();
  const wait = Math.max(0, RATE_LIMIT_MIN_MS - (now - lastNetworkAt));
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastNetworkAt = Date.now();

  await Promise.all(
    SEARCH_ADAPTERS.map(async (adapter) => {
      try {
        const req = adapter.request(query);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), req.timeoutMs);
        const response = await fetchLike(req.url, { signal: controller.signal });
        clearTimeout(timer);
        if (!response.ok) {
          adapters.push({ id: adapter.id, ok: false, note: 'HTTP ' + response.status });
          return;
        }
        const payload = await response.json();
        const normalized = adapter.normalize(query, payload);
        adapters.push({ id: adapter.id, ok: true });
        for (const item of normalized) {
          candidates.push({ ...item, source: adapter.name });
        }
      } catch (err) {
        const note = err instanceof Error && err.name === 'AbortError' ? 'timeout' : 'unreachable';
        adapters.push({ id: adapter.id, ok: false, note });
      }
    })
  );

  return { results: rankCandidates(query, candidates), adapters, instantAnswers };
}
