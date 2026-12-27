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
import { expect, fill, kept, open, sheet, still, test, words } from './help.ts';

/** One server for all of them, one after the other. */
test.describe.configure({ mode: 'default' });
const MAKER = '6b0dced00658269b5da7da2630f3d3b4cb71946cdd0a0b493b150514db812319';
const node = new FakeNode(); const store = new Store(':memory:'); let follower: Follower; let base = ''; let close: () => Promise<void>;
test.beforeAll(async () => { await node.open(); follower = new Follower(store, new Rpc(node.url)); while (await follower.turn()); const http = serve({ answers: new Answers(store, { supply: '100000000000000' }), places: new Places(store), watch: (tell) => follower.watch(tell), well: () => ({ ok: true, block: follower.height, heard: 0 }) }); close = http.close; await new Promise<void>((go) => { http.server.listen(0, '127.0.0.1', go); }); base = `http://127.0.0.1:${(http.server.address() as AddressInfo).port}`; });
test.afterAll(async () => { await close(); await node.close(); store.close(); });
/** As behind one name: the page asks its own address, and the server answers. */
const join = async (page: Page) => { await page.route('**/config.json', (route) => route.fulfill({ json: { api: ['/'] } })); await page.route('**/v1/**', (route) => { const { pathname, search } = new URL(route.request().url()); return route.continue({ url: `${base}${pathname}${search}` }); }); };

test('it shows the real network, and says no more that it is an example', async ({ page }) => {
  await join(page); await open(page); await expect(page.locator('.tells')).toHaveCount(0); const field = page.getByRole('combobox'); await field.fill(`0x${MAKER}`); await field.press('Enter'); const wallet = sheet(page, 'wallet'); await expect(wallet.getByRole('img', { name: /^47\.946/ })).toBeVisible(); await expect(wallet).toContainText('transferler');
  // Where there is nothing yet, nothing is made up: no goods on their way, no price, no rate.
  await page.goto('/?look=dark#go'); await still(page); await expect(sheet(page, 'go').locator('.stop')).toHaveCount(0); await page.goto('/?look=dark#market/price'); await expect(page.getByRole('button', { name: 'Fiyat' })).toBeVisible(); await expect(page.getByRole('img', { name: '120' })).toHaveCount(0); await page.goto('/?look=dark#participation'); await expect(sheet(page, 'participation').getByRole('img', { name: '—' })).toBeVisible(); await page.goto('/?look=dark#ecosystem'); await expect(sheet(page, 'ecosystem')).toContainText('Garden');
});
test('a transfer is there the moment it is made, and a cube is taken for everybody', async ({ page, browser }) => {
  test.setTimeout(90_000); await join(page); await open(page, `wallet/${MAKER}/transfers`); const many = sheet(page, 'wallet').locator('.amount [role=img]').first(); const before = Number((await many.getAttribute('aria-label') ?? '0').replace(/\D/g, '')); node.make([{ from: MAKER, to: 'd4'.repeat(32) }]); await follower.turn(); await expect.poll(async () => Number((await many.getAttribute('aria-label') ?? '0').replace(/\D/g, ''))).toBeGreaterThan(before);
  await page.goto('/?look=dark#at/47,12'); await page.getByRole('button', { name: 'Cüzdanı bu alana aç' }).click(); await expect.poll(async () => (await words(page)).filter(Boolean).length, { timeout: 20_000 }).toBe(24); const all = await words(page); await page.getByRole('button', { name: 'Not aldım, ilerle' }).click(); await fill(page, all); await expect(sheet(page, 'wallet')).toContainText('x 47 y 12', { timeout: 20_000 });
  const { wallets = [] } = await kept(page); expect(store.one<{ x: number; y: number }>('SELECT x, y FROM claims WHERE address = ?', wallets[0].address)).toMatchObject({ x: 47, y: 12 }); const other = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })).newPage(); await join(other); await other.goto('/?look=dark#at/47,12'); await expect(other).toHaveURL(new RegExp(`#wallet/${wallets[0].address}$`)); await other.context().close();
});
test.describe('without the server', () => { test.use({ may: /Failed to load resource/ }); test('when the server is gone the cube turns until it is back', async ({ page }) => { await join(page); await open(page); await page.route('**/v1/wallets/**', (route) => route.abort()); await page.goto(`/#wallet/${MAKER}`); await still(page); await expect(sheet(page, 'wallet').getByRole('button', { name: 'Kapat' })).toBeVisible(); await expect(sheet(page, 'wallet').getByRole('img', { name: /^47\.946/ })).toHaveCount(0); await page.unroute('**/v1/wallets/**'); await expect(sheet(page, 'wallet').getByRole('img', { name: /^4\d\.\d+/ })).toBeVisible({ timeout: 12_000 }); }); });
