import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runJourneys, type JourneyReport } from 'birrstack-emulator';
import { mount, type ComponentInstance } from 'birrstack-core';
import { setContentResolver } from '../lib/data/loader';
import { installRouter } from '../lib/core/router';
import { initSettings } from '../lib/stores/settings';
import { initCapabilities } from '../lib/core/capabilities';
import App from '../App.birr';
import { CRITICAL_JOURNEYS } from './journeys';

/**
 * Battle-testing harness milestone: the critical user journeys run against
 * the REAL app on the REAL bundled datasets across the official BirrStack
 * device profiles (each journey names its profile: desktop-1920, iphone-se,
 * pixel-7). A failed step fails the suite with the full per-step report.
 */
const PUBLIC_DIR = join(process.cwd(), 'public');

let instance: ComponentInstance | null = null;

beforeAll(async () => {
  window.localStorage.clear();
  setContentResolver(async (path) => readFileSync(join(PUBLIC_DIR, path), 'utf8'));
  installRouter();
  initSettings();
  initCapabilities();
  window.location.hash = '#/dashboard';
  const host = document.createElement('div');
  host.id = 'app';
  document.body.appendChild(host);
  instance = mount(App, host);
  await new Promise((resolve) => setTimeout(resolve, 250));
});

afterAll(() => {
  instance?.unmount?.();
  document.body.innerHTML = '';
  window.location.hash = '';
});

function formatFailures(reports: JourneyReport[]): string {
  const lines: string[] = [];
  for (const report of reports) {
    for (const step of report.steps) {
      if (!step.passed) {
        lines.push(`journey "${report.name}" step ${step.index} (${step.kind}): ${step.message}`);
      }
    }
  }
  return lines.join('\n');
}

describe('critical user journeys (official BirrStack emulator)', () => {
  it('all critical journeys pass on their named device profiles', async () => {
    const summary = await runJourneys(document.body, [...CRITICAL_JOURNEYS]);
    expect(
      summary.failed,
      formatFailures(summary.results)
    ).toBe(0);
    expect(summary.total).toBe(CRITICAL_JOURNEYS.length);
    expect(summary.passed).toBe(summary.total);
  }, 30000);
});
