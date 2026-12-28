import { type Page, test as plain, expect } from '@playwright/test';

/** Nothing the page says to its console goes unheard, and the page never becomes wider than the window. */
export const test = plain.extend<{ quiet: void; /** What is meant to go wrong, and may be said. */ may: RegExp | null }>({
  may: [null, { option: true }],
  quiet: [async ({ page, may }, use) => { const said: string[] = []; page.on('console', (one) => { if ((one.type() === 'error' || one.type() === 'warning') && !may?.test(one.text())) said.push(one.text()); }); page.on('pageerror', (one) => said.push(String(one))); await use(); expect(said).toEqual([]); if (page.isClosed()) return; expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0); /** Nor was it pushed aside. */ expect(await page.evaluate(() => { const one = document.querySelector('.page'); if (one) one.scrollLeft = one.scrollTop = 40; return [one?.scrollLeft ?? 0, one?.scrollTop ?? 0]; })).toEqual([0, 0]); }, { auto: true }],
});
export { expect };
export async function open(page: Page, hash = '', look = 'dark'): Promise<void> { await page.goto(`/?look=${look}${hash ? `#${hash}` : ''}`); await expect(page.getByRole('button', { name: 'Budlum' })).toBeVisible(); await still(page); }
/** The land has come to rest and what opens is open. */
export async function still(page: Page, long = 1100): Promise<void> { await page.waitForTimeout(long); }
/** What is open now, not what is on its way out. */
export const sheet = (page: Page, at: string) => page.locator(`.sheet.is-${at}:not([data-leaves])`);
/** The middle of a cube of the land on the page, while the land lies still. */
export const cube = (page: Page, x: number, y: number) => page.evaluate(([a, b]) => { const style = getComputedStyle(document.documentElement); const [c, cx, cy] = ['--c', '--cx', '--cy'].map((name) => Number.parseFloat(style.getPropertyValue(name))); const [atX = 0, atY = 0] = (document.querySelector<HTMLElement>('.land')?.dataset.at ?? '').split(' ').map(Number); return { x: cx + (a - atX + 0.5) * c, y: cy + (-b - 1 + atY + 0.5) * c }; }, [x, y] as const);
export const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('budlum.kept') ?? '{}') as { wallets?: { address: string; mine: boolean; x: number; y: number }[]; apps?: string[] });
/** How many points of the canvas are not empty. */
export const painted = (page: Page, which: string) => page.evaluate((selector) => { const canvas = document.querySelector<HTMLCanvasElement>(selector); const pen = canvas?.getContext('2d'); if (!canvas || !pen) return 0; const { data } = pen.getImageData(0, 0, canvas.width, canvas.height); let many = 0; for (let i = 3; i < data.length; i += 4 * 7) if (data[i]) many += 1; return many; }, which);
/** The words of a new wallet, and putting the missing ones back in their places. */
export const words = (page: Page) => page.locator('.seed-word').allTextContents();
export async function fill(page: Page, all: readonly string[], press: 'click' | 'tap' = 'click'): Promise<void> { await expect(page.locator('.pool button').first()).toBeVisible(); const gaps = (await words(page)).flatMap((word, i) => (word ? [] : [i])); expect(gaps.length).toBe(await page.locator('.pool li').count()); for (const gap of gaps) await page.locator('.pool button:not(.is-gone)', { hasText: new RegExp(`^${all[gap]}$`) }).first()[press](); }
/** Every page there is. */
export const PLACES = ['', 'wallet/beyza.bud', 'wallet/beyza.bud/tokens', 'wallet/beyza.bud/transfers', 'map/beyza.bud', 'map/beyza.bud/ayaz.bud', 'token/BUD', 'token/BUD/elif.bud', 'search/bah', 'search/zzzz', 'nfts', 'nft/1', 'at/56,-24', 'open/56,-24', 'known', 'own', 'go', 'market', 'market/price', 'ecosystem', 'ecosystem/garden', 'participation'];
