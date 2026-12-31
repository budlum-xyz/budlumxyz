/**
 * His cubes and petals as pictures for the land. Each is the drawing Figma
 * exported; the ground, the writing and the ring only give it other colours,
 * and all of them are read from look.css.
 */
import { inkOf } from '../own/colour.ts';
import { CELL, CROSS, CUBE_LIT, CUBE_SHADED, FLOWER_LIT, SPOT, TRACE } from './drawings.ts';

type Ink = readonly [colour: string, part: number];
/** What has a colour of its own on each ground. */
export type Inks = { line: Ink; lit: Ink; cross: Ink; spot: Ink; opened: Ink; cube: Ink; /** Whether light lies round a cube, or a shadow under it. */ glows: boolean; shade: number };
/** As the page wears them now. */
export function inksOf(): Inks { const { ground, ink } = document.documentElement.dataset; return { line: inkOf('grid'), lit: inkOf('grid-lit'), cross: inkOf('cross'), spot: inkOf('spot'), opened: inkOf('opened'), cube: inkOf('full'), glows: ground === 'dark' || (ground === 'colored' && ink === 'light'), shade: ground === 'colored' ? 0.36 : 0.42 }; }

const GREEN = '#98AE89';
const pictureOf = (svg: string) => { const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; return image.decode().then(() => image); };
const inked = (svg: string, from: string, [colour, part]: Ink) => svg.replaceAll(`stroke="${from}"`, `stroke="${colour}"`).replaceAll(`fill="${from}"`, `fill="${colour}"`).replace(/stroke-opacity="0\.(1|24)"/g, `stroke-opacity="${part}"`).replace(/fill-opacity="0\.32"/g, `fill-opacity="${part}"`);

/** The right one of the four sides between the petals, on a cube of 60: the mouth of the snake. The curve is that of his petals. */
const SIDE = 'M60 2.612H58.749C58.734 5.857 58.088 9.068 56.846 12.067C55.59 15.1 53.749 17.856 51.427 20.177C49.106 22.499 46.35 24.34 43.317 25.596C40.318 26.838 37.107 27.484 33.862 27.499V27.5H33.75C32.369 27.5 31.25 28.619 31.25 30C31.25 31.38 32.369 32.5 33.75 32.5H33.862C37.107 32.515 40.318 33.161 43.317 34.403C46.35 35.659 49.106 37.5 51.427 39.822C53.749 42.143 55.59 44.899 56.846 47.933C58.088 50.931 58.734 54.142 58.749 57.387H60Z';
/** What is in the mouth lies under the edge of it, so that nothing is seen between them. */
const MOUTH = `<svg width="60" height="60" viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${SIDE}" fill="black"/><path d="M59 2.612V57.387" stroke="black" stroke-width="2"/><path d="${SIDE}" stroke="black" stroke-width="1"/></svg>`;
/** A cube with nothing in that side, not even light: whatever lies under it is seen there. */
const bitten = (svg: string, room: number) => { const wide = 60 + 2 * room; return svg.replace('<g filter=', `<mask id="mouth" maskUnits="userSpaceOnUse" x="0" y="0" width="${wide}" height="${wide}"><rect width="${wide}" height="${wide}" fill="white"/><path d="${SIDE}" transform="translate(${room} ${room})" fill="black"/></mask><g mask="url(#mouth)"><g filter=`).replace('</g><defs>', '</g></g><defs>'); };

export type Name = 'cell' | 'lit' | 'cross' | 'spot' | 'opened' | 'full' | 'cube' | 'flower' | 'head' | 'mouth';
export type Sprite = { image: HTMLCanvasElement; /** How much paper is round the cube, on each side, and how large the cube is on it. */ room: number; side: number };
/** `near` is a size that is there already, or the next larger one of a few: for whatever changes its size while it is seen. */
export type Sprites = { get: (name: Name, side: number, near?: boolean) => Sprite };

/** The last ones are kept: whoever goes back to a colour does not wait for it. */
const made_ = new Map<string, Promise<Sprites>>();
export function spritesFor(inks: Inks): Promise<Sprites> {
  const key = JSON.stringify(inks); const had = made_.get(key); if (had) { made_.delete(key); made_.set(key, had); return had; } const made = spritesOf(inks); made.catch(() => made_.delete(key)); made_.set(key, made); if (made_.size > 5) made_.delete([...made_.keys()][0]); return made;
}
/** So large they are painted while the land comes closer or goes away: between two of them they are only drawn larger. */
const LADDER = [6, 9, 13, 19, 27, 40, 58, 84] as const;
/** All pictures for one look. Each is painted once for every size it is needed in: what is a filter in his drawing costs nothing after that. */
async function spritesOf(inks: Inks): Promise<Sprites> {
  const { glows, shade } = inks; const cube = glows ? CUBE_LIT : CUBE_SHADED.replace('0 0 0 0.42 0', `0 0 0 ${shade} 0`);
  /** The validator's cube comes with the light of the dark ground; elsewhere it has the shadow every cube there has. */
  const flower = glows ? FLOWER_LIT : FLOWER_LIT.replace('stdDeviation="30"', 'stdDeviation="15"').replace(/0 0 0 0 0\.984 0 0 0 0 0\.988 0 0 0 0 0\.980 0 0 0 0\.42 0/, `0 0 0 0 0.0235 0 0 0 0 0.0275 0 0 0 0 0.0196 0 0 0 ${shade} 0`);
  const spot = glows ? SPOT : SPOT.replace(/0 0 0 0 0\.984 0 0 0 0 0\.988 0 0 0 0 0\.980 0 0 0 0\.42 0/, '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0');
  const made: Record<Name, readonly [svg: string, room: number]> = {
    cell: [inked(CELL, '#DDE6D5', inks.line), 0], lit: [inked(CELL, '#DDE6D5', inks.lit), 0], cross: [inked(CROSS, '#FBFCFA', inks.cross), 0], spot: [inked(spot, GREEN, inks.spot), 58.75 / 60], opened: [inked(TRACE, GREEN, inks.opened), 0], full: [inked(TRACE, GREEN, inks.cube), 0],
    cube: [cube.replaceAll(GREEN, inks.cube[0]), glows ? 1 : 0.5], flower: [flower.replaceAll(GREEN, inks.cube[0]), 70.625 / 60],
    head: [bitten(cube.replaceAll(GREEN, inks.cube[0]), glows ? 60 : 30), glows ? 1 : 0.5], mouth: [MOUTH, 0],
  };
  const names = Object.keys(made) as Name[]; const sheets = Object.fromEntries(await Promise.all(names.map(async (name) => [name, { image: await pictureOf(made[name][0]), room: made[name][1] }] as const))) as Record<Name, { image: HTMLImageElement; room: number }>;
  const sizes = new Map<string, Sprite>();
  const paint = (name: Name, px: number): Sprite => {
    const key = `${name} ${px}`; const had = sizes.get(key); if (had) return had; const { image, room } = sheets[name]; const k = px / 60; const canvas = document.createElement('canvas'); canvas.width = Math.ceil(image.naturalWidth * k); canvas.height = Math.ceil(image.naturalHeight * k); canvas.getContext('2d')?.drawImage(image, 0, 0, image.naturalWidth * k, image.naturalHeight * k);
    const out = { image: canvas, room: room * px, side: px }; sizes.set(key, out); return out;
  };
  return { get: (name, side, near = false) => { const px = Math.max(2, Math.round(side)); return !near || sizes.has(`${name} ${px}`) ? paint(name, px) : paint(name, LADDER.find((one) => one >= px) ?? Math.ceil(px / 40) * 40); } };
}
