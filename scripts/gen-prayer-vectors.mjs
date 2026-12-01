/**
 * Generate reference vectors for the prayer-time engine and Hijri conversion
 * by fetching from the Aladhan API (https://aladhan.com). The vectors are
 * committed as src/lib/islamic/prayer-times.vectors.json and locked by unit
 * tests so the local astronomical engine is verified against an independent
 * implementation (DATA_SOURCES integrity policy Section 1).
 *
 * Run: node scripts/gen-prayer-vectors.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

/** Fetch JSON via curl forced to IPv4 (sandbox has no IPv6 route). */
function fetchJson(url) {
  const stdout = execFileSync(
    'curl',
    ['-4', '-sS', '--max-time', '30', '-H', 'accept: application/json', url],
    { encoding: 'utf8' }
  );
  return JSON.parse(stdout);
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const CITIES = [
  { id: 'makkah', lat: 21.4225, lng: 39.8262, method: 4, tz: { '01-12-2026': 3, '21-06-2026': 3, '20-03-2026': 3 } },
  { id: 'lagos', lat: 6.5244, lng: 3.3792, method: 3, tz: { '01-12-2026': 1, '21-06-2026': 1, '20-03-2026': 1 } },
  { id: 'london', lat: 51.5074, lng: -0.1278, method: 3, tz: { '01-12-2026': 0, '21-06-2026': 1, '20-03-2026': 0 } },
  { id: 'jakarta', lat: -6.2088, lng: 106.8456, method: 5, tz: { '01-12-2026': 7, '21-06-2026': 7, '20-03-2026': 7 } },
  { id: 'anchorage', lat: 61.2181, lng: -149.9003, method: 2, tz: { '01-12-2026': -9, '21-06-2026': -8, '20-03-2026': -8 } },
  { id: 'reykjavik', lat: 64.1466, lng: -21.9426, method: 2, tz: { '01-12-2026': 0, '21-06-2026': 0, '20-03-2026': 0 } },
  { id: 'karachi', lat: 24.8607, lng: 67.0011, method: 1, tz: { '01-12-2026': 5, '21-06-2026': 5, '20-03-2026': 5 } }
];

const DATES = ['01-12-2026', '21-06-2026', '20-03-2026'];
const SCHOOLS = [0, 1]; // 0 = Shafi'i standard, 1 = Hanafi

async function fetchTimings(city, date, school) {
  const url = `https://api.aladhan.com/v1/timings/${date}?latitude=${city.lat}&longitude=${city.lng}&method=${city.method}&school=${school}`;
  const json = fetchJson(url);
  if (json.code !== 200) throw new Error(`API error ${json.code} for ${url}`);
  return json.data.timings;
}

async function fetchHijri(date) {
  const url = `https://api.aladhan.com/v1/gToH/${date}`;
  const json = fetchJson(url);
  if (json.code !== 200) throw new Error(`API error ${json.code} for ${url}`);
  const h = json.data.hijri;
  return { day: Number(h.day), month: h.month.number, year: Number(h.year), monthNameEn: h.month.en };
}

async function fetchQibla(lat, lng) {
  const url = `https://api.aladhan.com/v1/qibla/${lat}/${lng}`;
  const json = fetchJson(url);
  if (json.code !== 200) throw new Error(`API error ${json.code} for ${url}`);
  return json.data.direction;
}

const PRAYER_KEYS = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

const vectors = { generatedAt: new Date().toISOString(), source: 'https://api.aladhan.com/v1', cities: [], hijri: [], qibla: [] };

for (const city of CITIES) {
  for (const date of DATES) {
    for (const school of SCHOOLS) {
      const timings = await fetchTimings(city, date, school);
      const entry = {
        city: city.id,
        date,
        utcOffsetHours: city.tz[date],
        school: school === 0 ? 'standard' : 'hanafi',
        timings: {}
      };
      for (const key of PRAYER_KEYS) {
        entry.timings[key.toLowerCase()] = timings[key];
      }
      vectors.cities.push(entry);
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  console.log(`city done: ${city.id}`);
}

for (const date of DATES) {
  vectors.hijri.push({ date, ...(await fetchHijri(date)) });
  await new Promise((r) => setTimeout(r, 400));
}

for (const city of CITIES) {
  vectors.qibla.push({ city: city.id, latitude: city.lat, longitude: city.lng, bearing: await fetchQibla(city.lat, city.lng) });
  await new Promise((r) => setTimeout(r, 400));
}

const outPath = resolve(ROOT, 'src/lib/islamic/prayer-times.vectors.json');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(vectors, null, 2));
console.log(`wrote ${outPath}`);
console.log(`entries: ${vectors.cities.length} timings, ${vectors.hijri.length} hijri, ${vectors.qibla.length} qibla`);
