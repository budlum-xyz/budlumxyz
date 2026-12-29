import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
/**
 * The first thing the page asks for is config.json, and as long as no server
 * is named there, the example comes next. Both begin together with the page:
 * otherwise the land would wait for one after the other.
 */
const early = (): Plugin => ({
  name: 'early',
  transformIndexHtml: {
    order: 'post',
    handler: (_, { bundle }) => {
      const { api } = JSON.parse(readFileSync(here('./public/config.json'), 'utf8')) as { api: string[] };
      const example = Object.values(bundle ?? {}).find((one) => one.type === 'chunk' && one.facadeModuleId?.endsWith('/shared/example/network.ts'));
      return [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', href: '/config.json', crossorigin: true }, injectTo: 'head' }, ...(example && !api.length ? [{ tag: 'link', attrs: { rel: 'modulepreload', href: `/${example.fileName}`, crossorigin: true }, injectTo: 'head' as const }] : [])];
    },
  },
});
export default defineConfig({
  plugins: [react(), early()], appType: 'spa', worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 5174, strictPort: true, fs: { strict: true, allow: [here('..')] }, proxy: { '/v1': 'http://127.0.0.1:8790' } },
  // Everything that is built carries its fingerprint in its name and lies in one folder: scripts/publish.ts puts it where GitHub Pages serves it.
  build: { outDir: here('../dist'), emptyOutDir: true, sourcemap: false, assetsDir: 'assets/built', target: 'es2022', assetsInlineLimit: 1024 },
});
