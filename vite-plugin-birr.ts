/**
 * IMuslim Browser — BirrStack Vite plugin (vendored, adapted).
 * BismiLLAH Ar-Rahman Ar-Raheem.
 *
 * Adapted from the in-house reference implementation
 * (ridwanullahh/Quran_Hadith-BirrStack, vite-plugin-birr.ts) with these
 * improvements for this repository (see docs/BIRRSTACK_IMPROVEMENTS.md):
 *   1. dev-mode CSS: the aggregated scoped styles are served at /__birr.css
 *      and injected into index.html, so `npm run dev` shows the same styles
 *      as the production build.
 *   2. build-mode CSS: emitted as assets/birrstack-styles.css and linked.
 *   3. production builds get a strict Content-Security-Policy meta injected
 *      (SPECIFICATIONS Section 15.1); dev is exempt because HMR needs inline
 *      WebSocket + style injection.
 */
import type { Plugin, Connect } from 'vite';
import { compile } from 'birrstack-compiler';

const DEV_CSS_PATH = '/__birr.css';
const BUILD_CSS_PATH = './assets/birrstack-styles.css';

const PROD_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; " +
  "img-src 'self' data:; font-src 'self'; " +
  "connect-src 'self' https://en.wikipedia.org https://api.duckduckgo.com; " +
  "object-src 'none'; base-uri 'self'; form-action 'self'; frame-src 'self'";

export function birrVitePlugin(): Plugin {
  const cssMap = new Map<string, string>();

  return {
    name: 'imuslim-birrstack',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.birr')) return null;
      const result = compile(code, { coreImport: 'birrstack-core' });
      if (result.css) cssMap.set(id, result.css);
      return { code: result.code, map: null };
    },
    generateBundle() {
      let allCss = '';
      for (const [, css] of cssMap) allCss += css + '\n';
      if (allCss) {
        this.emitFile({ type: 'asset', fileName: 'assets/birrstack-styles.css', source: allCss });
      }
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const isDev = ctx.server !== undefined;
        let out = html;
        if (isDev) {
          out = out.replace('</head>', `  <link rel="stylesheet" href="${DEV_CSS_PATH}">\n  </head>`);
        } else {
          out = out.replace('</head>', `  <link rel="stylesheet" href="${BUILD_CSS_PATH}">\n  <meta http-equiv="Content-Security-Policy" content="${PROD_CSP}">\n  </head>`);
        }
        return out;
      },
    },
    configureServer(server) {
      server.middlewares.use((req: Connect.IncomingMessage, res, next) => {
        if (req.url !== DEV_CSS_PATH) return next();
        let allCss = '';
        for (const [, css] of cssMap) allCss += css + '\n';
        res.setHeader('Content-Type', 'text/css; charset=utf-8');
        res.end(allCss);
      });
    },
    handleHotUpdate(ctx) {
      if (!ctx.file.endsWith('.birr')) return;
      ctx.server.ws.send({ type: 'custom', event: 'birrstack:hmr', data: { file: ctx.file } });
    },
  };
}
