/** What lies at the root, which is what everybody gets. */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url)); const read = (name: string) => readFileSync(`${root}${name}`, 'utf8'); const page = read('index.html');
test('the domain stays, and an address without a file opens the same page', () => { assert.equal(read('CNAME').trim(), 'budlum.xyz'); assert.equal(read('404.html'), page); assert.ok(existsSync(`${root}.nojekyll`)); });
test('everything the page asks for is there', () => {
  const asked = new Set([...page.matchAll(/(?:src|href)="(\/[^"#?]+)"/g)].map((one) => one[1])); const built = readdirSync(`${root}assets/built`); for (const name of built.filter((one) => /\.(js|css)$/.test(one))) for (const [, path] of read(`assets/built/${name}`).matchAll(/["'(`](\/(?:assets|fonts)\/[A-Za-z0-9._/-]+\.[a-z0-9]+)["')`]/g)) asked.add(path); const manifest = JSON.parse(read('site.webmanifest')) as { icons: { src: string }[] }; for (const { src } of manifest.icons) asked.add(src);
  assert.ok(asked.size > 10); for (const path of asked) assert.ok(path === '/' || existsSync(`${root}${path.slice(1)}`), `${path} is missing`);
});
test('nothing but the page itself runs in it', () => { const policy = /Content-Security-Policy" content="([^"]+)"/.exec(page)?.[1] ?? ''; assert.match(policy, /default-src 'none'/); assert.match(policy, /script-src 'self' 'wasm-unsafe-eval';/); assert.doesNotMatch(policy, /script-src[^;]*(unsafe-inline|https?:|\*)/); assert.match(policy, /connect-src 'self' http:\/\/127\.0\.0\.1:47613 https:\/\/\*\.budlum\.xyz https:\/\/\*\.budlum\.com[ ;]/); assert.doesNotMatch(page, /<script(?![^>]*src=)[^>]*>/); });
test('it asks nobody but itself, the Garden of this device and the servers of config.json', () => {
  const { api, team } = JSON.parse(read('config.json')) as { api: string[]; team: string[] }; const may = (/connect-src ([^;]+);/.exec(page)?.[1] ?? '').split(' '); const ours = /^https:\/\/([a-z0-9-]+\.)+budlum\.(xyz|com)$/; assert.ok(api.length); assert.ok(Array.isArray(team));
  for (const one of api) { assert.match(one, /^(https:\/\/|\/)/); if (one.startsWith('https://')) { const { origin } = new URL(one); assert.ok(ours.test(origin) || may.includes(origin), `${origin} may not be asked`); } } for (const one of team) assert.match(one, /^[0-9a-f]{64}$/);
  /** And nobody else may be. */ const named = new Set(api.filter((one) => one.startsWith('https://')).map((one) => new URL(one).origin)); for (const one of may) assert.ok(["'self'", 'http://127.0.0.1:47613', 'https://*.budlum.xyz', 'https://*.budlum.com'].includes(one) || named.has(one), `${one} is asked and nobody named it`);
});
test('it is light enough for a phone', () => { const size = (form: RegExp) => readdirSync(`${root}assets/built`).filter((one) => form.test(one)).reduce((sum, one) => sum + statSync(`${root}assets/built/${one}`).size, 0); assert.ok(size(/^index.*\.js$/) < 575_000); assert.ok(size(/\.css$/) < 70_000); assert.ok(size(/\.wasm$/) < 460_000); });
