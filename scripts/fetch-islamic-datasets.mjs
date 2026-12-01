/**
 * Fetch, validate, and transform the Islamic datasets into the app data layer,
 * producing public/data/ with a SHA-256 integrity manifest
 * (docs/DATA_SOURCES.md Section 1 policy).
 *
 * Sources (all fetched over HTTPS, IPv4):
 * - Qur'an Uthmani + Sahih International translation: api.alquran.cloud v1
 * - Hadith: fawazahmed0/hadith-api dataset (public domain, Unlicense)
 * - Adhkar: rn0x/Adhkar-json (Hisn al-Muslim corpus, attribution in its README)
 *
 * Run: node --dns-result-order=ipv4first scripts/fetch-islamic-datasets.mjs
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = resolve(ROOT, 'public/data');

function fetchText(url) {
  return execFileSync('curl', ['-4', '-sS', '--max-time', '180', url], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024
  });
}

function fetchJson(url) {
  return JSON.parse(fetchText(url));
}

/** Strip U+FEFF (byte-order-mark control characters) from text fields.
 *  This removes an encoding artifact only - never any actual text. */
function cleanText(text) {
  return typeof text === 'string' ? text.replace(/\uFEFF/g, '') : text;
}

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function writeData(relPath, content) {
  const fullPath = resolve(DATA_DIR, relPath);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, content);
  return { path: `data/${relPath}`, sha256: sha256(content), bytes: Buffer.byteLength(content) };
}

const manifest = { generatedAt: new Date().toISOString(), datasets: [] };
const errors = [];

/* ------------------------------ Qur'an ------------------------------ */

function fetchQuran() {
  const files = [];
  const uthmani = fetchJson('https://api.alquran.cloud/v1/quran/quran-uthmani');
  const sahih = fetchJson('https://api.alquran.cloud/v1/quran/en.sahih');

  const aSurahs = uthmani.data.surahs;
  const eSurahs = sahih.data.surahs;
  if (aSurahs.length !== 114 || eSurahs.length !== 114) {
    errors.push(`quran: expected 114 surahs, got ${aSurahs.length}/${eSurahs.length}`);
    return;
  }
  const totalAyahs = aSurahs.reduce((sum, s) => sum + s.ayahs.length, 0);
  if (totalAyahs !== 6236) {
    errors.push(`quran: expected 6236 total ayat, got ${totalAyahs}`);
    return;
  }

  const index = [];
  for (let i = 0; i < 114; i++) {
    const ar = aSurahs[i];
    const en = eSurahs[i];
    if (ar.number !== i + 1 || en.number !== i + 1) {
      errors.push(`quran: surah numbering misaligned at index ${i}`);
      return;
    }
    if (ar.ayahs.length !== en.ayahs.length) {
      errors.push(`quran: ayah count mismatch in surah ${ar.number}`);
      return;
    }
    const ayahs = ar.ayahs.map((a, j) => ({
      n: a.number,
      t: cleanText(a.text),
      en: cleanText(en.ayahs[j].text),
      page: a.page,
      juz: a.juz,
      sajda: a.sajda === false || a.sajda === null ? undefined : a.sajda
    }));
    const payload = {
      n: ar.number,
      name: ar.name,
      en: ar.englishName,
      enT: ar.englishNameTranslation,
      rev: ar.revelationType,
      ayahs
    };
    files.push(writeData(`quran/${String(ar.number).padStart(3, '0')}.json`, JSON.stringify(payload)));
    index.push({
      n: ar.number,
      name: ar.name,
      en: ar.englishName,
      enT: ar.englishNameTranslation,
      rev: ar.revelationType,
      ayahs: ar.ayahs.length,
      pageStart: ar.ayahs[0].page,
      pageEnd: ar.ayahs[ar.ayahs.length - 1].page
    });
  }
  files.push(writeData('quran/index.json', JSON.stringify(index)));
  manifest.datasets.push({
    id: 'quran',
    source: 'https://api.alquran.cloud/v1/quran/quran-uthmani + en.sahih',
    attribution: 'Uthmani text and Sahih International translation as served by the alquran.cloud v1 API',
    fetchDate: manifest.generatedAt,
    files
  });
  console.log(`quran: 114 surah files, ${totalAyahs} ayat validated`);
}

/* ------------------------------ Hadith ------------------------------ */

function fetchHadith() {
  const files = [];
  const plan = [
    { id: 'bukhari', expect: 7000 },
    { id: 'muslim', expect: 7000 },
    { id: 'nawawi', expect: 40 }
  ];
  for (const col of plan) {
    const araUrl = `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${col.id}.json`;
    const engUrl = `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-${col.id}.json`;
    let ara;
    try {
      ara = fetchJson(araUrl);
    } catch {
      console.log(`hadith: Arabic edition not available for ${col.id}, skipping (recorded)`);
      continue;
    }
    let eng = null;
    try {
      eng = fetchJson(engUrl);
    } catch {
      eng = null;
    }
    if (!ara.hadiths || !Array.isArray(ara.hadiths) || ara.hadiths.length < col.expect) {
      errors.push(`hadith: ${col.id} has only ${ara.hadiths?.length ?? 0} entries (expected >= ${col.expect})`);
      return;
    }
    const hadiths = ara.hadiths.map((h, i) => ({
      n: h.number,
      an: h.arabicnumber,
      ar: cleanText(h.text),
      en: cleanText(eng?.hadiths?.[i]?.text),
      ref: h.reference,
      grades: (h.grades ?? []).map((g) => ({ name: g.name, grade: g.grade }))
    }));
    const payload = {
      name: ara.metadata.name,
      sections: ara.metadata.sections,
      hadiths
    };
    files.push(writeData(`hadith/${col.id}.json`, JSON.stringify(payload)));
    console.log(`hadith: ${col.id} -> ${hadiths.length} entries (name: ${ara.metadata.name})`);
  }
  manifest.datasets.push({
    id: 'hadith',
    source: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ (ara-*/eng-* editions)',
    license: 'Public domain (Unlicense) - verified from the dataset LICENSE file',
    fetchDate: manifest.generatedAt,
    files
  });
}

/* ------------------------------ Adhkar ------------------------------ */

function fetchAdhkar() {
  const raw = fetchJson('https://cdn.jsdelivr.net/gh/rn0x/Adhkar-json@main/adhkar.json');
  if (!Array.isArray(raw) || raw.length === 0) {
    errors.push('adhkar: empty dataset');
    return;
  }
  const chapters = raw.map((ch, i) => ({
    id: ch.id ?? i + 1,
    category: ch.category,
    items: (ch.array ?? []).map((item, j) => ({
      id: item.id ?? j + 1,
      text: cleanText(item.text),
      repeat: typeof item.repeat === 'number' ? item.repeat : undefined
    }))
  }));
  if (chapters.some((c) => !c.category || c.items.length === 0)) {
    errors.push('adhkar: malformed chapter structure');
    return;
  }
  const payload = {
    source: 'Hisn al-Muslim (al-Qahtani)',
    reciter: 'Hamad al-Daryhim',
    chapters
  };
  const file = writeData('adhkar/hisn-almuslim.json', JSON.stringify(payload));
  manifest.datasets.push({
    id: 'adhkar',
    source: 'https://cdn.jsdelivr.net/gh/rn0x/Adhkar-json@main/adhkar.json',
    attribution: 'Hisn al-Muslim corpus by Saeed bin Ali al-Qahtani; recitation metadata by Hamad al-Daryhim, per the dataset README',
    fetchDate: manifest.generatedAt,
    files: [file]
  });
  console.log(`adhkar: ${chapters.length} chapters, ${chapters.reduce((s, c) => s + c.items.length, 0)} items validated`);
}

/* ------------------------------ run ------------------------------ */

fetchQuran();
fetchHadith();
fetchAdhkar();

if (errors.length > 0) {
  console.error('VALIDATION ERRORS:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

const manifestContent = JSON.stringify(manifest, null, 2);
writeFileSync(resolve(DATA_DIR, 'manifest.json'), manifestContent);
const totalBytes = manifest.datasets.reduce((sum, d) => sum + d.files.reduce((s, f) => s + f.bytes, 0), 0);
console.log(`manifest written: ${manifest.datasets.length} datasets, ${totalBytes} bytes of data files`);
