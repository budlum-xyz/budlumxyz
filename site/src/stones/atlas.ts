/**
 * The stones. There are two of each: the one he drew with a pencil, for the
 * maps of budlum.xyz, and the one of budlum.com that takes its place, cut out
 * of the picture of its first page. Each of the two has a drawing for a light
 * ground and one for a dark ground. The last pair is the sparkle itself.
 */
import { colourOf } from '../own/colour.ts';

/** Where each lies on its sheet: x, y, how wide, how high, and the side of a square as large as it is. */
type Spot = readonly [x: number, y: number, wide: number, high: number, side: number];
const PENCIL: readonly Spot[] = [[237, 4, 150, 197, 127.4], [108, 398, 135, 86, 92.2], [391, 4, 233, 185, 158.4], [628, 4, 144, 169, 131], [145, 250, 126, 143, 112.8], [799, 250, 122, 124, 95.4], [495, 250, 116, 131, 90.7], [275, 250, 126, 135, 104.6], [405, 250, 86, 132, 86.7], [4, 250, 137, 144, 114.2], [615, 250, 180, 128, 125], [776, 4, 133, 167, 129.3], [4, 398, 100, 94, 82.3], [4, 4, 229, 242, 145.7]];
const REAL: readonly Spot[] = [[526, 4, 322, 254, 211.8], [675, 332, 240, 203, 174.1], [4, 4, 236, 324, 224], [4, 332, 251, 224, 202.4], [211, 560, 183, 168, 155.9], [4, 560, 203, 190, 163.1], [259, 332, 193, 212, 158], [398, 560, 153, 158, 128.2], [912, 560, 97, 126, 89.8], [555, 560, 193, 153, 137.4], [244, 4, 278, 289, 250.3], [456, 332, 215, 207, 175.2], [752, 560, 156, 129, 124.1], [4, 754, 95, 124, 70.3]];
/** In his maps every stone looks to the middle: how each has to be turned for that, in degrees. */
const FRONT = [45, 108, 170, 151, 172, 141, -175, -179, 40, 9, 66, 118, 56, 0] as const;
export const SPARKLE = PENCIL.length - 1; /** All but the sparkle. */ export const SHAPES = SPARKLE;

export type Sheets = { pencil: CanvasImageSource; real: CanvasImageSource; land: HTMLImageElement };
const pictures = new Map<string, Promise<HTMLImageElement>>();
const picture = (name: string) => { let had = pictures.get(name); if (!had) { had = (async () => { const image = new Image(); image.src = `/assets/${name}.webp`; await image.decode(); return image; })(); pictures.set(name, had); had.catch(() => pictures.delete(name)); } return had; };
/** Where the ground has a colour, the stones have a little of it. */
function tinted(image: HTMLImageElement, colour: string): HTMLCanvasElement { const made = document.createElement('canvas'); made.width = image.naturalWidth; made.height = image.naturalHeight; const pen = made.getContext('2d'); if (!pen) return made; pen.drawImage(image, 0, 0); pen.globalCompositeOperation = 'multiply'; pen.fillStyle = colour; pen.fillRect(0, 0, made.width, made.height); pen.globalCompositeOperation = 'destination-in'; pen.drawImage(image, 0, 0); return made; }
export async function sheets(place: Element): Promise<Sheets> {
  const root = document.documentElement.dataset; const dark = root.ground === 'dark' || (root.ground === 'colored' && root.ink === 'light'); const tone = dark ? 'dark' : 'light'; const [pencil, real, land] = await Promise.all([picture(`stones-pencil-${tone}`), picture(`stones-${tone}`), picture('land-whole')]);
  if (root.ground !== 'colored') return { pencil, real, land }; const colour = colourOf('stone', place); return { pencil, real: tinted(real, dark ? '#e9efe5' : colour), land };
}
/** One stone, its middle at 0, 0 and as large as a square of `size`. */
export function drawStone(pen: CanvasRenderingContext2D, all: Sheets, shape: number, size: number, real: boolean) { const [x, y, w, h, side] = (real ? REAL : PENCIL)[shape]; const k = size / side; pen.drawImage(real ? all.real : all.pencil, x, y, w, h, (-w * k) / 2, (-h * k) / 2, w * k, h * k); }
/** How far a stone at `dx`, `dy` from the middle is turned so that it looks there; the real ones lean only a little, for the light on them comes from above. */
export const frontOf = (shape: number, dx: number, dy: number) => ((Math.atan2(-dy, -dx) * 180) / Math.PI + FRONT[shape]) % 360;
export const leanOf = (dx: number, dy: number) => Math.max(-14, Math.min(14, -dx * 2.2 * Math.sign(dy || 1)));
