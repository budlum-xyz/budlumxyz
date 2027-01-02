/** The page and the server together, on what a real devnet node said. */
import type { AddressInfo } from 'node:net';
import type { Page } from '@playwright/test';
import { Answers } from '../../server/src/answer.ts';
import { Follower } from '../../server/src/follow.ts';
import { serve } from '../../server/src/http.ts';
import { Places } from '../../server/src/places.ts';
import { Rpc } from '../../server/src/rpc.ts';
import { Store } from '../../server/src/store.ts';
import { FakeNode } from '../server/node.ts';
import { cube, expect, fill, kept, open, sheet, still, test, words } from './help.ts';

/** One server for all of them, one after the other. */
test.describe.configure({ mode: 'default' });
const MAKER = '6b0dced00658269b5da7da2630f3d3b4cb71946cdd0a0b493b150514db812319';
const node = new FakeNode(); const store = new Store(':memory:'); let follower: Follower; let base = ''; let close: () => Promise<void>;
test.beforeAll(async () => { await node.open(); follower = new Follower(store, new Rpc(node.url)); while (await follower.turn()); const http = serve({ answers: new Answers(store, { supply: '100000000000000' }), places: new Places(store), watch: (tell) => follower.watch(tell), well: () => ({ ok: true, block: follower.height, heard: 0 }) }); close = http.close; await new Promise<void>((go) => { http.server.listen(0, '127.0.0.1', go); }); base = `http://127.0.0.1:${(http.server.address() as AddressInfo).port}`; });
test.afterAll(async () => { await close(); await node.close(); store.close(); });
/** As behind one name: the page asks its own address, and the server answers. */
const join = async (page: Page) => { await page.route('**/config.json', (route) => route.fulfill({ json: { api: ['/'] } })); await page.route('**/v1/**', (route) => { const { pathname, search } = new URL(route.request().url()); return route.continue({ url: `${base}${pathname}${search}` }); }); };

test('it shows the real network, and what is an example beside it says so itself', async ({ page }) => {
  await join(page); await open(page); await expect(page.locator('.tells')).toHaveCount(0); const field = page.getByRole('combobox'); await field.fill(`0x${MAKER}`); await field.press('Enter'); const wallet = sheet(page, 'wallet'); await expect(wallet.getByRole('img', { name: /^47\.946/ })).toBeVisible(); await expect(wallet).toContainText('transferler');
  // Where there is nothing yet, only examples are there, and they say that they are. No price is made up, and no rate.
  await page.goto('/?look=dark#go'); await expect(sheet(page, 'go').locator('.stop').first()).toBeVisible(); await expect(sheet(page, 'go')).toContainText('(örnek)'); await page.goto('/?look=dark#market'); await expect(page.getByRole('img', { name: 'Çiçek' })).toBeVisible(); await page.goto('/?look=dark#participation'); await still(page); await expect(sheet(page, 'participation')).not.toContainText(/\d/); await page.goto('/?look=dark#wallet/beyza.example'); await expect(wallet).toContainText('(örnek cüzdan)'); await page.goto('/?look=dark#ecosystem'); await expect(sheet(page, 'ecosystem')).toContainText('Garden');
});
test('a transfer is there the moment it is made, and a cube is taken for everybody', async ({ page, browser }) => {
  test.setTimeout(90_000); await join(page); await open(page, `wallet/${MAKER}/transfers`); const many = sheet(page, 'wallet').locator('.amount [role=img]').first(); const before = Number((await many.getAttribute('aria-label') ?? '0').replace(/\D/g, '')); node.make([{ from: MAKER, to: 'd4'.repeat(32) }]); await follower.turn(); await expect.poll(async () => Number((await many.getAttribute('aria-label') ?? '0').replace(/\D/g, ''))).toBeGreaterThan(before);
  await page.goto('/?look=dark#at/47,12'); await page.getByRole('button', { name: 'Cüzdanı bu alana aç' }).click(); await expect.poll(async () => (await words(page)).filter(Boolean).length, { timeout: 20_000 }).toBe(24); const all = await words(page); await page.getByRole('button', { name: 'Not aldım, ilerle' }).click(); await fill(page, all); await expect(sheet(page, 'wallet')).toContainText('x 47 y 12', { timeout: 20_000 });
  const { wallets = [] } = await kept(page); expect(store.one<{ x: number; y: number }>('SELECT x, y FROM claims WHERE address = ?', wallets[0].address)).toMatchObject({ x: 46, y: 11 }); const other = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })).newPage(); await join(other); await other.goto('/?look=dark#at/47,12'); await expect(other).toHaveURL(new RegExp(`#wallet/${wallets[0].address}$`)); await other.context().close();
});
/** What is behind the page may be away for a moment. */
test.describe('without the server', () => {
  test.use({ may: /Failed to load resource|EventSource|ERR_/ });
  test('when the server is gone the cube turns until it is back', async ({ page }) => { await join(page); await open(page); await page.route('**/v1/wallets/**', (route) => route.abort()); await page.goto(`/#wallet/${MAKER}`); await still(page); await expect(sheet(page, 'wallet').getByRole('button', { name: 'Kapat' })).toBeVisible(); await expect(sheet(page, 'wallet').getByRole('img', { name: /^47\.946/ })).toHaveCount(0); await page.unroute('**/v1/wallets/**'); await expect(sheet(page, 'wallet').getByRole('img', { name: /^4\d\.\d+/ })).toBeVisible({ timeout: 12_000 }); });
  test('a piece of the land that did not come is asked for again', async ({ page }) => {
    const at = store.one<{ x: number; y: number }>('SELECT x, y FROM wallets WHERE address = ?', MAKER); if (!at) throw new Error('nobody stands there'); let away = true; let asked = 0; await join(page); await page.route('**/v1/land?**', (route) => { asked += 1; const { pathname, search } = new URL(route.request().url()); return away ? route.fulfill({ status: 502, body: 'away' }) : route.continue({ url: `${base}${pathname}${search}` }); });
    await open(page); await expect.poll(() => asked).toBeGreaterThan(0); away = false; const before = asked;
    // Nobody moves the land in the meantime: what did not come is asked for by itself.
    await expect.poll(() => asked, { timeout: 15_000 }).toBeGreaterThan(before);
    await page.goto(`/?look=dark#wallet/${MAKER}`); await still(page, 1600); await page.keyboard.press('Escape'); await still(page, 700); const { x, y } = await cube(page, at.x, at.y); await page.mouse.move(x + 1, y + 1, { steps: 3 }); await expect(page.locator('.pointed')).toBeVisible();
  });
  test('when the server was started again the blocks come on, and what it could not say is asked again', async ({ page }) => {
    test.setTimeout(60_000); let away = true; const asked: string[] = []; await join(page); await page.route(/\/v1\/(live|tokens|cubes)/, (route) => { const { pathname, search } = new URL(route.request().url()); asked.push(pathname); return away ? route.fulfill({ status: 502, body: 'away' }) : route.continue({ url: `${base}${pathname}${search}` }); });
    await open(page, `wallet/${MAKER}/tokens`); const wallet = sheet(page, 'wallet'); await expect.poll(() => new Set(asked).size).toBeGreaterThan(1); away = false; await expect(wallet.getByRole('button', { name: /BUD/ }).first()).toBeVisible({ timeout: 20_000 });
    await page.goto(`/?look=dark#wallet/${MAKER}/transfers`); const many = wallet.locator('.amount [role=img]').first(); const count = async () => Number((await many.getAttribute('aria-label') ?? '0').replace(/\D/g, '')); await expect.poll(() => asked.filter((one) => one.endsWith('live')).length, { timeout: 15_000 }).toBeGreaterThan(1); const before = await count(); await still(page, 800); node.make([{ from: MAKER, to: 'd5'.repeat(32) }]); await follower.turn(); await expect.poll(count, { timeout: 10_000 }).toBeGreaterThan(before);
  });
});
test('whoever goes somewhere else while the cube is taken is left there, and it is theirs all the same', async ({ page }) => {
  test.setTimeout(90_000); await join(page); let taken: () => void = () => undefined; const waits = new Promise<void>((go) => { taken = go; }); let asked = false; await page.route('**/v1/places', async (route) => { asked = true; await waits; await route.continue({ url: `${base}/v1/places` }); });
  await open(page, 'open/57,14'); await expect.poll(async () => (await words(page)).filter(Boolean).length, { timeout: 20_000 }).toBe(24); const all = await words(page); await page.getByRole('button', { name: 'Not aldım, ilerle' }).click(); await fill(page, all); await expect.poll(() => asked).toBe(true); await page.goto(`/?look=dark#wallet/${MAKER}`).catch(() => undefined); await expect(page).toHaveURL(new RegExp(`#wallet/${MAKER}$`)); await still(page, 700); taken(); await expect.poll(async () => (await kept(page)).wallets?.length ?? 0).toBe(1); await still(page, 2600); await expect(page).toHaveURL(new RegExp(`#wallet/${MAKER}$`)); await expect(sheet(page, 'wallet').getByRole('img', { name: /^4\d\.\d+/ })).toBeVisible();
});
