#!/usr/bin/env node
/**
 * Patch for electron-builder 26.18.1 (app-builder-lib): produce the NSIS
 * uninstaller with electron-builder's own wine-free UninstallerReader (the
 * code path normally used only on macOS Catalina) instead of executing the
 * phase-1 installer stub under wine.
 *
 * Why: the pinned wine@1.0.1 toolset (wine-11.0-linux-x86_64, checksum-pinned
 * in app-builder-lib/out/toolsets/wine.js) ships without its PE builtin DLLs
 * and its wine cannot run 32-bit NSIS stubs on this host (wine 11 wow64
 * crashes on the 5.10 kernel). UninstallerReader.exec() extracts the very same
 * uninstaller from the stub installer by parsing the NSIS data blocks in pure
 * JS - no wine, identical result.
 *
 * Idempotent; run before electron-builder (wired into the dist:* npm scripts).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'node_modules', 'app-builder-lib', 'out', 'targets', 'nsis', 'NsisTarget.js');

let src;
try {
  src = fs.readFileSync(target, 'utf8');
} catch (e) {
  console.error(`[patch-nsis-uninstaller] cannot read ${target}: ${e.message}`);
  process.exit(1);
}

const needle = 'if ((0, macosVersion_1.isMacOsCatalina)()) {';
const replacement =
  'if ((0, macosVersion_1.isMacOsCatalina)() || process.platform === "linux") { /* PATCHED by scripts/patch-nsis-uninstaller.cjs: use the wine-free UninstallerReader on Linux too (bundled wine toolset cannot run 32-bit NSIS stubs on this host) */';

if (src.includes(replacement)) {
  console.log('[patch-nsis-uninstaller] already applied');
  process.exit(0);
}
if (!src.includes(needle)) {
  console.error('[patch-nsis-uninstaller] marker not found in NsisTarget.js - app-builder-lib version changed? Patch needs review.');
  process.exit(1);
}

fs.writeFileSync(target, src.replace(needle, replacement));
console.log('[patch-nsis-uninstaller] patched NsisTarget.js: Linux now uses wine-free UninstallerReader for uninstaller generation');
