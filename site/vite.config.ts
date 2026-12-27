import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  plugins: [react()], appType: 'spa', worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 5174, strictPort: true, fs: { strict: true, allow: [here('..')] }, proxy: { '/v1': 'http://127.0.0.1:8790' } },
  // Everything that is built carries its fingerprint in its name and lies in one folder: scripts/publish.ts puts it where GitHub Pages serves it.
  build: { outDir: here('../dist'), emptyOutDir: true, sourcemap: false, assetsDir: 'assets/built', target: 'es2022', assetsInlineLimit: 1024 },
});
