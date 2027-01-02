/** What happens to a page that is really used: two keys at once, something in the browser that cannot be read, a hand that lets go somewhere else. */
import type { Page } from '@playwright/test';
import { expect, flower, kept, key, open, sheet, still, test } from './help.ts';

/** So many steps back, all in the same moment. */
const escapes = (page: Page, many: number) => page.evaluate((n) => { for (let i = 0; i < n; i++) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); }, many);
const go = (page: Page, hash: string) => page.evaluate((to) => { location.hash = to; }, hash);

test('two steps back at once are two steps, and none of them leads out of the page', async ({ page }) => {
  await page.goto('about:blank'); await open(page); await key(page).click(); await expect(page).toHaveURL(/#own$/); await still(page, 300); await escapes(page, 2); await still(page, 700); expect(page.url()).toMatch(/\/\?look=dark$/); await expect(page.getByRole('button', { name: 'Budlum' })).toBeVisible();
  // From two pages in, two steps lead out again, and three do not lead further.
  await open(page, ''); await key(page).click(); await page.getByRole('button', { name: 'Zaten bir cüzdanım var' }).click(); await expect(page).toHaveURL(/#known$/); await still(page, 300); await escapes(page, 2); await expect(page).toHaveURL(/\/\?look=dark$/); await still(page, 500); await key(page).click(); await page.getByRole('button', { name: 'Zaten bir cüzdanım var' }).click(); await still(page, 300); await escapes(page, 5); await still(page, 700); expect(page.url()).toMatch(/\/\?look=dark$/);
});
test('whoever goes on in the moment of a step back gets where they go', async ({ page }) => {
  await open(page); await key(page).click(); await expect(page).toHaveURL(/#own$/); await still(page, 300); await page.evaluate(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); document.querySelector<HTMLButtonElement>('.sheet.is-own .button.is-quiet')?.click(); }); await still(page, 700); await expect(page).toHaveURL(/#known$/); await expect(sheet(page, 'known')).toHaveCount(1); await page.keyboard.press('Escape'); await expect(page).toHaveURL(/\/\?look=dark$/);
});
test('one wallet that cannot be read does not take the others with it', async ({ page }) => {
  const mine = 'ab'.repeat(32); const other = 'cd'.repeat(32); await page.addInitScript(([a, b]) => { if (!localStorage.getItem('budlum.kept')) localStorage.setItem('budlum.kept', JSON.stringify({ wallets: [null, 7, { address: 5 }, { address: a, name: 7, x: 46, y: 11, role: 'king', mine: true, told: 'much' }, { address: b, name: 'selin.bud', x: 60.5, y: 2, mine: false }, { address: b, name: 'selin.bud', x: 60, y: 2, mine: false }, { address: b, name: 'selin.bud', x: 60, y: 2, mine: false }], first: 9, apps: ['garden', 4, null], dock: 'garden' })); }, [mine, other] as const);
  await open(page, 'own'); const own = sheet(page, 'own'); await expect(own).toContainText('x 47 y 12'); await expect(own.locator('.saved')).toHaveCount(1); await expect(own.locator('.saved')).toContainText('Selin'); const garden = own.getByRole('button', { name: 'Garden' }); await garden.focus(); await page.keyboard.press('ArrowDown'); await expect(own.locator('.app-spot.is-docked')).toHaveCount(1); expect((await kept(page)).wallets?.map((one) => one.address)).toEqual([mine, other]);
});
test('a page left while an app is drawn is no longer drawn on', async ({ page }) => {
  await open(page, 'own'); await still(page); const icon = await sheet(page, 'own').getByRole('button', { name: 'Garden' }).boundingBox(); const [x, y] = [(icon?.x ?? 0) + 30, (icon?.y ?? 0) + 30]; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y + 40, { steps: 4 }); await expect(page.locator('html[data-draws]')).toHaveCount(1); await page.keyboard.press('Escape'); await still(page); await page.mouse.up(); await expect(page.locator('html[data-draws]')).toHaveCount(0);
});
test('a hand that let go somewhere else moves nothing any more', async ({ page }) => {
  await open(page, 'map/beyza.example'); await still(page); const cross = await sheet(page, 'map').getByRole('button', { name: 'Kapat' }).boundingBox(); await page.mouse.move(300, 760); await page.mouse.down(); await page.mouse.move((cross?.x ?? 0) + 10, (cross?.y ?? 0) + 10, { steps: 6 }); await page.mouse.up(); await go(page, 'map/beyza.example/elif.example/leyla.example/deniz.example/1:kerem.example'); const mark = page.locator('.thread-mark'); await expect(mark).toBeVisible(); await still(page, 1500);
  const at = async () => { const box = await mark.boundingBox(); return [Math.round(box?.x ?? 0), Math.round(box?.y ?? 0)]; }; await page.mouse.move(400, 500); for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -120); await still(page, 300); const before = await at(); await page.mouse.move(560, 380, { steps: 8 }); await still(page, 300); expect(await at()).toEqual(before);
});
test('a page that becomes wide behind the ground has the wallet beside its stones, and a narrow one has not', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await open(page, 'map/beyza.example'); const wallet = sheet(page, 'map').getByRole('button', { name: 'Kapat' }); await expect(page.locator('.small-wallet')).toBeVisible(); await expect(wallet).toHaveCount(0); await page.setViewportSize({ width: 1440, height: 900 }); await still(page); await expect(wallet).toBeVisible(); await expect(page.locator('.small-wallet')).toHaveCount(0); await page.setViewportSize({ width: 390, height: 844 }); await still(page); await expect(wallet).toHaveCount(0); await expect(page.locator('.small-wallet')).toBeVisible();
});
test('the flower stands on its cube, as large as one, after the window changed its size', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 }); await open(page); await expect.poll(() => flower(page)).not.toBeNull(); await still(page, 1500); const at = await flower(page); await page.setViewportSize({ width: 1920, height: 1080 }); await open(page); await expect.poll(() => flower(page)).not.toBeNull(); await still(page, 1500);
  const off = async () => { const now = await flower(page); return now && at ? Math.round(Math.hypot(now.x - at.x, now.y - at.y)) : 999; }; expect(await off()).toBeGreaterThan(100); await page.setViewportSize({ width: 1280, height: 720 }); await still(page, 1500); expect(await off()).toBeLessThan(12);
});
test('a place beyond the land is said to be none, and nothing is asked for out there', async ({ page }) => {
  await page.goto('/?look=dark#at/99999999,1'); await expect(page.getByRole('button', { name: 'Budlum' })).toBeVisible(); await expect(page.locator('.sheet:not(.is-land)')).toHaveCount(0); await page.evaluate(() => { location.hash = 'open/2000000,4'; }); await still(page, 400); await expect(page.locator('.sheet:not(.is-land)')).toHaveCount(0);
  // The last cube there is can still be looked at.
  await open(page, 'at/999999,999999'); await expect(page.locator('.land')).toHaveAttribute('data-at', /^99\d{4} 99\d{4}$/); await page.mouse.move(700, 450); await page.mouse.wheel(300, -300); await still(page, 600);
});
