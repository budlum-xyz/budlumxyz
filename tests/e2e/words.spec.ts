/** Whatever the window and however long somebody's name is: no word lies on another or on a button that is not its own, and none leaves the page. */
import type { Page } from '@playwright/test';
import { expect, open, PLACES, test } from './help.ts';

/** A name may have 32 letters. In the example nobody has so many, so two of them get more here. */
const LONG = 'merveninmorkurumcicegibahcesinde'; const long = (page: Page) => page.route(/\/network-[^/]*\.js$/, async (route) => { const found = await route.fetch(); await route.fulfill({ response: found, body: (await found.text()).replaceAll('merve', LONG).replaceAll('eurymede', LONG.slice(0, 22)) }); });
/** Where every word that can be seen is, as far as nothing hides it: whichever lie on each other, or beyond the page. */
const covered = (page: Page) => page.evaluate(() => {
  const all: { said: string; own: Element | null; left: number; top: number; right: number; bottom: number }[] = []; const every = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let one = every.nextNode(); one; one = every.nextNode()) {
    const said = one.textContent?.trim() ?? ''; const own = one.parentElement; if (!said || !own || own.closest('script, style, noscript, .hush, .depth-list, [data-leaves]')) continue;
    let seen = 1; const free = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }; for (let up: Element | null = own; up; up = up.parentElement) { const style = getComputedStyle(up); seen *= style.visibility === 'hidden' || style.display === 'none' ? 0 : Number(style.opacity); if (up === document.body || up === document.documentElement || (style.overflowX === 'visible' && style.overflowY === 'visible')) continue; const box = up.getBoundingClientRect(); free.left = Math.max(free.left, box.left); free.top = Math.max(free.top, box.top); free.right = Math.min(free.right, box.right); free.bottom = Math.min(free.bottom, box.bottom); } if (seen < 0.15) continue;
    /** Of a line only the letters count, not what is above and below them. */ const range = document.createRange(); range.selectNodeContents(one); const size = Number.parseFloat(getComputedStyle(own).fontSize); /** What was cut is told as two boxes of one line. */ const lines = new Map<number, { left: number; right: number }>(); for (const box of range.getClientRects()) { const middle = Math.round(box.top + box.bottom) / 2; const had = lines.get(middle); lines.set(middle, { left: Math.min(box.left, had?.left ?? Infinity), right: Math.max(box.right, had?.right ?? -Infinity) }); }
    for (const [middle, box] of lines) { const left = Math.max(box.left, free.left); const right = Math.min(box.right, free.right); const top = Math.max(middle - size * 0.42, free.top); const bottom = Math.min(middle + size * 0.42, free.bottom); if (right - left > 2 && bottom - top > 2) all.push({ said: said.slice(0, 24), own: own.closest('.button'), left, top, right, bottom }); }
  }
  for (const own of document.querySelectorAll('.button')) { const { left, top, right, bottom } = own.getBoundingClientRect(); if (!own.closest('[data-leaves]')) all.push({ said: 'a button', own, left, top, right, bottom }); }
  const out: string[] = []; all.forEach((one, i) => { const [x, y] = [Math.round(one.left), Math.round(one.top)]; if (one.right > 0 && one.left < innerWidth && one.bottom > 0 && one.top < innerHeight && (one.left < -1 || one.top < -1 || one.right > innerWidth + 1 || one.bottom > innerHeight + 1)) out.push(`“${one.said}” leaves the page at ${x}, ${y}`); for (const two of all.slice(i + 1)) if ((!one.own || one.own !== two.own) && Math.min(one.right, two.right) - Math.max(one.left, two.left) > 1.5 && Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 1.5) out.push(`“${one.said}” and “${two.said}” at ${x}, ${y}`); }); return out;
});
test.use({ contextOptions: { reducedMotion: 'reduce' } });
for (const [width, height, touch] of [[360, 640, true], [430, 932, true], [820, 1180, false], [844, 390, false], [1024, 640, false], [1440, 900, false]] as const) test.describe(`${width} × ${height}`, () => {
  test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  test('every word has its place', async ({ page }) => {
    test.setTimeout(90_000); await long(page); await open(page); const lies: string[] = [];
    for (const place of [...PLACES, `wallet/${LONG}.bud`, `wallet/${LONG}.bud/transfers`, `map/beyza.example/${LONG}.bud`, `map/beyza.example/${LONG}.bud/ayaz.example`, 'search/merve']) { await page.evaluate((to) => { location.hash = to; }, place); await page.waitForTimeout(700); lies.push(...(await covered(page)).map((said) => `#${place}: ${said}`)); } expect(lies).toEqual([]);
  });
});
