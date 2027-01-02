/** A real node on which much more has happened than has room on one page. */
import type { AddressInfo } from 'node:net';
import type { Page } from '@playwright/test';
import { Answers } from '../../server/src/answer.ts';
import { Follower } from '../../server/src/follow.ts';
import { serve } from '../../server/src/http.ts';
import { Places } from '../../server/src/places.ts';
import { Rpc } from '../../server/src/rpc.ts';
import { Store } from '../../server/src/store.ts';
import { FakeNode, word } from '../server/node.ts';
import { expect, open, sheet, still, test } from './help.ts';

test.describe.configure({ mode: 'default' });
const MAKER = '6b0dced00658269b5da7da2630f3d3b4cb71946cdd0a0b493b150514db812319'; const HANDS = [MAKER, ...['a1', 'b2', 'c3', 'd4', 'e5', 'f6'].map((one) => one.repeat(32))]; const MANY = 12;
const node = new FakeNode(); const store = new Store(':memory:'); let base = ''; let close: () => Promise<void>;
test.beforeAll(async () => {
  await node.open(); const follower = new Follower(store, new Rpc(node.url)); const follow = async () => { while (await follower.turn()); }; await follow(); for (let i = 1; i <= MANY; i++) node.nfts.push({ id: i, owner: `0x${MAKER}`, author: null, object: `0x${word(100 + i)}`, visibility: 'public', bud: { name: `Resim ${i}`, tags: [] } }); node.make([{ from: MAKER, to: MAKER, type: 'NftMint', amount: '0x0' }]); await follow();
  const last = node.nfts[MANY - 1]; if (!last) throw new Error('there is no picture'); for (const [i, to] of HANDS.entries()) { const from = HANDS[i - 1]; if (!from) continue; last.owner = `0x${to}`; node.make([{ from, to, type: 'NftTransfer', amount: '0x0' }]); await follow(); }
  const http = serve({ answers: new Answers(store, { supply: '100000000000000' }), places: new Places(store), watch: (tell) => follower.watch(tell), well: () => ({ ok: true, block: follower.height, heard: 0 }) }); close = http.close; await new Promise<void>((go) => { http.server.listen(0, '127.0.0.1', go); }); base = `http://127.0.0.1:${(http.server.address() as AddressInfo).port}`;
});
test.afterAll(async () => { await close(); await node.close(); store.close(); });
const join = async (page: Page) => { await page.route('**/config.json', (route) => route.fulfill({ json: { api: ['/'] } })); await page.route('**/v1/**', (route) => { const { pathname, search } = new URL(route.request().url()); return route.continue({ url: `${base}${pathname}${search}` }); }); };

test('every picture can be reached, and the way it went is shown', async ({ page }) => {
  await join(page); await open(page, `wallet/${MAKER}/nfts`); const all = sheet(page, 'wallet').locator('.tile'); await expect(all).toHaveCount(MANY - 1); await still(page); await expect(all.first()).toBeInViewport({ ratio: 0.9 }); await expect(all.last()).not.toBeInViewport({ ratio: 0.5 });
  // The flower stands there for it, as a PNG, and it is seen.
  expect((await all.first().locator('.picture').boundingBox())?.width ?? 0).toBeGreaterThan(60); expect(await all.first().locator('.picture').evaluate((one) => getComputedStyle(one).backgroundImage)).toMatch(/nft-green\.png/); const box = await all.first().boundingBox(); await page.mouse.move((box?.x ?? 0) + 40, (box?.y ?? 0) + 40); for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 300); await still(page, 200); } await expect(all.last()).toBeInViewport({ ratio: 0.9 }); await all.last().getByRole('button').click(); await expect(sheet(page, 'go')).toContainText('Resim 1');
  // Of a long way one sees where it began and where it is now.
  await page.goto('/?look=dark#go/12'); const hands = sheet(page, 'go').locator('.stop'); await expect(hands).toHaveCount(6); await expect(hands.last()).toHaveClass(/is-passed/, { timeout: 12_000 }); for (const one of await hands.all()) await expect(one).toBeInViewport({ ratio: 0.99 }); await hands.first().focus(); await page.keyboard.press('Enter'); await expect(page).toHaveURL(new RegExp(`#wallet/${MAKER}$`));
});
test('a picture that went from one to the other is no amount of money', async ({ page }) => { await join(page); await open(page, `wallet/${MAKER}`); const wallet = sheet(page, 'wallet'); const line = wallet.getByRole('button', { name: 'NFT, gönderdi' }).first(); await expect(line).toBeVisible(); await line.click(); await expect(page).toHaveURL(/#transfer\//); await still(page); await sheet(page, 'transfer').getByRole('button', { name: 'NFT', exact: true }).click(); await expect(page).toHaveURL(/#go\/12$/); });
test('on the face of the land the team’s cubes open as example wallets, also beside a real network, and nobody takes one', async ({ page }) => { await join(page); await open(page); await page.goto('/?look=dark#at/6,3'); await expect(page).toHaveURL(/#wallet\/beyza\.example$/); await expect(sheet(page, 'wallet')).toContainText('Beyza(örnek cüzdan)'); await expect(sheet(page, 'wallet')).toContainText('x 6 y 3'); await page.goto('/?look=dark#at/-3,-8'); await expect(sheet(page, 'place')).toContainText('x −3 y −8'); await expect(page.getByRole('button', { name: 'Cüzdanı bu alana aç' })).toHaveCount(0); });
