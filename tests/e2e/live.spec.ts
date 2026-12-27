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
import { cube, expect, kept, open, still, test } from './help.ts';

const MAKER = '6b0dced00658269b5da7da2630f3d3b4cb71946cdd0a0b493b150514db812319';
const node = new FakeNode(); const store = new Store(':memory:'); let follower: Follower; let base = ''; let close: () => Promise<void>;
test.beforeAll(async () => { await node.open(); follower = new Follower(store, new Rpc(node.url)); while (await follower.turn()); const http = serve({ answers: new Answers(store, { supply: '100000000000000' }), places: new Places(store), watch: (tell) => follower.watch(tell), well: () => ({ ok: true, block: follower.height, heard: 0 }) }); close = http.close; await new Promise<void>((go) => { http.server.listen(0, '127.0.0.1', go); }); base = `http://127.0.0.1:${(http.server.address() as AddressInfo).port}`; });
test.afterAll(async () => { await close(); await node.close(); store.close(); });
/** As behind one name: the page asks its own address, and the server answers. */
const join = async (page: Page) => { await page.route('**/config.json', (route) => route.fulfill({ json: { api: ['/'] } })); await page.route('**/v1/**', (route) => { const { pathname, search } = new URL(route.request().url()); return route.continue({ url: `${base}${pathname}${search}` }); }); };

test('it shows the real network, and says no more that it is an example', async ({ page }) => {
  await join(page); await open(page); await expect(page.locator('.foot-example')).toHaveCount(0); await expect(page.locator('.foot-block')).toContainText('352'); const field = page.getByRole('combobox'); await field.fill(`0x${MAKER}`); await field.press('Enter'); const panel = page.locator('.panel'); await expect(panel).toContainText('47.946'); await expect(panel).toContainText('2.000 BUD bağlı'); await expect(panel).toContainText('bağlama'); await page.goto('/#ecosystem'); await expect(page.locator('.app')).toHaveCount(1); await page.goto('/#participation'); await expect(page.locator('.swap-rate')).toContainText('henüz tek jeton'); await page.goto('/#go'); await expect(page.locator('.panel')).toContainText('Henüz yola çıkan bir ürün yok');
});
test('a block is there the moment it is made, and a cube is taken for everybody', async ({ page, browser }) => {
  await join(page); await open(page, 'at/47,12'); const height = node.blocks.length; node.make([{ from: MAKER, to: 'd4'.repeat(32) }]); await follower.turn(); await expect(page.locator('.foot-block')).toContainText(String(height)); await page.getByRole('button', { name: 'cüzdanı bu alana aç' }).click(); await expect(page.locator('.seed li')).toHaveCount(24, { timeout: 20_000 }); const all = await page.locator('.seed b').allTextContents(); await page.getByRole('button', { name: 'Not aldım, ilerle' }).click(); for (const gap of (await page.locator('.seed.is-asked li > span').allTextContents()).map(Number)) await page.locator('.pool button:not(.is-gone)', { hasText: new RegExp(`^${all[gap - 1]}$`) }).first().click(); await page.getByRole('button', { name: 'Tamamdır' }).click(); await expect(page.getByRole('heading', { name: 'Bu küp artık senin.' })).toBeVisible({ timeout: 20_000 });
  const { wallets = [] } = await kept(page); expect(store.one<{ x: number; y: number }>('SELECT x, y FROM claims WHERE address = ?', wallets[0].address)).toMatchObject({ x: 47, y: 12 }); const other = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })).newPage(); await join(other); await other.goto('/?look=dark#at/47,12'); await expect(other.locator('.place-says')).toContainText('Bu küp dolu.'); await other.context().close();
});
test('an empty cube fills the moment something arrives', async ({ page }) => {
  const who = 'd5'.repeat(32); node.make([{ from: MAKER, to: who }]); await follower.turn(); await join(page); await open(page, `wallet/${who}`); await expect(page.locator('.panel .face .cube')).toHaveClass(/is-empty/); await page.waitForTimeout(900); await page.keyboard.press('Escape'); await expect(page.locator('.panel')).toHaveCount(0); await still(page); const { x, y } = store.one<{ x: number; y: number }>('SELECT x, y FROM wallets WHERE address = ?', who) ?? { x: 0, y: 0 }; const at = await cube(page, x, y);
  /** How light the cube is on the page, from 0 to 255: read from a copy, the page's own canvas is left alone. */ const light = () => page.evaluate(([px, py]) => { const canvas = document.querySelector<HTMLCanvasElement>('.land canvas'); const copy = document.createElement('canvas'); copy.width = copy.height = 12; const pen = copy.getContext('2d', { willReadFrequently: true }); if (!canvas || !pen) return -1; const k = canvas.width / canvas.getBoundingClientRect().width; pen.drawImage(canvas, (px - 6) * k, (py - 6) * k, 12 * k, 12 * k, 0, 0, 12, 12); const { data } = pen.getImageData(0, 0, 12, 12); let sum = 0; for (let i = 0; i < data.length; i += 4) sum += (data[i + 1] * data[i + 3]) / 255; return sum / (data.length / 4); }, [at.x, at.y] as const);
  expect(await light()).toBeLessThan(70); node.balances[who] = '0x2625a00'; node.make([{ from: MAKER, to: who, amount: '0x2625a00' }]); await follower.turn(); await expect.poll(light, { timeout: 12_000 }).toBeGreaterThan(110);
});
test.describe('without the server', () => { test.use({ may: /Failed to load resource/ }); test('when the server is gone the page says so and goes on', async ({ page }) => { await join(page); await open(page); await page.route('**/v1/wallets/**', (route) => route.abort()); await page.goto(`/#wallet/${MAKER}`); await expect(page.locator('.panel').getByRole('alert')).toContainText('Ağ yanıt vermedi.'); await page.unroute('**/v1/wallets/**'); await page.getByRole('button', { name: 'Yeniden dene' }).click(); await expect(page.locator('.face-name')).toBeVisible(); }); });
