import { type Page, test as plain, expect } from '@playwright/test';

/** Nothing the page says to its console goes unheard, and the page never becomes wider than the window. */
export const test = plain.extend<{ quiet: void; /** What is meant to go wrong, and may be said. */ may: RegExp | null }>({
  may: [null, { option: true }],
  quiet: [async ({ page, may }, use) => { const said: string[] = []; page.on('console', (one) => { if ((one.type() === 'error' || one.type() === 'warning') && !may?.test(one.text())) said.push(one.text()); }); page.on('pageerror', (one) => said.push(String(one))); await use(); expect(said).toEqual([]); if (!page.isClosed()) expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0); }, { auto: true }],
});
export { expect };
export async function open(page: Page, hash = '', look = 'dark'): Promise<void> { await page.goto(`/?look=${look}${hash ? `#${hash}` : ''}`); await expect(page.locator('.foot-block')).toBeVisible(); await still(page); }
/** The land has come to rest and what opens is open. */
export async function still(page: Page): Promise<void> { await page.waitForTimeout(700); }
/** Where a cube of the land is on the page, read from the frame the page writes on its root: true while the land lies still at `at`. */
export async function cube(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  return page.evaluate(([a, b]) => { const style = getComputedStyle(document.documentElement); const read = (name: string) => Number.parseFloat(style.getPropertyValue(name)); const [c, x0, y0, columns, rows] = ['--c', '--x0', '--y0', '--columns', '--rows'].map(read); const [, atX = 0, atY = 0] = /x(-?[\d.]+)y(-?[\d.]+)/.exec((document.querySelector('.foot-at')?.textContent ?? '').replace(/^\D*/, 'x').replace(/\s/g, '')) ?? []; const half = rows % 2 ? 0.5 : 0; return { x: x0 + (columns / 2) * c + (a - Number(atX) + 0.5) * c, y: y0 + (rows / 2) * c + (-b - 1 + Number(atY) + 0.5 - half) * c }; }, [x, y] as const);
}
export const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('budlum.kept') ?? '{}') as { wallets?: { address: string; mine: boolean }[]; apps?: string[] });
/** How many points of the canvas are not empty. */
export const painted = (page: Page, which: string) => page.evaluate((selector) => { const canvas = document.querySelector<HTMLCanvasElement>(selector); const pen = canvas?.getContext('2d'); if (!canvas || !pen) return 0; const { data } = pen.getImageData(0, 0, canvas.width, canvas.height); let many = 0; for (let i = 3; i < data.length; i += 4 * 7) if (data[i]) many += 1; return many; }, which);
