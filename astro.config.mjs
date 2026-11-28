// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import critters from 'astro-critters';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://beautyflow.pro',
  output: 'server',
  trailingSlash: 'never',
  build: {
    // Default 'directory' format: `dist/foo/index.html`. Do NOT switch to
    // 'file' format — it emits `dist/foo.html` alongside a `dist/foo/`
    // directory (e.g. `en.html` + `en/`), which collides with Cloudflare's
    // `html_handling: "drop-trailing-slash"` and causes an infinite redirect
    // loop. Directory format is the standard, conflict-free pairing.
    inlineStylesheets: 'always',
  },
  integrations: [
    sitemap({
      // Pages rendered with `noindex` must not be submitted in the
      // sitemap — Search Console flags the contradiction. Keep in sync
      // with the pages that pass `noindex={true}` to Layout.
      filter: (page) => {
        const noindexPaths = new Set([
          '/koszonjuk',
          '/aszf',
          '/adatvedelmi-tajekoztato',
          '/hazirend',
          // A kvíz QuizLayouttal renderel, ami alapból `noindex` — a SEO belépő
          // helyette a /bordiagnosztika landing és a /bortipus hub.
          '/boranalizis',
          '/en/thank-you',
          '/en/terms-and-conditions',
          '/en/privacy-policy',
          '/en/house-rules',
        ]);
        const path = new URL(page).pathname.replace(/\/+$/, '');
        // A /foglalas csak a CRM-foglalós (előnézeti) buildben él; az éles (notino) build átirányít róla.
        if (path === '/foglalas' && process.env.PUBLIC_BOOKING_PROVIDER !== 'crm') return false;
        return !noindexPaths.has(path);
      },
      i18n: {
        defaultLocale: 'hu',
        locales: {
          hu: 'hu',
          en: 'en',
        },
      },
    }),
    critters({
      Critters: {
        preload: 'media',
        inlineFonts: false,
        preloadFonts: false,
        pruneSource: true,
        mergeStylesheets: false,
      }
    })
  ],
  i18n: {
    defaultLocale: 'hu',
    locales: ['hu', 'en'],
    routing: {
      prefixDefaultLocale: false
    }
  },
  adapter: cloudflare({
    imageService: 'compile',
  }),
  image: {
    domains: [],
  },
  vite: {
    // @tailwindcss/vite ships against a different vite version than the
    // one bundled with Astro, so the Plugin types don't unify — runtime
    // is unaffected.
    plugins: [/** @type {any} */ (tailwindcss())],
    define: {
      // Force the PUBLIC Turnstile sitekey per build mode. The @astrojs/cloudflare
      // adapter inlines .dev.vars into import.meta.env even during `astro build`,
      // which would otherwise leak the localhost always-pass TEST key into the
      // production bundle. This literal define wins for the static
      // `import.meta.env.PUBLIC_TURNSTILE_SITE_KEY` access in the tracking kit.
      // NODE_ENV is not yet 'production' when this config loads, so key off the
      // CLI command instead: `astro build` → production widget, `astro dev` → test key.
      'import.meta.env.PUBLIC_TURNSTILE_SITE_KEY': JSON.stringify(
        process.argv.includes('build')
          ? '0x4AAAAAADOTyE9gccGo16os' // beautyflow.pro production Turnstile widget
          : '1x00000000000000000000AA' // Cloudflare always-pass test key (localhost dev)
      )
    }
  }
});
