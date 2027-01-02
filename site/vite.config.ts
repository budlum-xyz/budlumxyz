import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
/**
 * The first thing the page asks for is config.json, and the example wallets
 * come next: they stand on the land whatever network answers. Both begin
 * together with the page: otherwise the land would wait for one after the
 * other. And whoever runs a server under a name of their own is asked as soon
 * as config.json names it: the page's own rule about whom it may ask is
 * written from there.
 */
const early = (): Plugin => ({
  name: 'early',
  transformIndexHtml: {
    order: 'post',
    handler: (page, { bundle }) => {
      const { api } = JSON.parse(readFileSync(here('./public/config.json'), 'utf8')) as { api: string[] };
      const example = Object.values(bundle ?? {}).find((one) => one.type === 'chunk' && one.facadeModuleId?.endsWith('/shared/example/network.ts'));
      const others = api.filter((one) => one.startsWith('https://')).map((one) => new URL(one).origin).filter((one) => !/^https:\/\/([a-z0-9-]+\.)+budlum\.(xyz|com)$/.test(one));
      return { html: page.replace(/connect-src ([^;]*);/, (_, had: string) => `connect-src ${[had, ...new Set(others)].join(' ')};`), tags: [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', href: '/config.json', crossorigin: true }, injectTo: 'head' }, ...(example ? [{ tag: 'link', attrs: { rel: 'modulepreload', href: `/${example.fileName}`, crossorigin: true }, injectTo: 'head' as const }] : [])] };
    },
  },
});
export default defineConfig({
  plugins: [react(), early()], appType: 'spa', worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 5174, strictPort: true, fs: { strict: true, allow: [here('..')] }, proxy: { '/v1': 'http://127.0.0.1:8790' } },
  // Everything that is built carries its fingerprint in its name and lies in one folder: scripts/publish.ts puts it where GitHub Pages serves it.
  build: { outDir: here('../dist'), emptyOutDir: true, sourcemap: false, assetsDir: 'assets/built', target: 'es2022', assetsInlineLimit: 1024 },
});
