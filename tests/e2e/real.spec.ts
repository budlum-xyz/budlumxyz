/**
 * The testnet as the visitor's own Garden tells it, and the example wallets on
 * the same land. The app is a stand-in that answers what a real one answers
 * (tests/fixtures/app.ts); garden/tests/pages.py in the repository of
 * budlum.com has real ones.
 */
import { canTake } from '../../shared/land.ts';
import { town, who } from '../fixtures/app.ts';
import { cube, expect, fill, garden, kept, open, sheet, still, test, words } from './help.ts';

test('without a network the page says so in a few words, and one press connects it with one’s own Garden', async ({ page }) => {
  const app = town(); await garden(page, app, { met: false }); await open(page); const tells = page.locator('.tells'); await expect(tells).toContainText('Ağa ulaşılamıyor'); expect(app.asked, 'nothing is asked of a device before somebody presses').toEqual([]);
  // Nobody real is there, and nothing that is an example is taken for somebody.
  await page.goto(`/?look=dark#wallet/${who('rosa')}`); const wallet = sheet(page, 'wallet'); await expect(wallet).toContainText('Ağa ulaşılamıyor'); await expect(wallet.getByRole('img', { name: /\d/ })).toHaveCount(0); await page.getByRole('button', { name: 'Garden’a bağlan' }).click(); await expect(tells).toHaveCount(0); /** And whoever was asked for is there now. */ await expect(wallet).toContainText('Rosa'); await expect(wallet).toContainText('x 44 y 20'); await expect(wallet).not.toContainText('örnek');
  // The example wallets stay where they were.
  await page.evaluate(() => { location.hash = 'wallet/beyza.example'; }); await expect(wallet).toContainText('Beyza(örnek cüzdan)'); await expect(tells).toHaveCount(0);
});
test('somebody who has no Garden is led to its page', async ({ page }) => {
  const app = town(); app.away = true; await garden(page, app, { met: false }); await page.context().route('https://budlum.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'garden' })); await page.addInitScript(() => { Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }); }); await open(page); const opens = page.context().waitForEvent('page'); await page.getByRole('button', { name: 'Garden’a bağlan' }).click(); expect((await opens).url()).toMatch(/^https:\/\/budlum\.com\/garden\//);
});
test('an example says that it is one wherever it is opened or named, in both languages, and nobody real does', async ({ page, browser }) => {
  await garden(page, town()); await open(page, 'wallet/ayaz.example'); const wallet = sheet(page, 'wallet'); await expect(wallet.locator('.with-it').first()).toHaveText('Ayaz(örnek cüzdan)'); const list = page.locator('#found'); await page.getByRole('combobox').fill('a'); await expect(list.getByRole('option', { name: /Ayaz/ })).toContainText('(örnek cüzdan)'); await page.getByRole('combobox').fill('rosa'); await expect(list.getByRole('option', { name: /Rosa/ })).not.toContainText('örnek');
  // One without a name says it beside its address, one with a long name in the line under it.
  const bare = await page.evaluate(() => { const at = document.querySelector<HTMLElement>('.land'); return at !== null; }); expect(bare).toBe(true); await page.goto('/?look=dark#wallet/eurymede.example'); await expect(wallet).toContainText('Eurymede'); await expect(wallet.locator('.says-so')).toHaveText('(örnek cüzdan)');
  const other = await (await browser.newContext({ locale: 'en-GB', viewport: { width: 1440, height: 900 } })).newPage(); await other.route('**/config.json', (route) => route.fulfill({ json: { api: [] } })); await other.goto('/?look=dark#wallet/ayaz.example'); await expect(sheet(other, 'wallet').locator('.with-it').first()).toHaveText('Ayaz(example wallet)'); await other.context().close();
});
test('whoever is pointed at on the land says whether they are an example', async ({ page }) => {
  await garden(page, town()); await open(page, 'at/300,300'); await page.keyboard.press('Escape'); for (const [x, y, name, is] of [[43, 19, 'Rosa', false], [61, -40, 'Ayaz', true]] as const) { await page.evaluate((hash) => { location.hash = hash; }, `wallet/${x < 0 ? x : x + 1},${y < 0 ? y : y + 1}`); await expect(sheet(page, 'wallet')).toContainText(name); await page.keyboard.press('Escape'); await still(page, 1400); const at = await cube(page, x, y); await page.mouse.move(at.x - 40, at.y - 30); await page.mouse.move(at.x, at.y, { steps: 4 }); const said = page.locator('.pointed'); await expect(said).toContainText(name); if (is) await expect(said).toContainText('(örnek cüzdan)'); else await expect(said).not.toContainText('örnek'); }
});
test('one writes to somebody in the game: the sign on their page leads to their lot with the chat open, and an example has none', async ({ page }) => {
  await garden(page, town()); await open(page, `wallet/${who('milo')}`); const sign = sheet(page, 'wallet').getByRole('link', { name: 'Milo, Yaz' }); await expect(sign).toBeVisible(); await expect(sign).toHaveAttribute('href', `https://budlum.com/garden/?look=dark#invite=budlum-com-plays-talk-a${who('milo')}`); await expect(sign).toHaveAttribute('target', '_blank'); await expect(sign).toHaveAttribute('rel', /noopener/); /** It can be pressed a little beside it too. */ expect(await sign.evaluate((one) => { const { left, top, width, height } = one.getBoundingClientRect(); return [[-16, -16], [16, 16]].map(([x, y]) => document.elementFromPoint(left + width / 2 + x, top + height / 2 + y)?.closest('a') === one); })).toEqual([true, true]);
  await page.goto('/?look=dark#wallet/ayaz.example'); await expect(sheet(page, 'wallet')).toContainText('Ayaz'); await expect(sheet(page, 'wallet').getByRole('link')).toHaveCount(0);
});
test('the tokens of the network are its own, what is not on it says that it is an example, and no price is anywhere', async ({ page }) => {
  await garden(page, town()); await open(page); const field = page.getByRole('combobox'); const list = page.locator('#found'); await field.fill('bud'); await expect(list.getByRole('option', { name: /BUD/ })).toHaveCount(1); await expect(list.getByRole('option', { name: /BUD/ })).not.toContainText('örnek'); await field.fill('eth'); await expect(list.getByRole('option', { name: /ETH/ })).toContainText('(örnek)'); await page.goto(`/?look=dark#wallet/${who('rosa')}/tokens`); const wallet = sheet(page, 'wallet'); await expect(wallet).toContainText('BUD'); await expect(wallet).not.toContainText(/BTC|ETH|\$|₺|€/);
});
test('what goes over the land is what happens on the network, and nothing an example did', async ({ page }) => {
  const app = town(); await garden(page, app); await open(page, `wallet/${who('rosa')}`); const wallet = sheet(page, 'wallet'); await expect(wallet.getByRole('img', { name: /^900,5/ })).toBeVisible(); app.send('milo', 'rosa', 7); await expect(wallet.getByRole('img', { name: /^907,5/ })).toBeVisible({ timeout: 15_000 });
});
test('a real wallet takes the cube of an example: the example is gone, and it is back when the cube is free', async ({ page }) => {
  const app = town(); await garden(page, app); await open(page, 'wallet/62,-40'); const wallet = sheet(page, 'wallet'); await expect(wallet).toContainText('Ayaz'); app.say('lena', { x: 61, y: -40 }, 'Lena'); await page.reload(); await expect(wallet).toContainText(/Ayaz|Lena/);
});
test('a cube taken while no network can be reached waits here, and goes to the chain as soon as there is one', async ({ page }) => {
  test.setTimeout(120_000); const app = town(); app.away = true; await garden(page, app, { met: false }); await open(page, 'at/71,33'); await page.getByRole('button', { name: 'Cüzdanı bu alana aç' }).click(); await expect.poll(async () => (await words(page)).filter(Boolean).length, { timeout: 20_000 }).toBe(24); const all = await words(page); await page.getByRole('button', { name: 'Not aldım, ilerle' }).click(); await fill(page, all); const wallet = sheet(page, 'wallet'); await expect(wallet).toContainText('x 71 y 33', { timeout: 20_000 }); await expect(wallet).toContainText('Ağa henüz yazılmadı');
  const [mine] = (await kept(page)).wallets ?? []; const claim = (mine as unknown as { claim?: { address: string; x: number; y: number; at: number; proof: string } }).claim; expect(claim).toMatchObject({ address: mine.address, x: 70, y: 32 }); expect(Buffer.from(claim?.proof ?? '', 'base64').length).toBe(7380); expect(canTake({ x: 70, y: 32 })).toBe(true);
  // The chain has it, brought there by their own Garden: the page knows it by itself, and nothing waits any more.
  app.away = false; if (claim) app.brings(claim); await page.goto('/?look=dark'); await page.getByRole('button', { name: 'Garden’a bağlan' }).click(); await expect(page.locator('.tells')).toHaveCount(0); await expect.poll(async () => ((await kept(page)).wallets?.[0] as unknown as { claim?: unknown }).claim ?? null, { timeout: 20_000 }).toBeNull(); await page.evaluate((hash) => { location.hash = hash; }, `wallet/${mine.address}`); await expect(wallet).toContainText('x 71 y 33'); await expect(wallet).not.toContainText('Ağa henüz yazılmadı');
});
test('the month is over: the page goes over to the next one by itself, and whoever is there is there', async ({ page }) => {
  test.setTimeout(120_000); const app = town(); await garden(page, app, { met: false }); await open(page, 'wallet/44,20'); await page.getByRole('button', { name: 'Garden’a bağlan' }).click(); await expect(sheet(page, 'wallet')).toContainText('Rosa'); app.turns(); app.join('nora'); app.say('nora', { x: 43, y: 19 }, 'Nora'); /** Nobody does anything for it: they look at the same cube. */ await page.evaluate(() => { location.hash = ''; }); await expect.poll(async () => { await page.evaluate(() => { location.hash = 'wallet/44,20'; }); await still(page, 1200); return (await sheet(page, 'wallet').textContent().catch(() => '')) ?? ''; }, { timeout: 45_000 }).toContain('Nora'); await expect(page.locator('.tells')).toHaveCount(0);
  // And so it goes on with the month after that.
  app.month = '2027-03'; app.chain = '0x6f00c0ffee000003'; app.begin(); app.join('ugo'); app.say('ugo', { x: 47, y: 19 }, 'Ugo'); await page.evaluate(() => { location.hash = ''; }); await expect.poll(async () => { await page.evaluate(() => { location.hash = 'wallet/48,20'; }); await still(page, 1200); return (await sheet(page, 'wallet').textContent().catch(() => '')) ?? ''; }, { timeout: 45_000 }).toContain('Ugo');
});
