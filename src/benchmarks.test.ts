/**
 * Battle benchmarks (SPEC Section 14, protocol Section 3): every performance
 * claim is backed by an executed measurement. The numbers this suite prints
 * are recorded in docs/BENCHMARKS.md per run environment.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { performance } from 'node:perf_hooks';
import { computePrayerTimes, METHODS } from './lib/islamic/prayer-times';
import { toHijri } from './lib/islamic/hijri';
import { setContentResolver, loadSurah, loadQuranIndex, resetManifestCache } from './lib/data/loader';
import { normalizeSession } from './lib/core/tabs-schema';

const PUBLIC_DIR = join(process.cwd(), 'public');

describe('battle benchmarks', () => {
  it('prayer engine throughput (10,000 full-day computations)', { timeout: 120000 }, () => {
    const input = {
      year: 2026, month: 12, day: 1,
      latitude: 21.4225, longitude: 39.8262, utcOffsetHours: 0,
      method: METHODS.UMM_AL_QURA, asrSchool: 'standard' as const, highLatitude: 'angle' as const
    };
    // warmup
    for (let i = 0; i < 500; i++) computePrayerTimes(input);
    const started = performance.now();
    const runs = 10000;
    for (let i = 0; i < runs; i++) computePrayerTimes(input);
    const elapsedMs = performance.now() - started;
    const perCallMicros = (elapsedMs / runs) * 1000;
    console.log(`BENCH prayer-engine: ${runs} full-day computations in ${elapsedMs.toFixed(1)} ms (${perCallMicros.toFixed(1)} micro-seconds per call)`);
    expect(perCallMicros).toBeLessThan(500); // generous bound: the engine stays interactive
  });

  it('hijri conversion throughput (10,000 conversions)', { timeout: 120000 }, () => {
    const date = new Date(2026, 11, 1);
    for (let i = 0; i < 500; i++) toHijri(date, 'en');
    const started = performance.now();
    const runs = 10000;
    for (let i = 0; i < runs; i++) toHijri(date, 'en');
    const elapsedMs = performance.now() - started;
    console.log(`BENCH hijri-conversion: ${runs} conversions in ${elapsedMs.toFixed(1)} ms (${(runs / elapsedMs).toFixed(0)} per ms)`);
    expect(elapsedMs / runs).toBeLessThan(1);
  });

  it('dataset loads with integrity (115 quran files, sha-256 each)', { timeout: 120000 }, async () => {
    resetManifestCache();
    setContentResolver(async (path) => readFileSync(join(PUBLIC_DIR, path), 'utf8'));
    await loadQuranIndex();
    const started = performance.now();
    let ayahCount = 0;
    for (let s = 1; s <= 114; s++) {
      const data = await loadSurah(s);
      ayahCount += data.ayahs.length;
    }
    const elapsedMs = performance.now() - started;
    console.log(`BENCH dataset: 114 surahs (${ayahCount} ayat) integrity-verified + parsed in ${elapsedMs.toFixed(0)} ms`);
    expect(ayahCount).toBe(6236);
    expect(elapsedMs).toBeLessThan(30000);
  });

  it('thousand-tab session records stay O(KB) each (the 1 GB-RAM design)', { timeout: 120000 }, () => {
    const tabs = Array.from({ length: 1000 }, (_, i) => ({
      id: 't' + i,
      kind: 'internal' as const,
      target: 'dashboard',
      title: 'dashboard',
      state: 'suspended' as const,
      pinned: false,
      createdAt: i,
      history: ['dashboard'],
      historyIndex: 0
    }));
    const started = performance.now();
    const envelope = normalizeSession({ tabs, activeId: tabs[0]?.id, liveBudget: 8, closedStack: [] });
    const elapsedMs = performance.now() - started;
    const jsonBytes = JSON.stringify(envelope).length;
    const perTabBytes = jsonBytes / tabs.length;
    console.log(`BENCH session-records: 1000 suspended-tab records normalize in ${elapsedMs.toFixed(1)} ms; envelope ${jsonBytes} bytes (${perTabBytes.toFixed(0)} bytes per tab)`);
    // The SPEC claim: suspended tabs cost kilobytes, not megabytes.
    expect(perTabBytes).toBeLessThan(1024);
  });
});
