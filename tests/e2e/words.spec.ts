import type { Page } from '@playwright/test';
import { expect, open, still, test } from './help.ts';

/** What is written over something else that is written, what hangs out of the place that was cut for it, and what stands outside the page. */
const over = (page: Page) => page.evaluate(() => {
  const seen = (one: Element | null): boolean => { for (let e = one; e && e !== document.documentElement; e = e.parentElement) { const style = getComputedStyle(e); if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < 0.1 || (e as HTMLElement).hidden || e.classList.contains('hush') || e.classList.contains('is-going')) return false; } return true; };
  /** As much of the page as whatever scrolls or cuts round it leaves. */
  const left = (one: Element | null) => { const box = { left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 }; for (let e = one; e && e !== document.body; e = e.parentElement) { const { overflowX, overflowY } = getComputedStyle(e); if (/(auto|scroll|hidden|clip)/.test(overflowX + overflowY)) { const own = e.getBoundingClientRect(); box.left = Math.max(box.left, own.left); box.top = Math.max(box.top, own.top); box.right = Math.min(box.right, own.right); box.bottom = Math.min(box.bottom, own.bottom); } } return box; };
  const all: { text: string; own: Element; left: number; top: number; right: number; bottom: number }[] = []; const texts = document.createTreeWalker(document.querySelector('.page') ?? document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) { const { currentNode: node } = texts; const text = node.textContent?.trim(); const own = node.parentElement; if (!text || !own || !seen(own)) continue; const range = document.createRange(); range.selectNodeContents(node); const room = left(own); for (const line of range.getClientRects()) { const box = { left: Math.max(line.left, room.left), top: Math.max(line.top, room.top), right: Math.min(line.right, room.right), bottom: Math.min(line.bottom, room.bottom) }; if (box.right - box.left > 2 && box.bottom - box.top > 4) all.push({ text: text.slice(0, 24), own, ...box }); } }
  const bad = all.filter((one) => one.left < -1 || one.top < -1 || one.right > window.innerWidth + 1 || one.bottom > window.innerHeight + 1).map((one) => `out: ${one.text}`);
  for (const { text, own, ...line } of all) { const place = own.closest('[data-hole]')?.getBoundingClientRect(); if (place && (line.left < place.left - 4 || line.top < place.top - 4 || line.right > place.right + 4 || line.bottom > place.bottom + 4)) bad.push(`hangs out: ${text}`); }
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => { if (a.own === b.own || a.own.contains(b.own) || b.own.contains(a.own)) return; const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left); const high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (wide > 3 && high > 8) bad.push(`${a.text} × ${b.text}`); })); return [...new Set(bad)];
});
const wallets = ['irmak-kiyi.bud', 'liman.bud', 'yosun.bud', 'cinar71.bud', 'zambak.bud', 'opal.bud', 'pinar.bud'].map((name, i) => ({ address: `${i + 1}`.repeat(64), name, role: 'person', x: 60 + i, y: 40, mine: false }));

for (const [name, width, height] of [['a small phone', 360, 640], ['a phone', 390, 844], ['a tablet that stands', 768, 1024], ['a tablet that lies', 1024, 768], ['a phone on its side', 844, 390]] as const) {
  test(`nothing is written over anything else on ${name}`, async ({ page }) => {
    test.setTimeout(90_000); await page.setViewportSize({ width, height }); await page.addInitScript((kept) => localStorage.setItem('budlum.kept', JSON.stringify({ wallets: kept, apps: ['garden', 'lum', 'dao'] })), wallets); const all: string[] = [];
    for (const hash of ['wallet/lum.bud', 'map/lum.bud', 'token/BTC', 'transfers', 'nfts/', 'go', 'ecosystem', 'participation', 'own']) { await open(page, hash); await still(page); all.push(...(await over(page)).map((one) => `${hash}: ${one}`)); }
    await page.locator('.tag.is-pressed').first().click(); await expect(page.locator('.panel')).toBeVisible(); await still(page); await page.waitForTimeout(500); all.push(...(await over(page)).map((one) => `own wallet: ${one}`));
    await open(page, 'market'); await page.locator('.flower-button').click(); await expect(page.locator('.flower-price .large')).toBeVisible(); await page.waitForTimeout(700); all.push(...(await over(page)).map((one) => `market: ${one}`)); expect(all).toEqual([]);
  });
}
