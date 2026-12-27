/** The pictures of the applications, as they are drawn; one that has none shows the first letter of its name. */
import type { App } from '../../shared/types.ts';
import type { Mark } from './world/painter.ts';

const DRAWN = new Set(['garden', 'lum', 'lubo', 'dao']);
export const pictureOf = (sign: string | null) => (sign && DRAWN.has(sign) ? `/assets/app-${sign}.webp` : null);
export async function marksOf(apps: readonly App[]): Promise<Record<string, Mark>> {
  const all = await Promise.all(apps.map(async (app): Promise<[string, Mark]> => { const url = pictureOf(app.sign); if (!url) return [app.id, app.name]; const image = new Image(); image.src = url; try { await image.decode(); return [app.id, image]; } catch { return [app.id, app.name]; } })); return Object.fromEntries(all);
}
