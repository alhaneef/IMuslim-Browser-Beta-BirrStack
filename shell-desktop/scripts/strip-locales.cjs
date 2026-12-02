#!/usr/bin/env node
/**
 * afterPack hook for electron-builder - IMuslim Browser (BirrStack Edition).
 *
 * Deletes every Chromium locale pack (locales/*.pak) from the freshly packed
 * app EXCEPT en-US.pak. Electron ships ~55 locale packs (~15-20 MB raw);
 * the UI language of this build is English, so the others are dead weight.
 * No feature is removed: spellcheck stays available (off by default in this
 * shell), ICU/ffmpeg/devtools resources and all binaries are untouched, and
 * LICENSE.electron.txt / LICENSES.chromium.html are kept for legal compliance.
 *
 * Wired via `afterPack: scripts/strip-locales.cjs` in electron-builder.yml;
 * runs once per packed target (win nsis, linux AppImage).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const KEEP = new Set(['en-US.pak']);

exports.default = async function stripLocales(context) {
  const localesDir = path.join(context.appOutDir, 'locales');
  if (!fs.existsSync(localesDir)) {
    console.log(`[strip-locales] no locales dir at ${localesDir} - nothing to do`);
    return;
  }

  let removedCount = 0;
  let removedBytes = 0;
  const kept = [];

  for (const entry of fs.readdirSync(localesDir)) {
    const full = path.join(localesDir, entry);
    if (!fs.statSync(full).isFile()) continue;
    if (KEEP.has(entry)) {
      kept.push(entry);
      continue;
    }
    removedBytes += fs.statSync(full).size;
    fs.unlinkSync(full);
    removedCount++;
  }

  console.log(
    `[strip-locales] ${context.electronPlatformName}: removed ${removedCount} locale pack(s) ` +
      `(${(removedBytes / 1024 / 1024).toFixed(2)} MB raw) from ${localesDir}; kept: ${kept.join(', ') || '(none)'}`
  );
};
