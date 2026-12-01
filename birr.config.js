/**
 * IMuslim Browser — Birr topology class map (BINDING, BirrStack ADR-001/ADR-002 model).
 * BismiLLAH Ar-Rahman Ar-Raheem.
 *
 * public: 'A' (Qur'an surah pages + hadith collection pages, fully pre-rendered,
 *         fully offline, zero per-visit compute)
 * app:    'B' (browser shell, dashboard, apps — Live-Client Runtime)
 * server: [] (zero compute — all app logic on the client device; sacred corpus
 *         ships as static assets inside the bundle)
 */
export default {
  project: 'imuslim-browser',
  branch: 'main',
  topology: { public: 'A', app: 'B', server: [] },
};
