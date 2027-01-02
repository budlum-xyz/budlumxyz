import { type Page, test as plain, expect } from '@playwright/test';
import { who, type FakeApp } from '../fixtures/app.ts';

/** Nothing the page says to its console goes unheard, and the page never becomes wider than the window. */
export const test = plain.extend<{ quiet: void; /** What is meant to go wrong, and may be said. */ may: RegExp | null }>({
  may: [null, { option: true }],
  /** No server and no app is asked but the one a test brings along, in no tab: without one the land, the team's cubes and the examples are there. */
  quiet: [async ({ page, may }, use) => { await page.context().route('**/config.json', (route) => route.fulfill({ json: { api: [], team: [] } })); const said: string[] = []; page.on('console', (one) => { if ((one.type() === 'error' || one.type() === 'warning') && !may?.test(one.text())) said.push(one.text()); }); page.on('pageerror', (one) => said.push(String(one))); await use(); expect(said).toEqual([]); if (page.isClosed()) return; expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0); /** Nor was it pushed aside. */ expect(await page.evaluate(() => { const one = document.querySelector('.page'); if (one) one.scrollLeft = one.scrollTop = 40; return [one?.scrollLeft ?? 0, one?.scrollTop ?? 0]; })).toEqual([0, 0]); }, { auto: true }],
});
export { expect };
/** A Garden on this device, as far as the page may ask it. Where one has connected before, the page asks it by itself. */
export async function garden(page: Page, app: FakeApp, { met = true } = {}): Promise<void> {
  if (met) await page.addInitScript(() => { /** `about:blank` keeps nothing. */ if (!location.protocol.startsWith('http')) return; window.localStorage.setItem('budlum.near', '1'); const { permissions } = navigator; const asks = permissions.query.bind(permissions); permissions.query = (one) => (/loopback|local-network/.test(String(one.name)) ? Promise.reject(new TypeError('not known here')) : asks(one)); });
  await page.route('http://127.0.0.1:47613/**', async (route) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-private-network': 'true' }; const one = route.request(); if (one.method() === 'OPTIONS') return route.fulfill({ status: 204, headers }); if (app.away) return route.abort('connectionrefused'); const { method, params } = one.postDataJSON() as { method: string; params?: Record<string, unknown> };
    try { return await route.fulfill({ headers, json: { result: app.answer(method, params) } }); } catch (error) { return route.fulfill({ status: 422, headers, json: { error: { code: (error as Error).message } } }); }
  });
}
export async function open(page: Page, hash = '', look = 'dark'): Promise<void> { await page.goto(`/?look=${look}${hash ? `#${hash}` : ''}`); await expect(page.getByRole('button', { name: 'Budlum' })).toBeVisible(); await still(page); }
/** The land has come to rest and what opens is open. */
export async function still(page: Page, long = 1100): Promise<void> { await page.waitForTimeout(long); }
/** What is open now, not what is on its way out. */
export const sheet = (page: Page, at: string) => page.locator(`.sheet.is-${at}:not([data-leaves])`);
/** The key to what is one's own, and the sparkle with everything in it: the colours, and the four words. */
export const key = (page: Page) => page.getByRole('button', { name: 'cüzdanın', exact: true });
export const menu = async (page: Page) => { const sparkle = page.getByRole('button', { name: 'Menü' }); if ((await sparkle.getAttribute('aria-expanded')) !== 'true') await sparkle.click(); };
export const to = async (page: Page, word: string) => { await menu(page); await page.getByRole('button', { name: word, exact: true }).click(); };
/** Where the flower has its foot on the page, or nothing when it is not there. */
export const flower = (page: Page) => page.evaluate(() => { const [x, y] = (document.querySelector<HTMLElement>('.land')?.dataset.flower ?? '').split(' ').map(Number); return y === undefined || Number.isNaN(x) ? null : { x, y }; });
/** The middle of a cube of the land on the page, while the land lies still. */
export const cube = (page: Page, x: number, y: number) => page.evaluate(([a, b]) => { const style = getComputedStyle(document.documentElement); const [c, cx, cy] = ['--c', '--cx', '--cy'].map((name) => Number.parseFloat(style.getPropertyValue(name))); const [atX = 0, atY = 0] = (document.querySelector<HTMLElement>('.land')?.dataset.at ?? '').split(' ').map(Number); return { x: cx + (a - atX + 0.5) * c, y: cy + (-b - 1 + atY + 0.5) * c }; }, [x, y] as const);
export const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('budlum.kept') ?? '{}') as { wallets?: { address: string; mine: boolean; x: number; y: number }[]; apps?: string[] });
/** How many points of the canvas are not empty. */
export const painted = (page: Page, which: string) => page.evaluate((selector) => { const canvas = document.querySelector<HTMLCanvasElement>(selector); const pen = canvas?.getContext('2d'); if (!canvas || !pen) return 0; const { data } = pen.getImageData(0, 0, canvas.width, canvas.height); let many = 0; for (let i = 3; i < data.length; i += 4 * 7) if (data[i]) many += 1; return many; }, which);
/** The words of a new wallet, and putting the missing ones back in their places. */
export const words = (page: Page) => page.locator('.seed-word').allTextContents();
export async function fill(page: Page, all: readonly string[], press: 'click' | 'tap' = 'click'): Promise<void> { await expect(page.locator('.pool button').first()).toBeVisible(); const gaps = (await words(page)).flatMap((word, i) => (word ? [] : [i])); expect(gaps.length).toBe(await page.locator('.pool li').count()); for (const gap of gaps) await page.locator('.pool button:not(.is-gone)', { hasText: new RegExp(`^${all[gap]}$`) }).first()[press](); }
/** Every page there is: those of somebody real are there where a network is (`garden`). */
export const PLACES = ['', 'wallet/beyza.example', 'wallet/beyza.example/tokens', 'wallet/beyza.example/nfts', 'wallet/beyza.example/transfers', 'map/beyza.example', 'map/beyza.example/elif.example', 'map/beyza.example/elif.example/leyla.example/deniz.example/1:kerem.example', 'map/tarla.example', `wallet/${who('rosa')}`, 'token/BUD', `token/BUD/${who('rosa')}`, 'token/BTC', 'token/BTC/merve.example', 'search/a', 'search/zzzz', 'at/56,-24', 'open/56,-24', 'known', 'own', 'go', 'go/e1', 'market', 'market/price', 'ecosystem', 'participation', 'game', 'tetris', 'mines'];
