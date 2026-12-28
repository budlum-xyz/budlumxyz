/** What stays, stays; what goes, goes somewhere; and what comes, comes from somewhere. */
import { cube, expect, kept, open, sheet, still, test } from './help.ts';

test('whoever one points at is said beside their cube, and only as long as one does', async ({ page }) => {
  await open(page); const at = await cube(page, 5, 2); await page.mouse.move(at.x, at.y, { steps: 3 }); const name = page.locator('.pointed'); await expect(name).toContainText('Beyza'); await expect(name).toContainText('x 5  y 2'); await still(page, 500);
  // It stands beside the cube, not on it.
  const box = await name.boundingBox(); const half = 12; expect(box && (box.x > at.x + half - 2 || box.x + box.width < at.x - half + 2 || box.y > at.y + half - 2 || box.y + box.height < at.y - half + 2)).toBe(true); await page.mouse.move(300, 300, { steps: 3 }); await expect(name).toHaveCount(0);
});
/** Presses something, and says where something of the next page is in its first picture. */
const begins = (page: Parameters<typeof open>[0], press: string, what: string) => page.evaluate(async ([a, b]) => { document.querySelector<HTMLElement>(a)?.click(); const next = () => new Promise((done) => { requestAnimationFrame(done); }); let one: Element | null = null; for (let i = 0; i < 30 && !one; i++) { await next(); one = document.querySelector(b); } const box = one?.getBoundingClientRect(); return box ? { x: box.x, y: box.y, height: box.height } : null; }, [press, what] as const);
const near = (a: { x: number; y: number } | null, b: { x: number; y: number } | null, far = 14) => { expect(a).not.toBeNull(); expect(b).not.toBeNull(); expect(Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0))).toBeLessThan(far); };
test('what one has in BUD goes to its line among the tokens, and back', async ({ page }) => {
  await open(page, 'wallet/beyza.bud'); await still(page); const amount = '.sheet:not([data-leaves]) .amount'; const before = await page.locator(amount).first().boundingBox(); near(await begins(page, '.leads', '.token-line .amount'), before); await still(page, 900); const there = await page.locator('.token-line .amount').first().boundingBox(); expect((there?.x ?? 0) - (before?.x ?? 0)).toBeGreaterThan(30); await expect(sheet(page, 'wallet').locator('.token-line')).toHaveCount(3);
  await page.keyboard.press('Escape'); await still(page, 900); near(await page.locator(amount).first().boundingBox(), before, 2);
});
test('a transfer is made of its line, and goes back into it', async ({ page }) => {
  await open(page, 'wallet/beyza.bud/transfers'); await still(page); const sign = '.line-row:nth-child(2) [data-part$=" what"]'; const before = await page.locator(sign).boundingBox(); near(await begins(page, '.line-row:nth-child(2) .line-open', '.approval ~ *, [data-part$=" what"]:not(.line-row *)'), before, 40); await still(page, 1500); await expect(page).toHaveURL(/#transfer\//); await expect(sheet(page, 'transfer')).toContainText('Merve');
  await page.keyboard.press('Escape'); await still(page, 1200); near(await page.locator(sign).boundingBox(), before, 2); await expect(page.locator('.line-row')).not.toHaveCount(0);
});
test('a wallet that is kept goes to the key, and nothing of it is left on its way', async ({ page }) => {
  await open(page, 'wallet/beyza.bud'); await still(page, 600); await page.getByRole('button', { name: 'Kaydet', exact: true }).click(); await expect(page.locator('.page > .head')).toHaveCount(1); await expect(page.locator('.page > .head')).toHaveCount(0, { timeout: 4000 }); expect((await kept(page)).wallets).toHaveLength(1); await expect(page.locator('.sheet .head')).toHaveCount(1);
});
test('whoever goes behind the ground takes the head along, and brings it back', async ({ page }) => {
  await open(page, 'wallet/beyza.bud'); await still(page, 600); const head = page.getByTestId('head'); const before = await head.boundingBox(); await page.getByRole('button', { name: 'arkası' }).click(); await expect(page.locator('.sheet[data-leaves] .head.is-through')).toHaveCount(1); await expect(page.getByTestId('behind')).toBeVisible(); await expect(page.locator('.sheet .head')).toHaveCount(0, { timeout: 4000 });
  await page.keyboard.press('Escape'); await expect(head).toHaveClass(/is-through/); await still(page, 1500); near(await head.boundingBox(), before, 2); await expect(sheet(page, 'wallet')).toContainText('Beyza');
});
test('the land wakes: the face first, then the rest; whoever does something meanwhile does not wait', async ({ page }) => {
  await page.goto('/?look=dark'); const main = page.locator('.page'); await expect(main).toHaveClass(/is-waking/); await page.keyboard.press('Tab'); await expect(main).not.toHaveClass(/is-waking/); await expect(page.locator('.name')).toHaveCSS('opacity', '1'); await page.goto('/?look=dark#wallet/beyza.bud'); await expect(sheet(page, 'wallet')).toContainText('Beyza'); await expect(main).not.toHaveClass(/is-waking/);
});
