/**
 * His cubes and petals as pictures for the land. Each is the drawing Figma
 * exported; the ground only gives it another colour, as the design file does.
 */
import { CELL, CHOSEN_LIT, CHOSEN_SHADED, CROSS, CUBE_LIT, CUBE_SHADED, FLOWER_LIT, SPOT, TRACE } from './drawings.ts';

export type Tone = 'dark' | 'light' | 'colored';
/** What has a colour of its own on each ground, as `rgb / part`. */
export type Inks = { line: Ink; lit: Ink; cross: Ink; spot: Ink; trace: Ink; opened: Ink; cube: Ink; chosen: Ink; glow: Ink };
type Ink = readonly [colour: string, part: number];
const GREEN = '#98AE89'; const WHITE = '#FBFCFA'; const BLACK = '#060705';
/** The colours of the design file, ground by ground. The coloured ground can have another hue: then its lines go with it. */
export function inksOf(tone: Tone, own: (light: number, part?: number) => string): Inks {
  if (tone === 'dark') return { line: ['#DDE6D5', 0.1], lit: [WHITE, 0.34], cross: [WHITE, 0.24], spot: [GREEN, 1], trace: [GREEN, 0.32], opened: [GREEN, 0.32], cube: [GREEN, 1], chosen: [BLACK, 1], glow: [WHITE, 1] };
  if (tone === 'light') return { line: ['#4B5A41', 0.13], lit: ['#3C4634', 0.34], cross: [BLACK, 0.22], spot: ['#7F9670', 1], trace: [GREEN, 0.44], opened: [GREEN, 0.44], cube: [GREEN, 1], chosen: [WHITE, 1], glow: [WHITE, 1] };
  return { line: [own(13.9), 0.17], lit: [own(10), 0.34], cross: [own(5), 0.26], spot: [WHITE, 1], trace: [WHITE, 0.36], opened: [WHITE, 0.36], cube: [WHITE, 1], chosen: [own(51.4), 1], glow: [WHITE, 1] };
}
const pictureOf = (svg: string) => { const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; return image.decode().then(() => image); };
const inked = (svg: string, from: string, [colour, part]: Ink) => svg.replaceAll(`stroke="${from}"`, `stroke="${colour}"`).replaceAll(`fill="${from}"`, `fill="${colour}"`).replace(/stroke-opacity="0\.(1|24)"/g, `stroke-opacity="${part}"`).replace(/fill-opacity="0\.32"/g, `fill-opacity="${part}"`);

export type Name = 'cell' | 'lit' | 'cross' | 'spot' | 'trace' | 'opened' | 'full' | 'cube' | 'chosen' | 'flower';
/** How much paper is round the cube of a picture, in parts of a cube, on each side. */
type Sheet = { image: HTMLImageElement; room: number };
export type Sprites = { tone: Tone; inks: Inks; get: (name: Name, side: number) => { image: HTMLCanvasElement; room: number } };

/** The same for one hue. The last ones are kept: whoever goes back to a ground does not wait for it. */
const made_ = new Map<string, Promise<Sprites>>();
export function spritesFor(tone: Tone, hue: number): Promise<Sprites> {
  const key = tone === 'colored' ? `${tone} ${hue}` : tone; const had = made_.get(key); if (had) { made_.delete(key); made_.set(key, had); return had; } const made = spritesOf(tone, inksOf(tone, (light) => `hsl(${hue - 11} 24% ${light}%)`)); made.catch(() => made_.delete(key)); made_.set(key, made); if (made_.size > 4) made_.delete([...made_.keys()][0]); return made;
}
/** All pictures for one ground. Each is drawn once for every size it is needed in. */
async function spritesOf(tone: Tone, inks: Inks): Promise<Sprites> {
  const lit = tone === 'dark'; const shade = (svg: string) => (tone === 'colored' ? svg.replace('0 0 0 0.42 0', '0 0 0 0.36 0') : svg); const [cube, chosen] = lit ? [CUBE_LIT, CHOSEN_LIT] : [shade(CUBE_SHADED), shade(CHOSEN_SHADED)];
  /** The validator's cube comes with the light of the dark ground; elsewhere it has the shadow every cube there has. */
  const flower = lit ? FLOWER_LIT : FLOWER_LIT.replace('stdDeviation="30"', 'stdDeviation="15"').replace(/0 0 0 0 0\.984 0 0 0 0 0\.988 0 0 0 0 0\.980 0 0 0 0\.42 0/, `0 0 0 0 0.0235 0 0 0 0 0.0275 0 0 0 0 0.0196 0 0 0 ${tone === 'colored' ? 0.36 : 0.42} 0`);
  const spot = lit ? SPOT : SPOT.replace(/0 0 0 0 0\.984 0 0 0 0 0\.988 0 0 0 0 0\.980 0 0 0 0\.42 0/, '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0');
  const made: Record<Name, readonly [svg: string, room: number]> = {
    cell: [inked(CELL, '#DDE6D5', inks.line), 0], lit: [inked(CELL, '#DDE6D5', inks.lit), 0], cross: [inked(CROSS, '#FBFCFA', inks.cross), 0], spot: [inked(spot, '#98AE89', inks.spot), 58.75 / 60], trace: [inked(TRACE, '#98AE89', inks.trace), 0], opened: [inked(TRACE, '#98AE89', inks.opened), 0], full: [inked(TRACE, '#98AE89', inks.cube), 0],
    cube: [cube.replaceAll(GREEN, inks.cube[0]), lit ? 1 : 0.5], chosen: [chosen.replaceAll(GREEN, inks.cube[0]).replace(lit ? '#060705' : 'stroke="#FBFCFA"', lit ? inks.chosen[0] : `stroke="${inks.chosen[0]}"`), lit ? 1 : 0.5], flower: [flower.replaceAll(GREEN, inks.cube[0]), 70.625 / 60],
  };
  const names = Object.keys(made) as Name[]; const sheets = Object.fromEntries(await Promise.all(names.map(async (name) => [name, { image: await pictureOf(made[name][0]), room: made[name][1] }] as const))) as Record<Name, Sheet>;
  const sizes = new Map<string, { image: HTMLCanvasElement; room: number }>();
  const get = (name: Name, side: number) => {
    const px = Math.max(2, Math.round(side)); const key = `${name} ${px}`; const had = sizes.get(key); if (had) return had; if (sizes.size > 90) sizes.clear();
    const { image, room } = sheets[name]; const k = px / 60; const canvas = document.createElement('canvas'); canvas.width = Math.ceil(image.naturalWidth * k); canvas.height = Math.ceil(image.naturalHeight * k); canvas.getContext('2d')?.drawImage(image, 0, 0, image.naturalWidth * k, image.naturalHeight * k); const out = { image: canvas, room: room * px }; sizes.set(key, out); return out;
  };
  return { tone, inks, get };
}
