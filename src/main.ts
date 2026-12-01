/**
 * IMuslim Browser entry point — BirrStack mount.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 *
 * The internal hash router and the settings side effects are installed before
 * the shell mounts. Sacred datasets load on demand per route, never at
 * startup (SPEC 5.2).
 */
import { mount } from 'birrstack-core';
import App from './App.birr';
import { installRouter } from './lib/core/router';
import { initSettings } from './lib/stores/settings';
import { initCapabilities } from './lib/core/capabilities';
import { registerTauriBridge } from './lib/core/tauri-bridge';
import './styles/tokens.css';
import './styles/base.css';

installRouter();
initSettings();
initCapabilities();
registerTauriBridge();

const host = document.getElementById('app');
if (!host) {
  throw new Error('IMuslim Browser: missing #app host element');
}

mount(App, host);
