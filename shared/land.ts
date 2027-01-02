/**
 * The land: an open grid that goes on in every direction from one point, 0, 0,
 * where four cubes meet. That point is no cube, and neither is anything on the
 * two lines through it: the cubes round it are 1, 1 and −1, 1 and −1, −1 and
 * 1, −1. Inside, the cubes are counted on without a gap, for only so can one
 * reckon with them; `saidOf` and `heardOf` are the way out and in, and whatever
 * somebody reads or writes goes through them.
 * The face in its middle, and everything else on the first screen, belongs to
 * the Budlum team. Everything around it belongs to whoever takes it.
 */
import type { Address, Box, Place, Role } from './types.ts';

/** The number a place is signed with, `GLND`. Whoever takes a cube takes it on the land, whichever chain carries it this month. */
export const LAND = 0x474c_4e44;
/** How far it goes from its middle, in each direction. The wallet signs no place further out. */
export const FAR = 999_999;
/** The first screen, 64 by 36. Nobody else can take a cube here. */
export const HOME: Box = { left: -32, right: 31, low: -18, high: 17 };
export const inside = ({ x, y }: Place, box: Box) => x >= box.left && x <= box.right && y >= box.low && y <= box.high;
export const onLand = ({ x, y }: Place) => Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) <= FAR && Math.abs(y) <= FAR;
export const canTake = (place: Place) => onLand(place) && !inside(place, HOME);
/** What a cube is called along one line, and which one is meant by that. There is no 0: that is the line between two of them. */
export const saidOf = (n: number) => (n < 0 ? n : n + 1);
export const heardOf = (n: number): number | null => (n === 0 ? null : n < 0 ? n : n - 1);
/** One number for a cube, for everything that is looked up by its place. */
export const keyOf = (x: number, y: number) => (y + 1_048_576) * 2_097_152 + (x + 1_048_576);
export const placeOf = (key: number): Place => ({ x: (key % 2_097_152) - 1_048_576, y: Math.floor(key / 2_097_152) - 1_048_576 });

/** The team's cubes as they stand in the drawing: column and row on a page of 64 by 36, those with a flower marked. */
const FACE = ['27 14', '26 15 *', '27 15', '28 15', '26 16', '28 16', '26 17', '28 17', '26 18', '28 18', '26 19', '27 19', '28 19', '27 20', '30 19', '31 20', '32 20', '33 19', '36 14', '35 15', '36 15', '37 15 *', '35 16', '37 16 *', '35 17', '37 17', '35 18', '37 18', '35 19', '36 19', '37 19', '36 20'];
const read = (all: string[]) => all.map((one) => { const [column, row, flower] = one.split(' '); return { x: Number(column) - 32, y: 17 - Number(row), role: (flower ? 'validator' : 'person') as Role }; });
export const TEAM: readonly (Place & { role: Role })[] = read(FACE);

const byte = (address: Address, i: number) => Number.parseInt(address.slice(i * 2, i * 2 + 2), 16) || 0;
const word = (address: Address, i: number) => byte(address, i) * 256 + byte(address, i + 1);
/** Neighbourhoods lie round the first screen like the seeds of a flower, the first ones close to it. */
const AROUND = 72;
function middleOf(n: number): Place { const turn = n * 2.399963229728653; const far = 21 + 10.5 * Math.sqrt(n + 1); return { x: Math.round(Math.cos(turn) * far * 1.28), y: Math.round(Math.sin(turn) * far * 0.86) }; }
/**
 * Where a wallet stands whose owner chose no place. Its address says it: which
 * neighbourhood, and where in it. If somebody is there already it takes the
 * nearest cube that is free, so neighbours stand side by side.
 */
export function placeFor(address: Address, free: (place: Place) => boolean): Place {
  const spread = byte(address, 0) + byte(address, 5); const near = middleOf(Math.floor(((spread / 511) ** 1.6) * AROUND)); const turn = (word(address, 1) / 65536) * 6.283185307179586; const far = Math.sqrt(-2 * Math.log(1 - word(address, 3) / 65537)) * 3.4;
  const from = { x: near.x + Math.round(Math.cos(turn) * far * 1.3), y: near.y + Math.round(Math.sin(turn) * far * 0.8) };
  for (let ring = 0; ring < 400; ring++) for (const [dx, dy] of around(ring)) { const place = { x: from.x + dx, y: from.y + dy }; if (canTake(place) && free(place)) return place; }
  return from;
}
/** Where an application stands, two cubes wide and two high: the nearest free ground to where `word`, 64 letters of hex made from its number, says. */
export const stallFor = (word: string, free: (place: Place) => boolean): Place => placeFor(word, ({ x, y }) => ([[0, 0], [1, 0], [0, 1], [1, 1]] as const).every(([dx, dy]) => canTake({ x: x + dx, y: y + dy }) && free({ x: x + dx, y: y + dy })));
/** The cubes at a distance, going round. */
export function around(ring: number): [number, number][] {
  if (!ring) return [[0, 0]]; const out: [number, number][] = [];
  for (let i = -ring; i < ring; i++) out.push([i, -ring], [ring, i], [-i, ring], [-ring, -i]);
  return out.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
}
