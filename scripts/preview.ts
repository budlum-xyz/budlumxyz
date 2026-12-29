/** Serves the root of the repository the way GitHub Pages does, for a look at what was built: `node scripts/preview.ts [port] [server]`. */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request as ask } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)); const port = Number(process.argv[2] ?? process.env.PORT ?? 4173); const api = process.argv[3] ?? process.env.API;
const KINDS: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8' };
/** A path nobody can read is a page that is not there. */
const pathOf = (said: string): string => { try { return decodeURIComponent(new URL(`http://page${said}`).pathname).replaceAll('\0', ''); } catch { return '/404'; } };
createServer((request, response) => {
  const pathname = pathOf(request.url ?? '/');
  // With a server beside it, its answers come from the same place, as behind Caddy.
  if (api && pathname.startsWith('/v1/')) { const there = ask(new URL(request.url ?? '/', api), { method: request.method, headers: request.headers }, (answer) => { response.writeHead(answer.statusCode ?? 502, answer.headers); answer.pipe(response); }); there.on('error', () => response.writeHead(502).end()); request.pipe(there); return; }
  if (api && pathname === '/config.json') { response.writeHead(200, { 'content-type': 'application/json' }).end('{ "api": ["/"] }'); return; }
  const path = normalize(join(root, pathname)); const file = [path, join(path, 'index.html')].find((one) => one.startsWith(root) && !/(^|\/)(\.git|node_modules)\//.test(one) && existsSync(one) && statSync(one).isFile()); const found = file ?? join(root, '404.html');
  response.writeHead(file ? 200 : 404, { 'content-type': KINDS[extname(found)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); createReadStream(found).pipe(response);
}).listen(port, '127.0.0.1', () => { process.stdout.write(`http://127.0.0.1:${port}\n`); });
