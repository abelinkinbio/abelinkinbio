// astro.config.mjs
// ─────────────────────────────────────────────────────────────
// Astro configuration for abelinkinbio.com
//
// Static output. Astro prerenders every page to HTML, and Cloudflare
// Workers serves ./dist as static assets. The lived-in ask endpoint
// is worker/index.ts, not an Astro server route, so there is no adapter.
// ─────────────────────────────────────────────────────────────

import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { isNoindexPath } from './src/lib/seo.ts';

export default defineConfig({
  // 'static' = pre-renders every page at build time into plain HTML files.
  // This is the fastest, simplest mode — no server needed.
  output: 'static',

  // Public origin (Astro.site). BaseLayout uses this for absolute
  // canonical and Open Graph URLs. @astrojs/sitemap writes
  // dist/sitemap-index.xml from the same origin.
  site: 'https://abelinkinbio.com',

  integrations: [
    sitemap({
      filter: (page) => {
        const { pathname } = new URL(page);
        if (pathname === '/404' || pathname === '/404/' || pathname === '/404.html') {
          return false;
        }
        return !isNoindexPath(pathname);
      },
    }),
  ],
});
