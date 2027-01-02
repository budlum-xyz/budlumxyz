/**
 * His cubes and petals as pictures for the land. Each is the drawing Figma
 * exported; the ground, the writing and the ring only give it other colours,
 * and all of them are read from look.css.
 */
import { inkOf } from '../own/colour.ts';
import { CELL, CROSS, CUBE_LIT, CUBE_SHADED, DIGITS, FLOWER_LIT, SPOT, TRACE } from './drawings.ts';
import { SIGNS } from './signs.ts';

type Ink = readonly [colour: string, part: number];
/** What has a colour of its own on each ground. */
export type Inks = { line: Ink; lit: Ink; cross: Ink; spot: Ink; opened: Ink; cube: Ink; /** Whether light lies round a cube, or a shadow under it. */ glows: boolean; shade: number; /** What is written on a cube. */ on: Ink; /** The line round what belongs together, and the one where the keyboard is. */ edge: Ink; ink: Ink; /** Seven more colours of the ring, for the stones of a game. */ stones: readonly string[] };
/** As the page wears them now. */
export function inksOf(): Inks { const { ground, ink } = document.documentElement.dataset; return { line: inkOf('grid'), lit: inkOf('grid-lit'), cross: inkOf('cross'), spot: inkOf('spot'), opened: inkOf('opened'), cube: inkOf('full'), glows: ground === 'dark' || (ground === 'colored' && ink === 'light'), shade: ground === 'colored' ? 0.36 : 0.42, on: inkOf('on-main'), edge: inkOf('game-edge'), ink: inkOf('ink'), stones: STONES.map((n) => inkOf(`stone-${n}`)[0]) }; }
/** So many colours of the ring a game has. */ const STONES = [0, 1, 2, 3, 4, 5, 6] as const;

const GREEN = '#98AE89';
const pictureOf = (svg: string) => { const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; return image.decode().then(() => image); };
const inked = (svg: string, from: string, [colour, part]: Ink) => svg.replaceAll(`stroke="${from}"`, `stroke="${colour}"`).replaceAll(`fill="${from}"`, `fill="${colour}"`).replace(/stroke-opacity="0\.(1|24)"/g, `stroke-opacity="${part}"`).replace(/fill-opacity="0\.32"/g, `fill-opacity="${part}"`);

/** The right one of the four sides between the petals, on a cube of 60: the mouth of the snake. The curve is that of his petals. */
const SIDE = 'M60 2.612H58.749C58.734 5.857 58.088 9.068 56.846 12.067C55.59 15.1 53.749 17.856 51.427 20.177C49.106 22.499 46.35 24.34 43.317 25.596C40.318 26.838 37.107 27.484 33.862 27.499V27.5H33.75C32.369 27.5 31.25 28.619 31.25 30C31.25 31.38 32.369 32.5 33.75 32.5H33.862C37.107 32.515 40.318 33.161 43.317 34.403C46.35 35.659 49.106 37.5 51.427 39.822C53.749 42.143 55.59 44.899 56.846 47.933C58.088 50.931 58.734 54.142 58.749 57.387H60Z';
/** What is in the mouth lies under the edge of it, so that nothing is seen between them. */
const MOUTH = `<svg width="60" height="60" viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${SIDE}" fill="black"/><path d="M59 2.612V57.387" stroke="black" stroke-width="2"/><path d="${SIDE}" stroke="black" stroke-width="1"/></svg>`;
/** A cube with nothing in that side, not even light: whatever lies under it is seen there. */
const bitten = (svg: string, room: number) => { const wide = 60 + 2 * room; return svg.replace('<g filter=', `<mask id="mouth" maskUnits="userSpaceOnUse" x="0" y="0" width="${wide}" height="${wide}"><rect width="${wide}" height="${wide}" fill="white"/><path d="${SIDE}" transform="translate(${room} ${room})" fill="black"/></mask><g mask="url(#mouth)"><g filter=`).replace('</g><defs>', '</g></g><defs>'); };

/** His cube without the light round it: where many of them stand side by side nobody shines on the others. */
const TILE = CUBE_LIT.replace('<svg width="180" height="180" viewBox="0 0 180 180"', '<svg width="60" height="60" viewBox="60 60 60 60"').replace(/<g filter="[^"]*">/, '<g>').replace(/<filter.*?<\/filter>/s, '');
/** The flag of the minefield: a line, and at it the left one of the four sides between his petals. On a cube of 60, in the middle of it. */
export const FLAG = { side: SIDE, turned: 'translate(66.6 1.6) scale(-.78 .78)', pole: 'M19.8 5.2V54.8', wide: 3.9 } as const;
const flagOf = (colour: string) => `<svg width="60" height="60" viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${FLAG.side}" transform="${FLAG.turned}" fill="${colour}"/><path d="${FLAG.pole}" stroke="${colour}" stroke-width="${FLAG.wide}" stroke-linecap="round"/></svg>`;
/** The sparkle, as large as a cube, with the light or the shadow every cube there has. It is nobody: whoever sees it does not take it for a wallet. */
const sparkleOf = (colour: string, glows: boolean, shade: number) => `<svg width="180" height="180" viewBox="-60 -60 180 180" fill="none" xmlns="http://www.w3.org/2000/svg"><filter id="light" x="-60" y="-60" width="180" height="180" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${glows ? 11 : 6}"/></filter><path d="${SIGNS.sparkle}" transform="scale(.6)" fill="${glows ? colour : 'black'}" opacity="${glows ? 0.8 : shade}" filter="url(#light)"/><path d="${SIGNS.sparkle}" transform="scale(.6)" fill="${colour}"/></svg>`;
/** One of his numbers in the middle of a cube. */
const numberOf = (one: string, colour: string) => { const { box: [, , wide, high], svg } = DIGITS[one]; const k = 33 / high; return `<svg width="60" height="60" viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><g style="color:${colour}" transform="translate(${30 - (wide * k) / 2} ${30 - (high * k) / 2}) scale(${k})">${svg}</g></svg>`; };

type Stone = 0 | 1 | 2 | 3 | 4 | 5 | 6; /** What only the games need. */ export type Toy = 'tile' | 'flag' | `tile${Stone}` | `trace${Stone}` | `n${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;
export type Name = 'cell' | 'lit' | 'cross' | 'spot' | 'opened' | 'full' | 'cube' | 'flower' | 'head' | 'mouth' | 'sparkle' | Toy;
export type Sprite = { image: HTMLCanvasElement; /** How much paper is round the cube, on each side, and how large the cube is on it. */ room: number; side: number };
/** `near` is a size that is there already, or the next larger one of a few: for whatever changes its size while it is seen. */
export type Sprites = { /** Nothing where it was not asked for. */ get: (name: Name, side: number, near?: boolean) => Sprite | null; inks: Inks; /** Another look is worn: what was painted for this one goes, and is painted again if it comes back. */ drops: () => void };

/** The last ones are kept: whoever goes back to a colour does not wait for it. */
const made_ = new Map<string, Promise<Sprites>>();
/** `toys` says that a game is played: nobody else waits for what only that needs. */
export function spritesFor(inks: Inks, toys = false): Promise<Sprites> {
  const key = `${toys} ${JSON.stringify(inks)}`; const had = made_.get(key); if (had) { made_.delete(key); made_.set(key, had); return had; } const made = spritesOf(inks, toys); made.catch(() => made_.delete(key)); made_.set(key, made); if (made_.size > 5) { const [oldest] = made_.keys(); made_.get(oldest)?.then((one) => one.drops(), () => undefined); made_.delete(oldest); } return made;
}
/** So large they are painted while the land comes closer or goes away: between two of them they are only drawn larger. */
const LADDER: readonly number[] = [6, 9, 13, 19, 27, 40, 58, 84];
/** Of every other size only the last ones are kept. Whoever came closer and went away again left a picture of everything in every size behind, and nothing of it was ever given back. */
const KEEPS = 4;
/** All pictures for one look. Each is painted once for every size it is needed in: what is a filter in his drawing costs nothing after that. */
async function spritesOf(inks: Inks, toys: boolean): Promise<Sprites> {
  const { glows, shade } = inks; const cube = glows ? CUBE_LIT : CUBE_SHADED.replace('0 0 0 0.42 0', `0 0 0 ${shade} 0`);
  /** The validator's cube comes with the light of the dark ground; elsewhere it has the shadow every cube there has. */
  const flower = glows ? FLOWER_LIT : FLOWER_LIT.replace('stdDeviation="30"', 'stdDeviation="15"').replace(/0 0 0 0 0\.984 0 0 0 0 0\.988 0 0 0 0 0\.980 0 0 0 0\.42 0/, `0 0 0 0 0.0235 0 0 0 0 0.0275 0 0 0 0 0.0196 0 0 0 ${shade} 0`);
  const spot = glows ? SPOT : SPOT.replace(/0 0 0 0 0\.984 0 0 0 0 0\.988 0 0 0 0 0\.980 0 0 0 0\.42 0/, '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0');
  const made: Partial<Record<Name, readonly [svg: string, room: number]>> = {
    cell: [inked(CELL, '#DDE6D5', inks.line), 0], lit: [inked(CELL, '#DDE6D5', inks.lit), 0], cross: [inked(CROSS, '#FBFCFA', inks.cross), 0], spot: [inked(spot, GREEN, inks.spot), 58.75 / 60], opened: [inked(TRACE, GREEN, inks.opened), 0], full: [inked(TRACE, GREEN, inks.cube), 0],
    cube: [cube.replaceAll(GREEN, inks.cube[0]), glows ? 1 : 0.5], flower: [flower.replaceAll(GREEN, inks.cube[0]), 70.625 / 60],
    head: [bitten(cube.replaceAll(GREEN, inks.cube[0]), glows ? 60 : 30), glows ? 1 : 0.5], mouth: [MOUTH, 0], sparkle: [sparkleOf(inks.cube[0], glows, shade), 1],
    ...(toys ? { tile: [TILE.replaceAll(GREEN, inks.cube[0]), 0], flag: [flagOf(inks.edge[0]), 0], ...Object.fromEntries([...inks.stones.flatMap((colour, i) => [[`tile${i}`, [TILE.replaceAll(GREEN, colour), 0]], [`trace${i}`, [TRACE.replaceAll(GREEN, colour).replace(/fill-opacity="[^"]*"/g, ''), 0]]]), ...Array.from({ length: 8 }, (_, i) => [`n${i + 1}`, [numberOf(String(i + 1), inks.on[0]), 0]])]) } : {}),
  };
  const sheets = new Map(await Promise.all((Object.entries(made) as [Name, readonly [string, number]][]).map(async ([name, [svg, room]]) => [name, { image: await pictureOf(svg), room }] as const)));
  const sizes = new Map<number, Map<Name, Sprite>>(); let last = 0; /** A browser gives the room of a paper back at once when there is nothing on it. */ const frees = (px: number) => { for (const { image } of sizes.get(px)?.values() ?? []) image.width = image.height = 0; sizes.delete(px); if (last === px) last = 0; };
  /** All that is painted in one size. Whichever was asked for last goes last. */
  const sized = (px: number): Map<Name, Sprite> => { const had = sizes.get(px); if (had && px === last) return had; const all = had ?? new Map<Name, Sprite>(); sizes.delete(px); sizes.set(px, all); last = px; if (!had) { const own = [...sizes.keys()].filter((one) => !LADDER.includes(one)); for (const one of own.slice(0, Math.max(0, own.length - KEEPS))) frees(one); } return all; };
  const paint = (name: Name, px: number): Sprite | null => {
    const all = sized(px); const had = all.get(name); if (had) return had; const sheet = sheets.get(name); if (!sheet) return null; const { image, room } = sheet; const k = px / 60; const canvas = document.createElement('canvas'); canvas.width = Math.ceil(image.naturalWidth * k); canvas.height = Math.ceil(image.naturalHeight * k); canvas.getContext('2d')?.drawImage(image, 0, 0, image.naturalWidth * k, image.naturalHeight * k);
    const out = { image: canvas, room: room * px, side: px }; all.set(name, out); return out;
  };
  return { inks, get: (name, side, near = false) => { const px = Math.max(2, Math.round(side)); return !near || sizes.get(px)?.has(name) ? paint(name, px) : paint(name, LADDER.find((one) => one >= px) ?? Math.ceil(px / 40) * 40); }, drops: () => { for (const px of [...sizes.keys()]) frees(px); } };
}
