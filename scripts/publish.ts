/**
 * GitHub Pages serves the root of `main` as it is. So what was built is laid
 * there, whatever the last build left behind goes first, and an address that
 * no file has (budlum.xyz/papatya.bud) opens the same page.
 */
import { copyFileSync, cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)); const dist = `${root}dist`;
/** What belongs to the page at the root. Everything else there is the source and stays. */
export const PAGE = ['index.html', '404.html', 'look.js', 'config.json', 'favicon.svg', 'site.webmanifest', 'CNAME', 'robots.txt', '.nojekyll', 'assets', 'fonts', 'licenses'] as const;

if (!existsSync(`${dist}/index.html`)) throw new Error('nothing was built: vite build site comes first');
for (const name of readdirSync(dist)) if (!(PAGE as readonly string[]).includes(name)) throw new Error(`${name} was built and nobody said that it belongs at the root`);
for (const name of [...PAGE, 'style.css']) rmSync(`${root}${name}`, { recursive: true, force: true });
cpSync(dist, root, { recursive: true }); copyFileSync(`${root}index.html`, `${root}404.html`); writeFileSync(`${root}.nojekyll`, '');
if (readFileSync(`${root}CNAME`, 'utf8').trim() !== 'budlum.xyz') throw new Error('CNAME has to hold budlum.xyz, or Pages lets go of the domain');
