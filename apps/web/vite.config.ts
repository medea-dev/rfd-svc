import { defineConfig, type Plugin } from 'vite';
import { devtools } from '@tanstack/devtools-vite';
import { paraglideVitePlugin } from '@inlang/paraglide-js';

import { tanstackStart } from '@tanstack/react-start/plugin/vite';

import viteReact, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { cloudflare } from '@cloudflare/vite-plugin';

/**
 * workerd resolves with the `browser` condition, so html-react-parser (pulled in
 * by @oxide/react-asciidoc) gets html-dom-parser's client build, which calls
 * `new DOMParser()` and explodes during SSR. point the server env at the
 * htmlparser2-backed build instead.
 */
const serverHtmlDomParser = (): Plugin => ({
  name: 'server-html-dom-parser',
  enforce: 'pre',
  applyToEnvironment: env => env.config.consumer === 'server',
  resolveId(id, importer, options) {
    if (id !== 'html-dom-parser') return;
    return this.resolve('html-dom-parser/lib/server/html-to-dom', importer, {
      ...options,
      skipSelf: true,
    });
  },
});

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    serverHtmlDomParser(),
    devtools(),
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
      strategy: ['url', 'baseLocale'],
    }),
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tailwindcss(),
    tanstackStart({
      router: {
        codeSplittingOptions: {
          // keep a route's component and pending UI in one chunk: split apart, rolldown
          // hoists everything they share (the whole page) into the entry chunk.
          defaultBehavior: [['component', 'pendingComponent'], ['errorComponent'], ['notFoundComponent']],
        },
      },
    }),
    viteReact(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
});

export default config;
