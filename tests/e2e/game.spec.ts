/** The game on the land: from the key into it, and by the cross out of it. */
import type { Page } from '@playwright/test';
import { expect, key, open, sheet, still, test } from './help.ts';

const PLAYS = /^goes$/;
const SEED = 914; const EATEN = '2';
/** The same game each time: somebody to eat stands right on the way to the right, and behind them there is a gap. */
const same = (page: Page) => page.addInitScript((seed) => { Math.random = () => seed / 2 ** 31; }, SEED);
test('four cubes behind the key lead into the game, the hand begins it, and the cross leads out', async ({ page }) => {
  await open(page); await key(page).click(); const sign = sheet(page, 'own').getByRole('button', { name: 'Yılan' }); await expect(sign.locator('.game-cube')).toHaveCount(4); await still(page, 700); await sign.click(); await expect(page).toHaveURL(/#game$/); const game = page.getByTestId('game'); await expect(game).toHaveAttribute('aria-label', 'Yılan 000'); await expect(game).toHaveAttribute('data-now', 'waits'); await still(page, 700);
  // The numbers are as long as two cubes and no higher than one, and the ground under them is whole.
  const [box, cell] = [await game.locator('.digits').boundingBox(), await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--c')))]; expect(Math.abs((box?.width ?? 0) - 2 * cell)).toBeLessThan(1); expect(box?.height ?? 99).toBeLessThanOrEqual(cell);
  await page.mouse.move(700, 600); await page.mouse.move(700, 660, { steps: 4 }); await expect(game).toHaveAttribute('data-now', PLAYS); await expect.poll(async () => Number((await page.locator('.land').getAttribute('data-at'))?.split(' ')[1])).toBeLessThan(-3);
  await page.locator('.find .turns').click(); await expect(page).toHaveURL(/\/\?look=dark$/); await expect(game).toHaveCount(0); await expect(page.locator('.find .turns')).not.toHaveClass(/is-on/); await expect(page.locator('.land')).toHaveAttribute('data-at', '0 0');
});
test('it eats, falls, and begins where it began', async ({ page }) => {
  await same(page); await open(page, 'game'); const game = page.getByTestId('game'); await page.keyboard.press('ArrowRight'); await expect(game).toHaveAttribute('data-eaten', EATEN); await expect(game).toHaveAttribute('aria-label', `Yılan ${EATEN.padStart(3, '0')}`);
  // While the menu is open it waits.
  await page.getByRole('button', { name: 'Menü' }).click(); await still(page, 300); const at = await page.locator('.land').getAttribute('data-at'); await still(page, 600); await expect(page.locator('.land')).toHaveAttribute('data-at', at ?? ''); await page.keyboard.press('Escape');
  await expect(game).toHaveAttribute('data-now', 'falls', { timeout: 40_000 }); const fell = Date.now(); await expect(game).toHaveAttribute('data-now', 'waits', { timeout: 8000 }); expect(Date.now() - fell).toBeGreaterThan(3500); await expect(game).toHaveAttribute('data-eaten', '0'); await expect(page.locator('.land')).toHaveAttribute('data-at', '0 0');
});
test('out of the game the cross leads onto the land, wherever one came from, and whoever comes back at once begins at nothing', async ({ page }) => {
  await same(page); await open(page, 'wallet/beyza.bud'); await key(page).click(); await sheet(page, 'own').getByRole('button', { name: 'Yılan' }).click(); const game = page.getByTestId('game'); await still(page, 900); await page.keyboard.press('ArrowRight'); await expect(game).toHaveAttribute('data-eaten', EATEN); await page.locator('.find .turns').click(); await expect(page).toHaveURL(/\/\?look=dark$/); await page.evaluate(() => { location.hash = 'game'; }); await expect(sheet(page, 'game').getByTestId('game')).toHaveAttribute('aria-label', 'Yılan 000');
});
