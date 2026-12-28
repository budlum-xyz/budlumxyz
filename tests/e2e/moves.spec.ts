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
test('whoever turns round half-way is not carried on: the head goes back from where it is', async ({ page }) => {
  // Picture by picture it goes on from where it was: nowhere it is faster than something that moves.
  await open(page); const fast = await page.evaluate(async () => { const next = () => new Promise<number>((done) => { requestAnimationFrame(done); }); location.hash = 'wallet/beyza.bud'; let had: readonly [number, number, number] | null = null; let most = 0; let many = 0; const start = performance.now(); let turned = false; for (;;) { const t = await next(); if (!turned && t - start > 320) { turned = true; history.back(); } const box = document.querySelector('.sheet .head')?.getBoundingClientRect(); if (box) { many += 1; if (had) most = Math.max(most, Math.hypot(box.x - had[1], box.y - had[2]) / Math.max(8, t - had[0])); had = [t, box.x, box.y]; } else if (turned) return { most, many }; if (t - start > 4000) return { most: 99, many }; } });
  expect(fast.many).toBeGreaterThan(8); expect(fast.most).toBeLessThan(3.4);
  await page.evaluate(() => { location.hash = 'wallet/beyza.bud'; }); await still(page, 1500); const before = await page.getByTestId('head').boundingBox(); await page.evaluate(() => { location.hash = 'map/beyza.bud'; }); await page.waitForTimeout(350); await page.goBack(); await still(page, 1300); near(await page.getByTestId('head').boundingBox(), before, 2);
});
test('the ground has its new colours at once, and the face looks at it with open eyes', async ({ page }) => {
  await open(page); await page.getByRole('button', { name: 'zemin' }).click(); await page.getByRole('button', { name: 'beyaz' }).click(); await expect(page.locator('html')).toHaveAttribute('data-ground', 'light'); await still(page, 900); await expect(page.getByRole('button', { name: 'beyaz' })).toHaveAttribute('aria-pressed', 'true');
  // His cubes are green on white, as on black; the lines are dark there.
  const eye = await cube(page, -5, 3); const seen = await page.evaluate(([x, y]) => { const canvas = document.querySelector<HTMLCanvasElement>('.land canvas'); const pen = canvas?.getContext('2d'); if (!canvas || !pen) return null; const k = canvas.width / canvas.clientWidth; return [...pen.getImageData(Math.round(x * k) - 3, Math.round(y * k) - 3, 1, 1).data]; }, [eye.x, eye.y] as const); expect(seen?.[3]).toBeGreaterThan(200); expect(seen?.[1] ?? 0).toBeGreaterThan((seen?.[2] ?? 255) + 10);
});
test('the cubes of one menu turn into those of the next, and nothing of them is left', async ({ page }) => {
  await open(page, 'ecosystem'); await still(page); const sign = await page.locator('.pane-sign .who').boundingBox(); const press = (n: number) => page.locator('.places .press').nth(n).click(); const flies = page.locator('.page > [data-flies]');
  // The sign goes to both sides, and each half of it is a token when it is there.
  const first = await page.evaluate(async () => { document.querySelectorAll<HTMLElement>('.places .press')[3].click(); const next = () => new Promise((done) => { requestAnimationFrame(done); }); for (let i = 0; i < 40; i++) { await next(); const all = [...document.querySelectorAll('.page > [data-flies]')].map((one) => one.getBoundingClientRect()); if (all.length) return all.map(({ x, y, width, height }) => ({ x: x + width / 2, y: y + height / 2 })); } return []; });
  expect(first).toHaveLength(2); for (const one of first) near(one, { x: (sign?.x ?? 0) + (sign?.width ?? 0) / 2, y: (sign?.y ?? 0) + (sign?.height ?? 0) / 2 }, 90); await expect(flies).toHaveCount(0); const tokens = page.locator('.sheet:not([data-leaves]) .swap-token > [data-cube]'); await expect(tokens).toHaveCount(2); await expect(page.locator('.sheet:not([data-leaves]) .swap-token .token').first()).toBeVisible();
  // Whoever goes on while they are on their way finds them where they are.
  await press(0); await page.waitForTimeout(160); await press(1); await page.waitForTimeout(160); await press(2); await page.waitForTimeout(160); await press(3); await expect(flies).toHaveCount(0, { timeout: 4000 }); await still(page, 900); await expect(tokens).toHaveCount(2); for (const one of await tokens.all()) { await expect(one).toBeVisible(); await expect(one).toHaveCSS('opacity', '1'); const box = await one.boundingBox(); expect(Math.abs((box?.width ?? 0) - (box?.height ?? 9))).toBeLessThan(2); }
});
test('whoever goes home while the cubes turn takes nothing along, and what flew in leaves like the rest', async ({ page }) => {
  await open(page, 'ecosystem'); await still(page); await page.locator('.places .press').nth(3).click(); await expect(page.locator('.page > [data-flies]')).toHaveCount(2); await page.getByRole('button', { name: 'Budlum' }).click(); await page.waitForTimeout(320); await expect(page.locator('.page > [data-flies]')).toHaveCount(0, { timeout: 50 });
  await page.locator('.places .press').nth(3).click(); await still(page, 900); await page.locator('.places .press').nth(2).click(); await still(page, 1000); const sign = page.locator('.sheet:not([data-leaves]) .pane-sign'); await expect(sign).toBeVisible(); const left = await page.evaluate(async () => { document.querySelector<HTMLElement>('.name')?.click(); await new Promise((done) => { setTimeout(done, 300); }); const one = document.querySelector('.pane-sign'); return one ? Number(getComputedStyle(one).opacity) : 0; }); expect(left).toBeLessThan(0.1);
});
test('cubes the next page needs only later are back until then', async ({ page }) => {
  // Where the goods end up nothing is gone before they come, whatever was open there before.
  await open(page, 'participation'); await still(page); await page.locator('.places .press').nth(0).click(); await page.waitForTimeout(1000);
  const lines = await page.evaluate(() => { const goods = document.querySelector<HTMLElement>('.sheet:not([data-leaves]) .goods'); const canvas = document.querySelector<HTMLCanvasElement>('.land canvas'); const pen = canvas?.getContext('2d'); if (!goods || !canvas || !pen) return -1; const k = canvas.width / canvas.clientWidth; const c = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--c')); const { data } = pen.getImageData(Math.round((goods.offsetLeft + goods.offsetWidth / 2 - c) * k), Math.round((goods.offsetTop + goods.offsetHeight / 2 - c) * k), Math.round(2 * c * k), Math.round(2 * c * k)); let many = 0; for (let i = 3; i < data.length; i += 4) if (data[i] > 8) many += 1; return many / (data.length / 4); });
  expect(lines).toBeGreaterThan(0.05);
});
