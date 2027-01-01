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
import { TEAM } from '../../../shared/land.ts';
import type { Place } from '../../../shared/types.ts';
import { curve } from '../own/time.ts';
import { Arrival, type Goal } from './arrives.ts';
import type { Guest, Seen, Stir } from './land.ts';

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
/** A full row: how long a cube of it goes, how much later the next one does, from the middle on, and when those over it come down. */
const GOES = { long: 0.34, apart: 0.02, wait: 0.24, down: 0.3, fall: 0.09 };
/** How long a stone is on its way round, and how long one sees where it fell. */
const TURNS = 0.13; const TRAIL = 0.3;
export const OVER = { long: 2.2, each: 0.045, deep: 1.7, one: 0.9 };

/** A cube that stays: which stone it was of, and how many rows over its place it is seen, from when on. */
type Cube = { kind: number; up: number; at: number; wait: number; long: number; /** When it came to lie there. */ lay: number };
/** Where a stone fell: in this column, from one row to another. */
type Streak = { kind: number; x: number; top: number; end: number; at: number };
type Stone = { kind: number; side: number; x: number; y: number };
/** Where it all is on the land: the upper left cube of the room, and the middle of each of the next stones with the size they are shown in. */
export type Lies = { room: Place; next: readonly (Place & { size: number })[] };

export class Tetris implements Guest {
  now: Now = 'waits'; points = 0; rows = 0; /** How many stones lie there by now, or lay there. */ laid = 0; readonly wide: number; high: number; /** Rows there is no room for on a page that was made lower, the highest first: they are back as soon as there is. */ private above: (Cube | null)[][] = []; /** It takes the place of another one and nobody waits for it: the face does not come again. */ plain = false; private ground: (Cube | null)[][]; stone: Stone; next: number[] = []; private bag: number[] = []; private gone: (Cube & { x: number; y: number })[] = [];
  private t = 0; private fell = 0; private lay = 0; private moved = 0; private over = 0; private began = -9; private came = -9; private arrival: Arrival | null = null; /** What the face was lies in the lowest rows, and goes as full rows do. */ private first = false; /** The next ones lie where they are seen already. */ private still = false; private streaks: Streak[] = []; private spin = { at: -9, way: 1 }; readonly stirs: Stir[] = []; /** Where the stone is seen: a moment behind where it is. */ private eye = { x: 0, y: 0 };
  private side: -1 | 0 | 1 = 0; private since = 0; private down = false; lies: Lies = { room: { x: 0, y: 0 }, next: [] };
  /** Told when it begins, when rows go, when it is over and when it begins anew. */ told: () => void = () => undefined; private readonly chance: () => number;
  constructor(seed: number, wide: number, high: number) { this.chance = chance(seed); this.wide = wide; this.high = high; this.ground = this.empty(); this.stone = this.comes(); }
  private empty(): (Cube | null)[][] { return Array.from({ length: this.high }, () => Array.from({ length: this.wide }, () => null)); }
  /** Seconds for one row. */
  get pace() { return Math.max(PACE.least, PACE.first * PACE.stone ** this.laid * PACE.row ** this.rows); }
  at(x: number, y: number): number | null { return this.ground[y]?.[x]?.kind ?? null; }

  /** The page is higher or lower now: the room gets rows above, or loses them, and the game goes on. What lies there stays on the ground, and the stone stays over it. */
  sizes(high: number) {
    const more = high - this.high; if (!more) return; if (this.arrival) { this.arrival = null; this.first = false; this.came = Math.min(this.came, this.t); } this.high = high; const none = (): (Cube | null)[] => Array.from({ length: this.wide }, () => null);
    if (more > 0) for (let i = 0; i < more; i++) this.ground.unshift(this.above.pop() ?? none()); else this.above.push(...this.ground.splice(0, -more)); if (!this.above.some((row) => row.some(Boolean))) this.above = [];
    for (const one of this.gone) one.y += more; for (const one of this.streaks) { one.top = Math.max(0, one.top + more); one.end += more; } if (this.now !== 'goes') return;
    const top = this.stone.kind === LONG ? -1 : 0; const had = this.stone.y; let y = Math.max(top, had + more); while (!this.fits({ ...this.stone, y })) y -= 1; this.stone = { ...this.stone, y }; this.eye.y += y - had;
  }
  /** Its time goes on where it stood when the page had another room for a while. */
  get resumes() { return this.t; }

  // How it comes.
  /** The face falls into the room: it fills the two lowest rows and is the next two stones, and where there are cubes left the first one. The rows go as every full one does, and then the first stone comes. */
  arrives(at: Place, there: boolean) {
    if (this.plain || this.now !== 'waits') return;
    const { wide, high, lies: { room } } = this; const rows = Array.from({ length: wide * 2 }, (_, i): Goal => ({ x: room.x + (i % wide), y: room.y - (high - 1 - Math.floor(i / wide)), name: `tile${this.hue(i % wide, high - 1 - Math.floor(i / wide))}` as Goal['name'] })); const all = [...rows, ...this.ahead(1).map(({ x, y, name, size }): Goal => ({ x, y, name, size })), ...this.cubes().map(([x, y]): Goal => ({ x: room.x + x, y: room.y - Math.max(0, y), name: `tile${this.stone.kind}` as Goal['name'] }))].slice(0, TEAM.length);
    /** Whoever is lowest falls lowest, and nobody crosses the way of anybody. */ const order = TEAM.map((one, i) => ({ i, one })).sort((a, b) => a.one.y - b.one.y || a.one.x - b.one.x); const low = order.slice(0, rows.length).sort((a, b) => a.one.x - b.one.x || a.one.y - b.one.y); const goals: Goal[] = []; low.forEach(({ i }, n) => { goals[i] = rows[Math.floor(n / 2) + (n % 2) * wide]; }); order.slice(rows.length).forEach(({ i }, n) => { goals[i] = all[rows.length + n] ?? rows[n % rows.length]; });
    this.arrival = new Arrival(this.t, goals, { middle: at, there, how: 'falls', looks: this.wide < 12 ? [0, -1] : [-1, 0] }); this.came = this.arrival.last + 0.1; this.first = true;
  }
  private readonly hue = (x: number, y: number) => (x + (this.high - y) * 3) % STONES.length;
  private hurries() { if (!this.arrival?.on) return; this.arrival.hurries(this.t); this.first = false; this.came = Math.min(this.came, this.t); }
  /** All of the face lies there: it goes as a full row. */
  private settles() { this.first = false; const { high, wide, t } = this; for (const y of [high - 2, high - 1]) { for (let x = 0; x < wide; x++) this.gone.push({ kind: this.hue(x, y), x, y, up: 0, at: t, wait: this.late(x), long: GOES.long, lay: t }); this.sides(y, 1, 0); } /** Where the room is narrow there were cubes left, and the first stone is there already. */ this.came = wide * 2 + AHEAD * 4 < TEAM.length ? t - 1 : t + GOES.wait; this.still = true; }
  private late(x: number) { return Math.abs(x - (this.wide - 1) / 2) * GOES.apart; }
  /** On both sides of a row that goes the ground opens, from the room on, the further the more rows there are. */
  private sides(y: number, many: number, wait: number) { const { room } = this.lies; for (let d = 0; d < 2 + many * 2; d++) for (const x of [-1 - d, this.wide + d]) this.stirs.push({ x: room.x + x, y: room.y - y, part: 1 - d / (3 + many * 2), wait: wait + this.late(0) + d * 0.035 }); }

  // The stones.
  /** Each of the seven comes once before any of them comes again. */
  private draw(): number { if (!this.bag.length) { this.bag = STONES.map((_, i) => i); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.chance() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } return this.bag.pop() ?? 0; }
  private comes(): Stone { while (this.next.length <= AHEAD) this.next.push(this.draw()); const kind = this.next.shift() ?? 0; const stone = { kind, side: 0, x: Math.floor((this.wide - STONES[kind].paper) / 2), y: kind === LONG ? -1 : 0 }; this.eye = { x: stone.x, y: stone.y - 0.6 }; this.came = this.t; this.still = false; this.fell = this.lay = this.moved = 0; this.spin.at = -9; return stone; }
  cubes({ kind, side, x, y }: Stone = this.stone): Spot[] { return SIDES[kind][side].map(([a, b]): Spot => [x + a, y + b]); }
  private fits(stone: Stone): boolean { return this.cubes(stone).every(([x, y]) => x >= 0 && x < this.wide && y < this.high && !(y >= 0 && this.ground[y][x])); }
  /** How many rows it can still go down. */
  private room(): number { let far = 0; while (this.fits({ ...this.stone, y: this.stone.y + far + 1 })) far += 1; return far; }
  private goes(to: Stone): boolean { if (!this.fits(to)) return false; this.stone = to; if (this.moved < LIES.moves) { this.moved += 1; this.lay = 0; } return true; }

  // The hand.
  /** Whatever one does first begins it, and nothing else; whether it goes on. */
  private plays(): boolean { this.hurries(); if (this.now === 'goes') return true; if (this.now === 'waits' && this.t - this.began > 0.35) { this.now = 'goes'; this.fell = 0; this.told(); } return false; }
  step_(dx: -1 | 1): boolean { return this.plays() && this.goes({ ...this.stone, x: this.stone.x + dx }); }
  /** To the side as long as it is held; 0 is let go. */
  holds(side: -1 | 0 | 1) { if (side === this.side) return; this.side = side; this.since = 0; if (side) this.step_(side); }
  sinks(on: boolean) { if (on && !this.down && !this.plays()) { this.down = true; return; } if (on && !this.down) this.fell = HELD.down; this.down = on; }
  turns(way: 1 | -1 = 1) { if (!this.plays()) return; const { stone } = this; if (stone.kind === SQUARE) return; const side = (stone.side + way + 4) % 4; const table = stone.kind === LONG ? KICKS_LONG : KICKS; /** Back is the same way as there, only the other way round. */ const kicks = way === 1 ? table[stone.side] : table[side].map(([x, y]): Spot => [-x, -y]); for (const [dx, dy] of kicks) if (this.goes({ ...stone, side, x: stone.x + dx, y: stone.y + dy })) { this.spin = { at: this.t, way }; return; } }
  /** One row down, by hand. */
  lowers() { if (!this.plays()) return; const to = { ...this.stone, y: this.stone.y + 1 }; if (!this.fits(to)) return; this.stone = to; this.fell = this.lay = 0; }
  /** All the way down, and there it stays. */
  drops() { if (!this.plays()) return; const far = this.room(); if (far > 1) { const cubes = this.cubes(); for (const x of new Set(cubes.map(([a]) => a))) { const top = Math.max(0, Math.min(...cubes.filter(([a]) => a === x).map(([, b]) => b))); this.streaks.push({ kind: this.stone.kind, x, top, end: top + far, at: this.t }); } } this.stone = { ...this.stone, y: this.stone.y + far }; this.stays(Math.min(far, 7)); }
  lets() { this.side = 0; this.down = false; }

  // Time goes by.
  step(t: number, dt: number) {
    this.t = t; if (this.arrival) { if (this.first && t >= this.arrival.last) this.settles(); if (this.arrival.over(t)) this.arrival = null; } if (this.streaks.length) this.streaks = this.streaks.filter(({ at }) => t < at + TRAIL); if (this.gone.length) this.gone = this.gone.filter(({ at, wait, long }) => t < at + wait + long); const k = 1 - Math.exp(-dt * 34); this.eye.x += (this.stone.x - this.eye.x) * k; this.eye.y += (this.stone.y - this.eye.y) * k; if (this.now === 'falls') { if (t - this.over >= OVER.long) this.anew(); return; } if (this.now !== 'goes') return;
    if (this.side) { this.since += dt; while (this.side && this.since >= HELD.wait) { this.since -= HELD.each; if (!this.step_(this.side)) { this.since = HELD.wait - HELD.each; break; } } }
    const pace = this.down ? Math.min(HELD.down, this.pace) : this.pace; this.fell += dt; while (this.fell >= pace) { const to = { ...this.stone, y: this.stone.y + 1 }; if (!this.fits(to)) { this.fell = 0; break; } this.fell -= pace; this.stone = to; this.lay = 0; }
    if (this.fits({ ...this.stone, y: this.stone.y + 1 })) { this.lay = 0; return; } this.lay += dt; if (this.lay >= LIES.long) this.stays(0);
  }
  /** It stays where it is. It was seen `up` rows further up, and comes from there. */
  private stays(up: number) {
    const { t } = this; this.laid += 1; const cubes = this.cubes(); for (const [x, y] of cubes) if (y >= 0) this.ground[y][x] = { kind: this.stone.kind, up, at: t, wait: 0, long: GOES.fall, lay: t + (up ? GOES.fall * 0.5 : 0) }; if (cubes.every(([, y]) => y < 0)) { this.ends(); return; } /** The ground under the room hears it. */ if (up > 1) for (const [x, y] of cubes) if (y === this.high - 1) this.stirs.push({ x: this.lies.room.x + x, y: this.lies.room.y - y - 1, part: 0.9, wait: GOES.fall * 0.6 });
    const full = this.ground.flatMap((row, y) => (row.every((one) => one) ? [y] : [])); if (full.length) this.clears(full, up ? GOES.fall * 0.7 : 0); this.stone = this.comes(); if (!this.fits(this.stone)) this.ends();
  }
  private clears(full: readonly number[], late: number) {
    const { t, wide } = this; for (const y of full) this.ground[y].forEach((one, x) => { if (one) this.gone.push({ ...one, x, y, up: 0, at: t, wait: late + this.late(x), long: GOES.long }); }); for (const y of full) this.sides(y, full.length, late);
    const left = this.ground.flatMap((row, y) => (full.includes(y) ? [] : [{ row, down: full.filter((one) => one > y).length }])); for (const { row, down } of left) if (down) for (const one of row) if (one) Object.assign(one, { /** Whoever was let fall just now lies there already: otherwise they would wait up in the air. */ up: (one.at === t && !one.wait ? 0 : this.up(one)) + down, at: t, wait: late + GOES.wait, long: GOES.down });
    this.ground = [...Array.from({ length: full.length }, () => this.above.pop() ?? Array.from({ length: wide }, (): Cube | null => null)).reverse(), ...left.map(({ row }) => row)]; this.rows += full.length; this.points += WORTH[full.length]; this.told();
  }
  private ends() { this.now = 'falls'; this.over = this.t; this.lets(); this.told(); }
  private anew() { this.now = 'waits'; this.points = this.rows = this.laid = 0; this.ground = this.empty(); this.above = []; this.gone = []; this.streaks = []; this.bag = []; this.next = []; this.began = this.t; this.stone = this.comes(); this.told(); }

  // What the land asks.
  hides() { return true; }
  *holes() { /* The page itself made the room. */ }
  rests() { const { t } = this; return this.now === 'waits' && !this.arrival && !this.gone.length && t - this.began > 0.8 && t - this.came > 0.8; }
  /** How many rows a cube is still over its place. */
  private up({ up, at, wait, long }: Cube): number { return up ? up * (1 - curve(wait ? 'io' : 'o', (this.t - at - wait) / long)) : 0; }
  seen(): Seen[] {
    const { t, now, lies: { room }, high } = this; const all: Seen[] = []; const put = (kind: number, x: number, y: number, more: Partial<Seen> = {}) => { if (y > -1) all.push({ x: room.x + x, y: room.y - y, name: `tile${kind}` as Seen['name'], ...more, ...(y < 0 ? { part: (more.part ?? 1) * (1 + y) } : {}) }); }; const over = now === 'falls' ? t - this.over : -1;
    /** When it is over they go as everybody goes who falls: one row after the other, the lowest first. */ const falls = (y: number): Partial<Seen> => { const s = over - (high - 1 - y) * OVER.each; return s <= 0 ? {} : { size: 1 / (1 + (s * OVER.deep) ** 2), part: 1 - curve('i', s / OVER.one), turn: s * 0.5 }; };
    this.ground.forEach((row, y) => row.forEach((one, x) => { if (!one) return; /** Whoever comes down gives way a little. */ const press = (t - one.lay) / 0.16; const size = press > 0 && press < 1 ? 1 - 0.09 * Math.sin(press * Math.PI) : 1; put(one.kind, x, y - this.up(one), { size, ...(over > 0 ? falls(y) : {}) }); }));
    for (const { kind, x, top, end, at } of this.streaks) { const u = (t - at) / TRAIL; for (let y = top; y < end; y++) put(kind, x, y, { name: `trace${kind}` as Seen['name'], part: 0.7 * ((y - top + 1) / (end - top)) * (1 - curve('o', u)) }); }
    /** Each of them is larger for a moment, turns away and is gone. */ for (const one of this.gone) { const u = (t - one.at - one.wait) / one.long; put(one.kind, one.x, one.y, u > 0 ? { size: u < 0.3 ? 1 + 0.16 * Math.sin((u / 0.3) * Math.PI * 0.5) : 1.16 * (1 - curve('i', (u - 0.3) / 0.7)), part: 1 - curve('i', u), turn: curve('i', (u - 0.2) / 0.8) * 1.2 } : {}); } if (this.arrival) all.push(...this.arrival.seen(t));
    if (now !== 'falls' && t >= this.came) { const { stone } = this; const comes = curve('o', (t - this.came) / 0.18); if (now === 'goes') { const far = this.room(); if (far) for (const [x, y] of this.cubes({ ...stone, y: stone.y + far })) if (y >= 0) put(stone.kind, x, y, { name: `trace${stone.kind}` as Seen['name'], part: 0.62 * comes }); } /** It goes round where it stands, and is not only seen on its next side. */ const { paper } = STONES[stone.kind]; const a = -this.spin.way * (Math.PI / 2) * (1 - curve('o', (t - this.spin.at) / TURNS)); const [cos, sin] = [Math.cos(a), Math.sin(a)]; const m = (paper - 1) / 2; for (const [x, y] of SIDES[stone.kind][stone.side]) { const [dx, dy] = [x - m, y - m]; put(stone.kind, this.eye.x + m + dx * cos - dy * sin, Math.max(this.eye.y + m + dx * sin + dy * cos, -0.9), { part: comes, size: 0.6 + 0.4 * curve('b', (t - this.came) / 0.3), turn: a }); } }
    if (!this.arrival?.on) all.push(...this.ahead(this.still ? 1 : curve('o', (t - this.came) / 0.26), over > 0 ? Math.max(0, 1 - over / 0.5) : 1));
    return all;
  }
  /** The stones that come next, `k` of the way to where they are seen: they move up when one has gone into the room. */
  private ahead(k: number, part = 1): Seen[] {
    const { next } = this.lies; const on = 1 - k; const all: Seen[] = []; this.next.slice(0, AHEAD).forEach((kind, i) => { const here = next[i]; if (!here) return; const from = next[i + 1] ?? { ...here, y: here.y - 1.2 }; const size = here.size + (from.size - here.size) * on; const [x, y] = [here.x, here.y + (from.y - here.y) * on]; const { cubes } = STONES[kind]; const [xs, ys] = [cubes.map(([a]) => a), cubes.map(([, b]) => b)]; const [mx, my] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; for (const [a, b] of cubes) all.push({ x: x + (a - mx) * size - 0.5, y: y - (b - my) * size - 0.5, name: `tile${kind}` as Seen['name'], size, part: (next[i + 1] ? 1 : 1 - on) * part }); });
    return all;
  }
}
