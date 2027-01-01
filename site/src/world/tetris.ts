/**
 * Seven stones of four cubes each, that come from above one after the other
 * into a room without ground. They go to the side, down and round, they can be
 * let fall, and where a row is full it goes and everything over it comes down.
 * Each stone that stays makes it a little faster, and each row that goes a
 * little more. How they turn, and how they
 * give way at a wall, is as it is everywhere. Here is only what happens; the
 * land paints it with the cube it has, in colours of the ring.
 */
import { chance } from '../../../shared/chance.ts';
import type { Place } from '../../../shared/types.ts';
import { curve } from '../own/time.ts';
import type { Guest, Seen } from './land.ts';

type Spot = readonly [column: number, row: number];
export type Now = 'waits' | 'goes' | 'falls';
/** The seven, as they come: on a paper of so many cubes, round whose middle they turn. */
export const STONES: readonly { paper: number; cubes: readonly Spot[] }[] = [
  { paper: 4, cubes: [[0, 1], [1, 1], [2, 1], [3, 1]] }, { paper: 3, cubes: [[0, 0], [0, 1], [1, 1], [2, 1]] }, { paper: 3, cubes: [[2, 0], [0, 1], [1, 1], [2, 1]] }, { paper: 2, cubes: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { paper: 3, cubes: [[1, 0], [2, 0], [0, 1], [1, 1]] }, { paper: 3, cubes: [[1, 0], [0, 1], [1, 1], [2, 1]] }, { paper: 3, cubes: [[0, 0], [1, 0], [1, 1], [2, 1]] },
];
const LONG = 0; const SQUARE = 3;
/** Where a stone goes when it has no room to turn: from one of its four sides to the next. Up is less, as the rows are counted. */
const KICKS: readonly (readonly Spot[])[] = [[[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]];
const KICKS_LONG: readonly (readonly Spot[])[] = [[[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]], [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]], [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]], [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]]];
/** A stone on each of its sides. */
const SIDES = STONES.map(({ paper, cubes }) => { const all: (readonly Spot[])[] = [cubes]; for (let i = 1; i < 4; i++) all.push(all[i - 1].map(([x, y]): Spot => [paper - 1 - y, x])); return all; });

/** So many seconds a stone needs for one row at the beginning, a hundredth less after each stone that stays and two after each row that goes, and never less than that. */
export const PACE = { first: 0.8, stone: 0.99, row: 0.98, least: 0.045 };
/** What one gets for one, two, three and four rows at once. */
export const WORTH = [0, 1, 3, 5, 8] as const;
/** So many stones one sees before they come. */
export const AHEAD = 2;
/** A key that is held: when the stone goes on, and how fast; and how fast it goes down. */
const HELD = { wait: 0.15, each: 0.038, down: 0.034 };
/** It lies still for so long until it stays, and may be moved so often meanwhile. */
const LIES = { long: 0.5, moves: 15 };
const GOES = { long: 0.24, apart: 0.014, wait: 0.12, down: 0.24, fall: 0.09 };
export const OVER = { long: 2.2, each: 0.045, deep: 1.7, one: 0.9 };

/** A cube that stays: which stone it was of, and how many rows over its place it is seen, from when on. */
type Cube = { kind: number; up: number; at: number; wait: number; long: number; /** When it came to lie there. */ lay: number };
type Stone = { kind: number; side: number; x: number; y: number };
/** Where it all is on the land: the upper left cube of the room, and the middle of each of the next stones with the size they are shown in. */
export type Lies = { room: Place; next: readonly (Place & { size: number })[] };

export class Tetris implements Guest {
  now: Now = 'waits'; points = 0; rows = 0; /** How many stones lie there by now, or lay there. */ laid = 0; readonly wide: number; readonly high: number; private ground: (Cube | null)[][]; stone: Stone; next: number[] = []; private bag: number[] = []; private gone: (Cube & { x: number; y: number })[] = [];
  private t = 0; private fell = 0; private lay = 0; private moved = 0; private over = 0; private began = -9; private came = -9; /** Where the stone is seen: a moment behind where it is. */ private eye = { x: 0, y: 0 };
  private side: -1 | 0 | 1 = 0; private since = 0; private down = false; lies: Lies = { room: { x: 0, y: 0 }, next: [] };
  /** Told when it begins, when rows go, when it is over and when it begins anew. */ told: () => void = () => undefined; private readonly chance: () => number;
  constructor(seed: number, wide: number, high: number) { this.chance = chance(seed); this.wide = wide; this.high = high; this.ground = this.empty(); this.stone = this.comes(); }
  private empty(): (Cube | null)[][] { return Array.from({ length: this.high }, () => Array.from({ length: this.wide }, () => null)); }
  /** Seconds for one row. */
  get pace() { return Math.max(PACE.least, PACE.first * PACE.stone ** this.laid * PACE.row ** this.rows); }
  at(x: number, y: number): number | null { return this.ground[y]?.[x]?.kind ?? null; }

  // The stones.
  /** Each of the seven comes once before any of them comes again. */
  private draw(): number { if (!this.bag.length) { this.bag = STONES.map((_, i) => i); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.chance() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } return this.bag.pop() ?? 0; }
  private comes(): Stone { while (this.next.length <= AHEAD) this.next.push(this.draw()); const kind = this.next.shift() ?? 0; const stone = { kind, side: 0, x: Math.floor((this.wide - STONES[kind].paper) / 2), y: kind === LONG ? -1 : 0 }; this.eye = { x: stone.x, y: stone.y - 0.6 }; this.came = this.t; this.fell = this.lay = this.moved = 0; return stone; }
  cubes({ kind, side, x, y }: Stone = this.stone): Spot[] { return SIDES[kind][side].map(([a, b]): Spot => [x + a, y + b]); }
  private fits(stone: Stone): boolean { return this.cubes(stone).every(([x, y]) => x >= 0 && x < this.wide && y < this.high && !(y >= 0 && this.ground[y][x])); }
  /** How many rows it can still go down. */
  private room(): number { let far = 0; while (this.fits({ ...this.stone, y: this.stone.y + far + 1 })) far += 1; return far; }
  private goes(to: Stone): boolean { if (!this.fits(to)) return false; this.stone = to; if (this.moved < LIES.moves) { this.moved += 1; this.lay = 0; } return true; }

  // The hand.
  /** Whatever one does first begins it, and nothing else; whether it goes on. */
  private plays(): boolean { if (this.now === 'goes') return true; if (this.now === 'waits' && this.t - this.began > 0.35) { this.now = 'goes'; this.fell = 0; this.told(); } return false; }
  step_(dx: -1 | 1): boolean { return this.plays() && this.goes({ ...this.stone, x: this.stone.x + dx }); }
  /** To the side as long as it is held; 0 is let go. */
  holds(side: -1 | 0 | 1) { if (side === this.side) return; this.side = side; this.since = 0; if (side) this.step_(side); }
  sinks(on: boolean) { if (on && !this.down && !this.plays()) { this.down = true; return; } if (on && !this.down) this.fell = HELD.down; this.down = on; }
  turns(way: 1 | -1 = 1) { if (!this.plays()) return; const { stone } = this; if (stone.kind === SQUARE) return; const side = (stone.side + way + 4) % 4; const table = stone.kind === LONG ? KICKS_LONG : KICKS; /** Back is the same way as there, only the other way round. */ const kicks = way === 1 ? table[stone.side] : table[side].map(([x, y]): Spot => [-x, -y]); for (const [dx, dy] of kicks) if (this.goes({ ...stone, side, x: stone.x + dx, y: stone.y + dy })) return; }
  /** One row down, by hand. */
  lowers() { if (!this.plays()) return; const to = { ...this.stone, y: this.stone.y + 1 }; if (!this.fits(to)) return; this.stone = to; this.fell = this.lay = 0; }
  /** All the way down, and there it stays. */
  drops() { if (!this.plays()) return; const far = this.room(); this.stone = { ...this.stone, y: this.stone.y + far }; this.stays(Math.min(far, 7)); }
  lets() { this.side = 0; this.down = false; }

  // Time goes by.
  step(t: number, dt: number) {
    this.t = t; if (this.gone.length) this.gone = this.gone.filter(({ at, wait, long }) => t < at + wait + long); const k = 1 - Math.exp(-dt * 34); this.eye.x += (this.stone.x - this.eye.x) * k; this.eye.y += (this.stone.y - this.eye.y) * k; if (this.now === 'falls') { if (t - this.over >= OVER.long) this.anew(); return; } if (this.now !== 'goes') return;
    if (this.side) { this.since += dt; while (this.side && this.since >= HELD.wait) { this.since -= HELD.each; if (!this.step_(this.side)) { this.since = HELD.wait - HELD.each; break; } } }
    const pace = this.down ? Math.min(HELD.down, this.pace) : this.pace; this.fell += dt; while (this.fell >= pace) { const to = { ...this.stone, y: this.stone.y + 1 }; if (!this.fits(to)) { this.fell = 0; break; } this.fell -= pace; this.stone = to; this.lay = 0; }
    if (this.fits({ ...this.stone, y: this.stone.y + 1 })) { this.lay = 0; return; } this.lay += dt; if (this.lay >= LIES.long) this.stays(0);
  }
  /** It stays where it is. It was seen `up` rows further up, and comes from there. */
  private stays(up: number) {
    const { t } = this; this.laid += 1; const cubes = this.cubes(); for (const [x, y] of cubes) if (y >= 0) this.ground[y][x] = { kind: this.stone.kind, up, at: t, wait: 0, long: GOES.fall, lay: t + (up ? GOES.fall * 0.5 : 0) }; if (cubes.every(([, y]) => y < 0)) { this.ends(); return; }
    const full = this.ground.flatMap((row, y) => (row.every((one) => one) ? [y] : [])); if (full.length) this.clears(full, up ? GOES.fall * 0.7 : 0); this.stone = this.comes(); if (!this.fits(this.stone)) this.ends();
  }
  private clears(full: readonly number[], late: number) {
    const { t, wide } = this; for (const y of full) this.ground[y].forEach((one, x) => { if (one) this.gone.push({ ...one, x, y, up: 0, at: t, wait: late + Math.abs(x - (wide - 1) / 2) * GOES.apart, long: GOES.long }); });
    const left = this.ground.flatMap((row, y) => (full.includes(y) ? [] : [{ row, down: full.filter((one) => one > y).length }])); for (const { row, down } of left) if (down) for (const one of row) if (one) Object.assign(one, { up: this.up(one) + down, at: t, wait: late + GOES.wait, long: GOES.down });
    this.ground = [...Array.from({ length: full.length }, () => Array.from({ length: wide }, (): Cube | null => null)), ...left.map(({ row }) => row)]; this.rows += full.length; this.points += WORTH[full.length]; this.told();
  }
  private ends() { this.now = 'falls'; this.over = this.t; this.lets(); this.told(); }
  private anew() { this.now = 'waits'; this.points = this.rows = this.laid = 0; this.ground = this.empty(); this.gone = []; this.bag = []; this.next = []; this.began = this.t; this.stone = this.comes(); this.told(); }

  // What the land asks.
  hides() { return true; }
  *holes() { /* The page itself made the room. */ }
  rests(t: number) { return this.now === 'waits' && t - this.began > 0.8 && t - this.came > 0.8; }
  /** How many rows a cube is still over its place. */
  private up({ up, at, wait, long }: Cube): number { return up ? up * (1 - curve(wait ? 'io' : 'o', (this.t - at - wait) / long)) : 0; }
  seen(): Seen[] {
    const { t, now, lies: { room, next }, high } = this; const all: Seen[] = []; const put = (kind: number, x: number, y: number, more: Partial<Seen> = {}) => { if (y > -1) all.push({ x: room.x + x, y: room.y - y, name: `tile${kind}` as Seen['name'], ...more, ...(y < 0 ? { part: (more.part ?? 1) * (1 + y) } : {}) }); }; const over = now === 'falls' ? t - this.over : -1;
    /** When it is over they go as everybody goes who falls: one row after the other, the lowest first. */ const falls = (y: number): Partial<Seen> => { const s = over - (high - 1 - y) * OVER.each; return s <= 0 ? {} : { size: 1 / (1 + (s * OVER.deep) ** 2), part: 1 - curve('i', s / OVER.one), turn: s * 0.5 }; };
    this.ground.forEach((row, y) => row.forEach((one, x) => { if (!one) return; /** Whoever comes down gives way a little. */ const press = (t - one.lay) / 0.16; const size = press > 0 && press < 1 ? 1 - 0.09 * Math.sin(press * Math.PI) : 1; put(one.kind, x, y - this.up(one), { size, ...(over > 0 ? falls(y) : {}) }); }));
    for (const one of this.gone) { const u = (t - one.at - one.wait) / one.long; put(one.kind, one.x, one.y, u > 0 ? { size: 1 - 0.8 * curve('i', u), part: 1 - curve('s', u) } : {}); }
    if (now !== 'falls') { const { stone } = this; const comes = curve('o', (t - this.came) / 0.18); if (now === 'goes') { const far = this.room(); if (far) for (const [x, y] of this.cubes({ ...stone, y: stone.y + far })) if (y >= 0) put(stone.kind, x, y, { name: `trace${stone.kind}` as Seen['name'], part: 0.62 * comes }); } for (const [x, y] of this.cubes({ ...stone, x: this.eye.x, y: this.eye.y })) put(stone.kind, x, Math.max(y, -0.9), { part: comes }); }
    /** The next ones move up when one has gone into the room. */ const on = 1 - curve('o', (t - this.came) / 0.26); this.next.slice(0, AHEAD).forEach((kind, i) => { const here = next[i]; if (!here) return; const from = next[i + 1] ?? { ...here, y: here.y - 1.2 }; const size = here.size + (from.size - here.size) * on; const [x, y] = [here.x, here.y + (from.y - here.y) * on]; const { cubes } = STONES[kind]; const [xs, ys] = [cubes.map(([a]) => a), cubes.map(([, b]) => b)]; const [mx, my] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; for (const [a, b] of cubes) all.push({ x: x + (a - mx) * size - 0.5, y: y - (b - my) * size - 0.5, name: `tile${kind}` as Seen['name'], size, part: (next[i + 1] ? 1 : 1 - on) * (over > 0 ? Math.max(0, 1 - over / 0.5) : 1) }); });
    return all;
  }
}
