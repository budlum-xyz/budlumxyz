/**
 * Somebody who presses anything, anywhere, at any moment, while the window
 * changes its size and the way back is taken in the middle of a step. Nothing
 * may go wrong with it, and in the end the page is the page again. What they do
 * comes from a number: `CHAOS_SEED=… npx playwright test chaos` does it again.
 */
import type { CDPSession, Page } from '@playwright/test';
import { chance } from '../../shared/chance.ts';
import { town } from '../fixtures/app.ts';
import { expect, flower, garden, open, painted, PLACES, still, test } from './help.ts';

const SEED = Number(process.env.CHAOS_SEED ?? 1229); const DEEDS = Number(process.env.CHAOS_DEEDS ?? 60);
const SIZES = [[1440, 900], [1280, 720], [1024, 640], [820, 1180], [390, 844], [844, 390]] as const; const KEYS = ['Escape', 'Enter', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '/', 'Home', 'End', 'Space', '+', '-'] as const;

// Asked for a program that is not there, the browser shows a window of its own and lets no key through to the page any more. An iPhone is not asked for one: it goes to Garden's page.
test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });

/** Does so much, and says what it was. */
async function storm(page: Page, seed: number): Promise<string[]> {
  const next = chance(seed); const whole = (most: number) => Math.floor(next() * most); const one = <T>(from: readonly T[]): T => from[whole(from.length)]!; const did: string[] = []; let size = { width: 1440, height: 900 }; const spot = () => [whole(size.width), whole(size.height)] as const;
  for (let i = 0; i < DEEDS; i++) {
    const what = next(); if (what < 0.3) { const [x, y] = spot(); did.push(`click ${x} ${y}`); await page.mouse.click(x, y); }
    else if (what < 0.42) { const [x, y] = spot(); const [a, b] = spot(); did.push(`drag ${x} ${y} → ${a} ${b}`); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(a, b, { steps: 3 }); if (next() < 0.8) await page.mouse.up(); }
    else if (what < 0.5) { const [x, y] = spot(); const far = whole(1600) - 800; did.push(`wheel ${far} at ${x} ${y}`); await page.mouse.move(x, y); await page.mouse.wheel(whole(200) - 100, far); }
    else if (what < 0.66) { const key = one(KEYS); did.push(key); await page.keyboard.press(key); }
    else if (what < 0.74) { const words = one(['beyza', '47,12', '#3382', 'zzzz', '🌸', 'ab'.repeat(32), '((', '   ']); did.push(`type ${words.slice(0, 12)}`); await page.keyboard.type(words); }
    // Whatever can be pressed, also what is on its way out.
    else if (what < 0.84) { const n = whole(40); did.push(`press ${n}`); await page.evaluate((k) => { const all = document.querySelectorAll<HTMLElement>('button, a[href^="#"]'); all[k % Math.max(1, all.length)]?.click(); }, n); }
    else if (what < 0.93) { const to = one([...PLACES, 'at/999999,999999', 'open/5,5', 'go/999', 'wallet/nobody.bud', 'transfer/ab', '%E0%A4%A', 'map/beyza.example/@9']); did.push(`#${to}`); await page.evaluate((hash) => { location.hash = hash; }, to); }
    // From the first page back is out of it: whoever is there stays.
    else if (what < 0.96) { did.push('back'); await page.evaluate(() => { if ((window as unknown as { navigation: { canGoBack: boolean } }).navigation.canGoBack) history.back(); }); }
    else { const [width, height] = one(SIZES); size = { width, height }; did.push(`${width}×${height}`); await page.setViewportSize(size); }
    if (next() < 0.35) await page.waitForTimeout(whole(420));
  } await page.mouse.up(); return did;
}
for (let k = 0; k < 4; k++) test(`whatever anybody presses, the page is the page again afterwards (${k + 1})`, async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'there is no mouse');
  test.setTimeout(100_000 + DEEDS * 800); /** What leads out of the page opens a window of its own: that one is closed again. */ page.on('popup', (other) => { void other.close(); }); const seed = SEED + k * 97; if (k === 3) await page.emulateMedia({ reducedMotion: 'reduce' }); /** With a network and without one. */ if (k % 2 === 0) await garden(page, town()); await open(page, PLACES[(seed * 7) % PLACES.length] ?? ''); const did = await storm(page, seed); await still(page, 1500); const story = `CHAOS_SEED=${SEED}, ${k + 1}: ${did.join(' · ')}`;
  // It is still there, it is not wider than the window and nothing that was held is held any more. On a phone the open menu lies where the name is.
  if (await page.locator('html[data-menu]').count()) await page.keyboard.press('Escape'); expect(new URL(page.url()).pathname, story).toBe('/'); await expect(page.getByRole('button', { name: 'Budlum' }), story).toBeVisible(); expect(await page.evaluate(() => [document.documentElement.scrollWidth - window.innerWidth, document.querySelectorAll('html[data-draws]').length, document.querySelectorAll('.land.is-held').length, document.querySelectorAll('.sheet[data-leaves]').length]), story).toEqual([0, 0, 0, 0]);
  // And it does what it always does: one leaves whatever is open, the name leads home, the land is painted, and a wallet can be looked at.
  await page.setViewportSize({ width: 1440, height: 900 }); await page.evaluate(() => { location.hash = ''; }); await still(page, 700); await page.getByRole('button', { name: 'Budlum' }).click(); await still(page, 2200); await expect(page.locator('.sheet:not(.is-land):not([data-leaves])'), story).toHaveCount(0);
  expect(await painted(page, 'canvas.land-life'), story).toBeGreaterThan(2000);
  /** Whoever is still in the search leaves that first. */ await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); location.hash = 'wallet/beyza.example'; }); await expect(page.locator('.sheet.is-wallet:not([data-leaves])'), story).toContainText('Beyza'); await page.keyboard.press('Escape'); await expect.poll(() => new URL(page.url()).hash, story).toBe('');
});

/** Up to three fingers, that come, move and go as they like. */
async function fingers(hand: CDPSession, page: Page, seed: number): Promise<string[]> {
  const next = chance(seed); const whole = (most: number) => Math.floor(next() * most); const did: string[] = []; let size = { width: 390, height: 844 }; let down: { x: number; y: number; id: number }[] = []; let id = 0; const says = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: typeof down) => hand.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  for (let i = 0; i < DEEDS; i++) {
    const what = next(); if (what < 0.3) { const [x, y] = [whole(size.width), whole(size.height)]; did.push(`tap ${x} ${y}`); if (down.length) { down = []; await says('touchEnd', []); } await page.touchscreen.tap(x, y); }
    else if (what < 0.5 && down.length < 3) { down.push({ x: whole(size.width), y: whole(size.height), id: id++ }); did.push(`finger ${down.length} at ${down.at(-1)!.x} ${down.at(-1)!.y}`); await says('touchStart', down); }
    else if (what < 0.74 && down.length) { down = down.map((one) => ({ ...one, x: Math.max(0, Math.min(size.width - 1, one.x + whole(240) - 120)), y: Math.max(0, Math.min(size.height - 1, one.y + whole(240) - 120)) })); did.push(`${down.length} move`); await says('touchMove', down); }
    else if (what < 0.86 && down.length) { const gone = next() < 0.15; const which = whole(down.length); down = gone ? [] : down.filter((_, k) => k !== which); did.push(gone ? 'taken away' : `${down.length} left`); /** A finger that is missing in the next list was lifted. */ await says(gone ? 'touchCancel' : down.length ? 'touchMove' : 'touchEnd', down); }
    else if (what < 0.92) { const to = PLACES[whole(PLACES.length)]!; did.push(`#${to}`); await page.evaluate((hash) => { location.hash = hash; }, to); }
    else if (what < 0.95) { did.push('back'); await page.evaluate(() => { if ((window as unknown as { navigation: { canGoBack: boolean } }).navigation.canGoBack) history.back(); }); }
    else { size = size.width < size.height ? { width: 844, height: 390 } : { width: 390, height: 844 }; if (down.length) { down = []; await says('touchCancel', []); } did.push(`${size.width}×${size.height}`); await page.setViewportSize(size); }
    if (next() < 0.35) await page.waitForTimeout(whole(420));
  } if (down.length) await says('touchEnd', []); return did;
}
/** Two fingers can bring the whole page closer, as they can everywhere. Whoever did that gets out again, wherever they lay them. */
async function apart(hand: CDPSession, page: Page): Promise<void> { const near = () => page.evaluate(() => window.visualViewport?.scale ?? 1); for (let i = 0; i < 6 && (await near()) > 1.02; i++) { const two = (far: number) => [{ x: 195, y: 422 - far, id: 90 }, { x: 195, y: 422 + far, id: 91 }]; await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: two(330) }); for (let far = 300; far >= 40; far -= 20) await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: two(far) }); await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400); } expect(await near()).toBeLessThan(1.02); }
for (let k = 0; k < 2; k++) test(`however many fingers lie on the page, it is the page again afterwards (${k + 1})`, async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'there are no fingers'); test.setTimeout(100_000 + DEEDS * 800); page.on('popup', (other) => { void other.close(); }); const seed = SEED + k * 97; if (k) await garden(page, town()); await open(page, PLACES[(seed * 5) % PLACES.length] ?? ''); const hand = await page.context().newCDPSession(page); const did = await fingers(hand, page, seed); await page.setViewportSize({ width: 390, height: 844 }); await still(page, 1500); await apart(hand, page); const story = `CHAOS_SEED=${SEED}, ${k + 1}: ${did.join(' · ')}`;
  expect(new URL(page.url()).pathname, story).toBe('/'); expect(await page.evaluate(() => [document.documentElement.scrollWidth - window.innerWidth, document.querySelectorAll('html[data-draws]').length, document.querySelectorAll('.land.is-held').length, document.querySelectorAll('.sheet[data-leaves]').length]), story).toEqual([0, 0, 0, 0]); await page.evaluate(() => { location.hash = ''; }); await still(page, 700); await page.getByRole('button', { name: 'Budlum' }).tap(); await still(page, 2200); await expect(page.locator('.sheet:not(.is-land):not([data-leaves])'), story).toHaveCount(0); expect(await painted(page, 'canvas.land-life'), story).toBeGreaterThan(2000);
  // One finger moves the land again, and only as far as it goes. The one that lies on the flower strokes it instead.
  const y = ((await flower(page))?.y ?? 0) < 480 ? 640 : 300;
  const at = () => page.locator('.land').getAttribute('data-at'); const before = await at(); const lie = page.evaluate(() => new Promise<number>((go) => { window.addEventListener('touchstart', (event) => { go(event.touches.length); }, { capture: true, once: true }); })); await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y }] }); for (let i = 1; i <= 6; i++) await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300 - i * 20, y }] }); await page.waitForTimeout(150); await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await still(page, 1500); /** Now and then the browser goes on believing in a finger that was lifted long ago, and tells no page of any other: that is not this one's doing. */ if ((await lie) === 1) expect(await at(), story).not.toBe(before);
});
