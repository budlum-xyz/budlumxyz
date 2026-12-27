import AxeBuilder from '@axe-core/playwright';
import { expect, open, PLACES, still, test } from './help.ts';

for (const look of ['dark', 'light', 'colored']) test(`nobody is shut out on a ${look} ground`, async ({ page }) => {
  test.setTimeout(240_000); const all: string[] = []; for (const place of PLACES) {
    await open(page, place, look); if (place.startsWith('open/')) await expect(page.locator('.seed li')).toHaveCount(24, { timeout: 20_000 }); await still(page, place === 'go' ? 3200 : 500); const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    all.push(...violations.flatMap((one) => one.nodes.map((node) => `${place || 'land'}: ${one.id} ${node.target.join(' ')} ${node.any[0]?.message ?? ''}`.slice(0, 260))));
  } expect(all).toEqual([]);
});
