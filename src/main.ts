/**
 * IMuslim Browser entry point — BirrStack mount.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 *
 * The shell is mounted once; routing and stores are BirrStack signals.
 * Sacred datasets load on demand per route, never at startup (SPEC 5.2).
 */
import { mount } from 'birrstack-core';
import App from './App.birr';
import './styles/tokens.css';
import './styles/base.css';

const host = document.getElementById('app');
if (!host) {
  throw new Error('IMuslim Browser: missing #app host element');
}

mount(App, host);
