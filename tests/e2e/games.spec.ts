/** The two games beside the snake: the stones that come down, and the field without an end. */
import type { Page } from '@playwright/test';
import { Mines, fieldOf } from '../../site/src/world/mines.ts';
import type { Place } from '../../shared/types.ts';
import { expect, key, open, sheet, still, test } from './help.ts';

const SEED = 914; /** The same game each time. */
const same = (page: Page) => page.addInitScript((seed) => { Math.random = () => seed / 2 ** 31; }, SEED);
const from = async (page: Page, name: string) => { await key(page).click(); const own = sheet(page, 'own'); await own.getByRole('button', { name: 'Mini games' }).click(); await still(page, 500); await own.getByRole('button', { name, exact: true }).click(); };
const leaves = async (page: Page, id: string) => { await page.locator('.find .turns').click(); await expect(page).toHaveURL(/\/\?look=dark$/); await expect(page.getByTestId(id)).toHaveCount(0); await expect(page.locator('.find .turns')).not.toHaveClass(/is-on/); };
/** A picture of a part of the page, to tell whether anything there is another. */
const seen = async (page: Page, box: { x: number; y: number; width: number; height: number }) => (await page.screenshot({ clip: box })).toString('base64');

test('behind the key lies Tetris, the first key begins it, and the cross leads out', async ({ page }) => {
  await same(page); await open(page); await from(page, 'Tetris'); await expect(page).toHaveURL(/#tetris$/); const game = page.getByTestId('tetris'); await expect(game).toHaveAttribute('aria-label', 'Tetris 000'); await expect(game).toHaveAttribute('data-now', 'waits'); await still(page, 900);
  await page.keyboard.press('a'); await expect(game).toHaveAttribute('data-now', 'goes'); await leaves(page, 'tetris');
});
for (const [how, drop] of [['the space bar', (page: Page) => page.keyboard.press('Space')], ['a click', (page: Page) => page.mouse.click(1100, 600)]] as const) test(`with ${how} the stones fall, and when the room is full it begins again`, async ({ page }) => {
  await same(page); await open(page, 'tetris'); const game = page.getByTestId('tetris'); await still(page, 600); const ground = { x: 412, y: 640, width: 264, height: 50 }; await drop(page); await expect(game).toHaveAttribute('data-now', 'goes'); /** What was the face is gone from there. */ await still(page, 400); const empty = await seen(page, ground); await drop(page); await still(page, 400); expect(await seen(page, ground)).not.toBe(empty);
  for (let i = 0; i < 30 && (await game.getAttribute('data-now')) === 'goes'; i++) await drop(page); await expect(game).toHaveAttribute('data-now', 'falls'); await expect(game).toHaveAttribute('data-now', 'waits', { timeout: 6000 }); await expect(game).toHaveAttribute('data-points', '0');
});
test('while the menu is open the stones wait, and a press on it lets none fall', async ({ page }) => {
  await same(page); await open(page, 'tetris'); const game = page.getByTestId('tetris'); await page.keyboard.press('ArrowLeft'); await expect(game).toHaveAttribute('data-now', 'goes'); await page.getByRole('button', { name: 'Menü' }).click(); await still(page, 500); const room = { x: 412, y: 120, width: 264, height: 570 }; const had = await seen(page, room); await still(page, 1700); expect(await seen(page, room)).toBe(had); await page.keyboard.press('Escape'); await still(page, 1200); expect(await seen(page, room)).not.toBe(had);
});

/** The same field as on the page, to know what lies where, and where its cubes are seen: half as large again as on the land, round the middle. */
const beside = () => { const game = new Mines(SEED); game.step(1); return game; };
const at = ({ x, y }: Place) => ({ x: 720 + (x + 0.5) * 33, y: 450 - (y + 0.5) * 33 });
const all = Array.from({ length: 64 }, (_, i) => ({ x: (i % 8) - 4, y: Math.floor(i / 8) - 4 }));
const click = async (page: Page, place: Place, button: 'left' | 'right' = 'left') => { const { x, y } = at(place); await page.mouse.click(x, y, { button }); };

test('a press opens the field as far as it goes, and the whole of it brings three others', async ({ page }) => {
  await same(page); await open(page); await from(page, 'Mayın tarlası'); await expect(page).toHaveURL(/#mines$/); const game = page.getByTestId('mines'); await expect(game).toHaveAttribute('aria-label', 'Mayın tarlası 000'); await still(page, 1200); const own = beside(); await click(page, { x: 0, y: 0 }); own.press({ x: 0, y: 0 }); await expect(game).toHaveAttribute('data-opened', String(own.score)); expect(own.score).toBeGreaterThan(8);
  for (const one of all) { if (own.done) break; const had = own.score; if (own.mineAt(one)) continue; own.press(one); if (own.score === had) continue; await click(page, one); await expect(game).toHaveAttribute('data-opened', String(own.score)); } await expect(game).toHaveAttribute('data-done', String(own.done)); expect(own.done).toBeGreaterThan(0);
  /** It is found as it was left. */ const score = String(own.score); await leaves(page, 'mines'); await page.evaluate(() => { location.hash = 'mines'; }); await expect(sheet(page, 'mines').getByTestId('mines')).toHaveAttribute('data-opened', score);
});
test('a flag stands where the other button puts it and keeps the cube shut; whoever presses a gap loses the field', async ({ page }) => {
  await same(page); await open(page, 'mines'); const game = page.getByTestId('mines'); const own = beside(); await click(page, { x: 0, y: 0 }); own.press({ x: 0, y: 0 }); await expect(game).toHaveAttribute('data-opened', String(own.score)); await still(page, 900); const gap = all.find((one) => own.mineAt(one) && fieldOf(one).every((n) => n === 0)); if (!gap) throw new Error('no gap');
  await click(page, gap, 'right'); await still(page, 500); await click(page, gap); await still(page, 300); await expect(game).toHaveAttribute('data-now', 'goes'); await expect(game).toHaveAttribute('data-opened', String(own.score)); await click(page, gap, 'right'); await click(page, gap); await expect(game).toHaveAttribute('data-now', 'lost'); await expect(game).toHaveAttribute('data-now', 'goes', { timeout: 5000 }); /** Nothing was done yet: all of it is gone. */ await expect(game).toHaveAttribute('data-opened', '0');
});
test('the keyboard plays it too: the arrows go from cube to cube, F puts a flag and the space bar opens', async ({ page }) => {
  await same(page); await open(page, 'mines'); const game = page.getByTestId('mines'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('f'); await page.keyboard.press('Space'); await still(page, 300); await expect(game).toHaveAttribute('data-opened', '0'); await page.keyboard.press('f'); await page.keyboard.press('Space'); await expect(game).not.toHaveAttribute('data-opened', '0');
});
test('what was opened is seen, also by whoever goes away and comes back', async ({ page }) => {
  await same(page); await open(page, 'mines'); const game = page.getByTestId('mines'); await still(page, 2600); const field = { x: 590, y: 320, width: 260, height: 260 }; const bare = await seen(page, field);
  /** With the keyboard nothing else moves that would paint the land by chance. */ await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space'); await expect(game).not.toHaveAttribute('data-opened', '0'); await still(page, 1600); await page.mouse.move(40, 860); await still(page, 300); const had = await seen(page, field); expect(had).not.toBe(bare);
  await leaves(page, 'mines'); await still(page, 900); await page.evaluate(() => { location.hash = 'mines'; }); await expect(game).toBeVisible(); await still(page, 3600); /** Only the line round the cube of the keyboard is gone. */ const back = await seen(page, field); expect(back).not.toBe(bare); expect(Math.abs(back.length - had.length)).toBeLessThan(had.length * 0.2);
});
test('the face comes into the game, and after it is over the first stone is there again', async ({ page }) => {
  await same(page); await open(page, 'tetris'); const game = page.getByTestId('tetris'); const top = { x: 412, y: 112, width: 264, height: 60 }; await still(page, 3200); const first = await seen(page, top); await page.keyboard.press('ArrowUp'); await expect(game).toHaveAttribute('data-now', 'goes'); for (let i = 0; i < 30 && (await game.getAttribute('data-now')) === 'goes'; i++) await page.keyboard.press('Space'); await expect(game).toHaveAttribute('data-now', 'falls'); await still(page, 1900); const none = await seen(page, top); await expect(game).toHaveAttribute('data-now', 'waits', { timeout: 6000 }); await still(page, 1200); const again = await seen(page, top); expect(first).not.toBe(none); expect(again).not.toBe(none);
});
test('a window that gets lower or higher takes no game away', async ({ page }) => {
  await same(page); await open(page, 'tetris'); const game = page.getByTestId('tetris'); await still(page, 600); await page.keyboard.press('Space'); await expect(game).toHaveAttribute('data-now', 'goes'); for (let i = 0; i < 3; i++) { await page.keyboard.press('Space'); await still(page, 150); }
  for (const [width, height] of [[1440, 700], [1300, 620], [1900, 1000], [700, 900], [1440, 900]] as const) { await page.setViewportSize({ width, height }); await still(page, 120); if (width > 900) await expect(game).toHaveAttribute('data-now', 'goes'); }
  /** What fell before lies where it lay, on the ground of the room. */ await still(page, 300); const low = await page.evaluate(() => { const paper = document.querySelector<HTMLCanvasElement>('.land-life'); const pen = paper?.getContext('2d'); if (!paper || !pen) return 0; const k = paper.width / window.innerWidth; const { data } = pen.getImageData(412 * k, 600 * k, 264 * k, 110 * k); let many = 0; for (let i = 3; i < data.length; i += 4) if (data[i] > 200) many += 1; return many; }); expect(low).toBeGreaterThan(2000);
});
test('whoever comes closer and goes away again, or pulls at the window, leaves nothing behind', async ({ page }) => {
  await page.addInitScript(() => { const all: WeakRef<HTMLCanvasElement>[] = []; const makes = document.createElement.bind(document); document.createElement = ((name: string, how?: ElementCreationOptions) => { const one = makes(name, how); if (one instanceof HTMLCanvasElement) all.push(new WeakRef(one)); return one; }) as typeof document.createElement; Object.assign(window, { papers: () => all.reduce((sum, one) => { const paper = one.deref(); return sum + (paper ? paper.width * paper.height : 0); }, 0) }); });
  await same(page); await open(page, 'mines'); await still(page, 900); const used = () => page.evaluate(() => (window as unknown as { papers: () => number }).papers()); await page.mouse.click(720, 450);
  const pulls = async () => { await page.mouse.move(720, 450); await page.keyboard.down('Control'); for (const way of [-1, 1, 1, -1]) for (let i = 0; i < 24; i++) await page.mouse.wheel(0, way * 15); await page.keyboard.up('Control'); for (let i = 0; i < 24; i++) await page.setViewportSize({ width: 1440 - Math.abs(12 - i) * 31, height: 900 - Math.abs(12 - i) * 17 }); await page.setViewportSize({ width: 1440, height: 900 }); await still(page, 700); };
  await pulls(); const once = await used(); await pulls(); await pulls(); expect(await used()).toBeLessThan(once * 1.25); /** And it is as fine as the screen again. */ expect(await page.evaluate(() => [...document.querySelectorAll<HTMLCanvasElement>('.land canvas')].map(({ width, height }) => [width, height]))).toEqual([[1440, 900], [1440, 900]]);
});
