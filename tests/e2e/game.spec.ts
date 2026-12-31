/** The game on the land: from the key into it, and by the cross out of it. */
import { expect, key, open, sheet, still, test } from './help.ts';

const PLAYS = /^goes$/;
test('four cubes behind the key lead into the game, the hand begins it, and the cross leads out', async ({ page }) => {
  await open(page); await key(page).click(); const sign = sheet(page, 'own').getByRole('button', { name: 'Yılan' }); await expect(sign.locator('.game-cube')).toHaveCount(4); await still(page, 700); await sign.click(); await expect(page).toHaveURL(/#game$/); const game = page.getByTestId('game'); await expect(game).toHaveAttribute('aria-label', 'Yılan 000'); await expect(game).toHaveAttribute('data-now', 'waits'); await expect(game.locator('.digits')).toHaveCount(3); await still(page, 700);
  await page.mouse.move(700, 600); await page.mouse.move(700, 660, { steps: 4 }); await expect(game).toHaveAttribute('data-now', PLAYS); await expect.poll(async () => Number((await page.locator('.land').getAttribute('data-at'))?.split(' ')[1])).toBeLessThan(-3);
  await page.locator('.find .turns').click(); await expect(page).toHaveURL(/\/\?look=dark$/); await expect(game).toHaveCount(0); await expect(page.locator('.find .turns')).not.toHaveClass(/is-on/); await expect(page.locator('.land')).toHaveAttribute('data-at', '0 0');
});
test('it eats, falls, and begins where it began', async ({ page }) => {
  await open(page, 'game'); const game = page.getByTestId('game'); await page.keyboard.press('ArrowRight'); await expect(game).toHaveAttribute('data-eaten', '2'); await expect(game).toHaveAttribute('aria-label', 'Yılan 002');
  // While the menu is open it waits.
  await page.getByRole('button', { name: 'Menü' }).click(); await still(page, 300); const at = await page.locator('.land').getAttribute('data-at'); await still(page, 600); await expect(page.locator('.land')).toHaveAttribute('data-at', at ?? ''); await page.keyboard.press('Escape');
  await expect(game).toHaveAttribute('data-now', 'falls', { timeout: 40_000 }); await expect(game).toHaveAttribute('data-now', 'waits', { timeout: 8000 }); await expect(game).toHaveAttribute('data-eaten', '0'); await expect(page.locator('.land')).toHaveAttribute('data-at', '0 0');
});
test('out of the game the cross leads onto the land, wherever one came from, and whoever comes back at once begins at nothing', async ({ page }) => {
  await open(page, 'wallet/beyza.bud'); await key(page).click(); await sheet(page, 'own').getByRole('button', { name: 'Yılan' }).click(); const game = page.getByTestId('game'); await still(page, 900); await page.keyboard.press('ArrowRight'); await expect(game).toHaveAttribute('data-eaten', '2'); await page.locator('.find .turns').click(); await expect(page).toHaveURL(/\/\?look=dark$/); await page.evaluate(() => { location.hash = 'game'; }); await expect(sheet(page, 'game').getByTestId('game')).toHaveAttribute('aria-label', 'Yılan 000');
});
