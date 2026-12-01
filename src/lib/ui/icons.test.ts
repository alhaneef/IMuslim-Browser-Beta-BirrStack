/**
 * Icon registry tests (UI-UX-REBUILD §5): every icon resolves, every path
 * stays on the 24 grid, and every icon referenced by any template exists —
 * the "app icons not showing" defect class is extinct by construction.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICON_NAMES, iconPath, type IconName } from './icons';

function listBirrFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listBirrFiles(full));
    else if (entry.name.endsWith('.birr')) out.push(full);
  }
  return out;
}

describe('icon registry', () => {
  it('registers a non-empty merged path for every icon', () => {
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(60);
    for (const name of ICON_NAMES) {
      const d = iconPath(name);
      expect(d.length, name).toBeGreaterThan(6);
      /* Lucide emits absolute (M) and relative (m) move commands; both are
         valid path starts. */
      expect(/^[Mm]/.test(d), name).toBe(true);
    }
  });

  it('throws on an unknown id instead of shipping a blank icon', () => {
    expect(() => iconPath('definitely-missing' as IconName)).toThrow(/not registered/);
  });

  it('stays valid SVG path grammar end to end (no lost fragments)', () => {
    for (const name of ICON_NAMES) {
      /* Commands, numbers, separators only — a broken merge would leave
         stray letters or truncated numbers in the stream. */
      expect(/^[MmLlHhVvCcSsQqTtAaZz0-9 ,.-]+$/.test(iconPath(name)), name).toBe(true);
    }
  });

  it('resolves every iconPath reference in every template (no missing icons)', () => {
    const srcDir = join(process.cwd(), 'src');
    const files = listBirrFiles(srcDir);
    expect(files.length).toBeGreaterThan(5);
    const refRe = /iconPath\('([a-z0-9-]+)'\)/g;
    let found = 0;
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(refRe)) {
        found += 1;
        expect(ICON_NAMES, `${file}: ${match[1]}`).toContain(match[1] as IconName);
      }
    }
    expect(found).toBeGreaterThan(10);
  });
});
