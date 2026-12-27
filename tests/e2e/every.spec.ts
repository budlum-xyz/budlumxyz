/** On every page, whatever is open: the name, the four words, the key, the sparkle, the search and the cross do what they do. */
import { expect, open, PLACES, sheet, still, test } from './help.ts';

const WORDS = ['go', 'market', 'ecosystem', 'participation'] as const;
for (const [i, part] of [PLACES.slice(0, 8), PLACES.slice(8, 15), PLACES.slice(15)].entries()) test(`nothing on any page leads nowhere, ${i + 1}`, async ({ page }) => {
  test.setTimeout(240_000); for (const place of part) await test.step(place || 'land', async () => {
    const enter = async () => { await page.goto('about:blank'); await open(page, place); }; const at = () => new URL(page.url()).hash.slice(1);
    for (const word of WORDS) { await enter(); const here = place.split('/')[0] === word; await page.getByRole('button', { name: word, exact: true }).click(); await still(page, 500); if (here) expect(at(), `${word} again`).toBe(''); else { expect(at(), word).toBe(word); await expect(sheet(page, word)).toHaveCount(1); } }
    await enter(); await page.getByRole('button', { name: 'kaydettiklerin' }).click(); await still(page, 500); expect(at(), 'the key').toBe(place === 'own' ? '' : 'own');
    await enter(); await page.getByRole('button', { name: 'zemin' }).click(); await page.getByRole('button', { name: 'Beyaz' }).click(); await expect(page.locator('html')).toHaveAttribute('data-ground', 'light'); expect(decodeURIComponent(at()), 'the colours').toBe(place); await page.getByRole('button', { name: 'Siyah' }).click();
    // The search leads to somebody from everywhere.
    await page.getByRole('combobox').fill('Merve'); await page.locator('#found button', { hasText: 'Merve' }).first().click(); await expect(sheet(page, 'wallet')).toContainText('Merve'); expect(at(), 'the search').toBe('wallet/merve.bud');
    // And the cross back to the land, one step after the other.
    await enter(); for (let steps = 0; at() !== '' && steps < 6; steps++) { const before = at(); await page.locator('.find .turns').click(); await still(page, 450); if (/^(wallet|transfer)/.test(before) && /^map/.test(at())) { await page.locator('.find .turns').click(); await still(page, 700); await page.getByRole('button', { name: 'Kapat' }).click(); await still(page, 450); } expect(at(), 'the cross').not.toBe(before); } expect(at(), 'the cross').toBe('');
    await enter(); await page.getByRole('button', { name: 'Budlum' }).click(); await still(page, 500); expect(at(), 'the name').toBe(''); await expect(page.locator('.sheet:not([data-leaves])')).toHaveCount(1); await expect(page.locator('.land')).toHaveAttribute('data-side', 'front');
  });
});
