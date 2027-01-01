/** The game on the land: from the key into it, and by the cross out of it. */
import type { Page } from '@playwright/test';
import { expect, key, open, sheet, still, test } from './help.ts';

const PLAYS = /^goes$/;
const SEED = 914; const EATEN = '2'; /** Where a gap lies across the way to the right. */ const LINE = 21;
/** The same game each time: somebody to eat stands right on the way to the right, and behind them there is a gap. */
const same = (page: Page) => page.addInitScript((seed) => { Math.random = () => seed / 2 ** 31; }, SEED);
/** The sign of the mini games lays them beside the key, and the snake is one of them. */
const plays = async (page: Page) => { await sheet(page, 'own').getByRole('button', { name: 'Mini games' }).click(); await sheet(page, 'own').getByRole('button', { name: 'Yılan' }).click(); };
test('the mini games are four cubes in four colours, and a press lays the games beside the key and takes them back', async ({ page }) => {
  await open(page, 'own'); const own = sheet(page, 'own'); const sign = own.getByRole('button', { name: 'Mini games' }); const snake = own.getByRole('button', { name: 'Yılan' }); await expect(snake).toHaveCount(0); expect(new Set(await sign.locator('.mini-cube').evaluateAll((all) => all.map((one) => getComputedStyle(one).filter))).size).toBe(4); await expect(sign).toHaveAttribute('aria-expanded', 'false');
  await sign.click(); await expect(sign).toHaveAttribute('aria-expanded', 'true'); await expect(own.locator('.mini-spot')).toHaveCount(3); await still(page, 700); const [lock, box] = [await key(page).boundingBox(), await snake.boundingBox()]; const gap = (box?.x ?? 0) - (lock?.x ?? 0) - (lock?.width ?? 0); expect(gap).toBeGreaterThan(-4); expect(gap).toBeLessThan(60); expect(Math.abs((box?.y ?? 0) + (box?.height ?? 0) / 2 - (lock?.y ?? 0) - (lock?.height ?? 0) / 2)).toBeLessThan(10);
  /** Each of them stands exactly where four cubes of the ground were, two by two. */ const off = await own.locator('.mini-spot').evaluateAll((all) => { const style = getComputedStyle(document.documentElement); const [c, x0, y0] = ['--c', '--x0', '--y0'].map((name) => Number.parseFloat(style.getPropertyValue(name))); const from = (at: number) => Math.abs(at - Math.round(at)); return all.flatMap((one) => { const { x, y, width, height } = one.getBoundingClientRect(); return [from((x - x0) / c), from((y - y0) / c), Math.abs(width / c - 2), Math.abs(height / c - 2)]; }); }); expect(Math.max(...off)).toBeLessThan(0.02);
  /** Beside an app that lies there already it takes the next place. */ await own.getByRole('button', { name: 'Garden' }).focus(); await page.keyboard.press('ArrowDown'); await expect(own.locator('.app-spot.is-docked')).toHaveCount(1); expect((await snake.boundingBox())?.x ?? 0).toBeGreaterThan((box?.x ?? 0) + (box?.width ?? 0)); await sign.click(); await expect(snake).toHaveCount(0);
});
test('whoever presses anything else takes the games away from the key again', async ({ page }) => {
  await open(page, 'own'); const own = sheet(page, 'own'); const sign = own.getByRole('button', { name: 'Mini games' }); const games = page.locator('.mini-spot'); for (const press of [() => page.mouse.click(300, 500), () => page.mouse.click(1000, 640), () => page.getByRole('button', { name: 'Menü' }).click()]) { if (!(await own.count())) await open(page, 'own'); await sign.click(); await expect(games).toHaveCount(3); await press(); await expect(games).toHaveCount(0); await page.keyboard.press('Escape'); await still(page, 700); }
});
test('four cubes behind the key lead into the game, a key begins it, and the cross leads out', async ({ page }) => {
  await open(page); await key(page).click(); await sheet(page, 'own').getByRole('button', { name: 'Mini games' }).click(); const sign = sheet(page, 'own').getByRole('button', { name: 'Yılan' }); await expect(sign.locator('.game-cube')).toHaveCount(4); await still(page, 700); await sign.click(); await expect(page).toHaveURL(/#game$/); const game = page.getByTestId('game'); await expect(game).toHaveAttribute('aria-label', 'Yılan 000'); await expect(game).toHaveAttribute('data-now', 'waits'); await still(page, 700);
  // The numbers are as long as two cubes and no higher than one, and the ground under them is whole.
  const [box, cell] = [await game.locator('.digits').boundingBox(), await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--c')))]; expect(Math.abs((box?.width ?? 0) - 2 * cell)).toBeLessThan(1); expect(box?.height ?? 99).toBeLessThanOrEqual(cell);
  await page.keyboard.press('ArrowDown'); await expect(game).toHaveAttribute('data-now', PLAYS); await expect.poll(async () => Number((await page.locator('.land').getAttribute('data-at'))?.split(' ')[1])).toBeLessThan(-3);
  await page.locator('.find .turns').click(); await expect(page).toHaveURL(/\/\?look=dark$/); await expect(game).toHaveCount(0); await expect(page.locator('.find .turns')).not.toHaveClass(/is-on/); await expect(page.locator('.land')).toHaveAttribute('data-at', '0 0');
});
test('it eats, falls, and begins where it began', async ({ page }) => {
  await same(page); await open(page, 'game'); const game = page.getByTestId('game'); await page.keyboard.press('ArrowRight'); await expect(game).toHaveAttribute('data-eaten', EATEN); await expect(game).toHaveAttribute('aria-label', `Yılan ${EATEN.padStart(3, '0')}`);
  // While the menu is open it waits.
  await page.getByRole('button', { name: 'Menü' }).click(); await still(page, 300); const at = await page.locator('.land').getAttribute('data-at'); await still(page, 600); await expect(page.locator('.land')).toHaveAttribute('data-at', at ?? ''); await page.keyboard.press('Escape');
  await expect(game).toHaveAttribute('data-now', 'falls', { timeout: 40_000 }); const fell = Date.now(); await expect(game).toHaveAttribute('data-now', 'waits', { timeout: 8000 }); expect(Date.now() - fell).toBeGreaterThan(3500); await expect(game).toHaveAttribute('data-eaten', '0'); await expect(page.locator('.land')).toHaveAttribute('data-at', '0 0');
});
test('out of the game the cross leads onto the land, wherever one came from, and whoever comes back at once begins at nothing', async ({ page }) => {
  await same(page); await open(page, 'wallet/beyza.bud'); await key(page).click(); await plays(page); const game = page.getByTestId('game'); await still(page, 900); await page.keyboard.press('ArrowRight'); await expect(game).toHaveAttribute('data-eaten', EATEN); await page.locator('.find .turns').click(); await expect(page).toHaveURL(/\/\?look=dark$/); await page.evaluate(() => { location.hash = 'game'; }); await expect(sheet(page, 'game').getByTestId('game')).toHaveAttribute('aria-label', 'Yılan 000');
});
/** Where the snake is by now, from the picture on in which it is there. */
const gets = (page: Page, x: number) => page.waitForFunction((far) => Number(document.querySelector<HTMLElement>('.land')?.dataset.at?.split(' ')[0]) >= far, x, { polling: 'raf' });
for (const [how, press] of [['the space bar', (page: Page) => page.keyboard.press('Space')], ['a click', (page: Page) => page.mouse.click(500, 700)], ['the right button', (page: Page) => page.mouse.click(500, 700, { button: 'right' })]] as const) test(`with ${how} it jumps over a gap, and D leads it there`, async ({ page }) => {
  await same(page); await open(page); await page.evaluate(() => { document.addEventListener('contextmenu', (event) => { document.documentElement.dataset.opens = String(!event.defaultPrevented); setTimeout(() => { document.documentElement.dataset.opens = String(!event.defaultPrevented); }); }); }); await key(page).click(); await plays(page); const game = page.getByTestId('game'); await still(page, 900);
  await page.keyboard.press('d'); await expect(game).toHaveAttribute('data-now', PLAYS); await gets(page, LINE - 1); await press(page); await gets(page, LINE + 2); await expect(page).toHaveURL(/#game$/); if (how === 'the right button') await expect(page.locator('html')).toHaveAttribute('data-opens', 'false');
});
test('W, A, S and D lead it wherever the arrows do', async ({ page }) => {
  for (const [letter, which, side] of [['w', 1, 1], ['a', 0, -1], ['s', 1, -1], ['D', 0, 1]] as const) { await open(page, 'game'); await page.keyboard.press(letter); await expect.poll(async () => side * Number((await page.locator('.land').getAttribute('data-at'))?.split(' ')[which])).toBeGreaterThan(3); await page.goto('about:blank'); }
});
test('the mouse leads it nowhere: not before it begins, and not while it goes', async ({ page }) => {
  await same(page); await open(page, 'game'); const game = page.getByTestId('game'); const goes = async () => { for (const [x, y] of [[300, 300], [1100, 700], [700, 200], [700, 800]]) await page.mouse.move(x, y, { steps: 4 }); }; await goes(); await page.mouse.click(700, 600); await still(page, 300); await expect(game).toHaveAttribute('data-now', 'waits');
  await page.keyboard.press('ArrowRight'); await expect(game).toHaveAttribute('data-now', PLAYS); await goes(); await gets(page, 12); expect((await page.locator('.land').getAttribute('data-at'))?.split(' ')[1]).toMatch(/^(?:-1|0|1)$/);
});
