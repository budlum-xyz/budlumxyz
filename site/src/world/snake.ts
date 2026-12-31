/**
 * The game on the land. The four cubes round 0, 0 are a snake: it goes where
 * the hand goes, eats the wallets it meets and is one cube longer and a little
 * faster after each of them. Cubes of the ground go, the more the longer it
 * stays in one place, and long lines of them go right across its way. It can
 * jump over one cube and no more, which is as wide as a line is; whoever gets
 * into a gap falls through it: away from whoever looks, for the land is seen
 * from above. The face belongs to the land and not to the game. Here is only
 * what happens; the land paints it with the cubes it has, and the stage says
 * when time goes by.
 */
import { chance } from '../../../shared/chance.ts';
import { keyOf, TEAM } from '../../../shared/land.ts';
import type { Cube, Place, Role } from '../../../shared/types.ts';
import { curve } from '../own/time.ts';
import type { Guest, Seen } from './land.ts';

/** One cube further: to the right and up. */
export type Way = readonly [right: number, up: number];
export type Now = 'waits' | 'goes' | 'falls';
/** So many cubes are looked at from the head on, to each side. */
export type Reach = { left: number; right: number; up: number; down: number };
/** What the game has to know of the land: who stands there, how far one sees something to eat, and how far one sees at all. */
export type World = { wallet: (place: Place) => Cube | null; near: Reach; sees: Reach };
type Pit = Place & { from: number; /** It is part of a line. */ line?: true };
/** Where a cube of the snake is, on the ground or in the air over it. */
export type Cell = Place & { over?: true };
type Food = Place & { role: Role; from: number };
/** Somebody in the mouth: the head goes over them, and with its next cube they go down. */
type Bite = Place & { name: Seen['name']; down: boolean };

/** The four cubes that meet in 0, 0. */
export const START: readonly Cell[] = [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: -1 }, { x: -1, y: -1 }];
/** Cubes in a second at the beginning, and how much faster it is after each wallet. */
export const SPEED = 6; export const FASTER = 1.02;
/** As far as this there is always somebody to eat, where the page shows so much. */
export const FOOD = 20;
/** What goes from the ground at once. None of them has a hole in it or a bay in which one could get caught. */
export const SHAPES: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0], [1, 0]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 0]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]], [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]],
];
const RING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const; const SIDES = RING.slice(0, 4);
/** A cube of the ground goes like every other one that goes, and the next of its shape a little after it. */
export const GOES = 0.26; const AFTER = 0.045;
/** How much of the ground is gone: where the snake is new, how much more with every second it stays once it has been there for a while, and at most. */
export const GONE = { first: 0.035, after: 6, more: 0.0012, most: 0.11 };
/** The lines: how many cubes long at most and at least, how much of what one sees they are long, how much of the ground they are, how many of them lie across the way it goes, and how fast they open from their middle on. */
export const LINE = { most: 20, least: 6, of: 0.7, share: 0.025, ahead: 0.65, after: 0.03 };
/** Jumping: how much larger a cube is up there and how far up it is seen, and until when somebody who is on the way into a gap already may still jump. */
const JUMP = { larger: 0.3, up: 0.34, late: 0.5 };
/** It stays as long as it is no further than this from where it was, and each cube it goes beyond that takes so many seconds back. */
export const STAYS = { near: 12, forgets: 0.3 };
/** The face of the land: in the game nobody stands there. */
const FACE: ReadonlySet<number> = new Set(TEAM.map(({ x, y }) => keyOf(x, y)));
/** Whoever was eaten goes through the whole snake: how long a cube of it is wider then, how much, and how much later the next one is. */
const SWELL = { long: 0.3, much: 0.2, apart: 0.07 };
/** So small is whoever goes into the mouth, so that it is seen round them. */
const SMALL = 0.52;
/** Falling: after so many seconds the game begins anew; how fast it gets smaller, how far it is carried on while it does, and how it turns. */
export const FALL = { long: 4, deep: 0.8, on: 0.4, turns: 0.5, /** All of it is over the edge after so many seconds, however long it is. */ over: 1.4 };
/** How far up a cube is on its way from one place to the next, where it left the ground at `since` of the way. */
const rise = (a: Cell | undefined, b: Cell, part: number, since = 0) => (!a ? (b.over ? 1 : 0) : b.over ? Math.sin((Math.max(0, part - since) / (1 - since)) * Math.PI * 0.5) : a.over ? Math.cos(part * Math.PI * 0.5) : 0);

export class Snake implements Guest {
  now: Now = 'waits'; eaten = 0; /** From the head on: where each cube goes, and where it comes from. */ body: readonly Cell[] = START; private was: readonly Cell[] = START; /** How far it is from there. */ private part = 0; /** How far it was when it jumped too late, and still did. */ private late = 0;
  /** Where it goes, and what the hand said since. */ way: Way = [0, 0]; private wishes: (Way | 'jump')[] = []; /** Where it stays, and for how many seconds. */ private here: Place = { x: 0, y: 0 }; private stays = 0;
  readonly pits = new Map<number, Pit>(); readonly foods = new Map<number, Food>(); /** Wallets of the land that were eaten: they are back when the game begins anew. */ private readonly gone = new Set<number>(); private bites: Bite[] = []; private meals: number[] = []; private t = 0; private fell = 0; private began = -9;
  /** Told when it begins, eats, falls or begins anew. */ told: () => void = () => undefined; private readonly next: () => number;
  constructor(seed: number) { this.next = chance(seed); }
  /** Cubes in a second. */
  get speed() { return SPEED * FASTER ** this.eaten; }

  // The hand.
  steer(way: Way) {
    if (this.now === 'falls' || (this.now === 'waits' && this.t - this.began < 0.35)) return; if (this.now === 'waits') { this.begins(way); return; }
    const ways = this.wishes.filter((one) => one !== 'jump'); const last = ways.at(-1) ?? this.way; /** Nobody turns round on the spot. */ if ((last[0] === way[0] && last[1] === way[1]) || (last[0] === -way[0] && last[1] === -way[1]) || ways.length > 1) return; this.wishes.push(way);
  }
  /** Over the next cube, and down on the one after it: straight on, and never two at once. */
  jump() {
    const [head] = this.body; if (this.now !== 'goes' || head.over || this.wishes.includes('jump')) return;
    if (this.part < JUMP.late && !this.was[0].over && this.pits.has(keyOf(head.x, head.y))) { this.body = [{ ...head, over: true }, ...this.body.slice(1)]; this.late = this.part; return; } this.wishes.push('jump');
  }
  /** Of the four cubes the one that lies there is the head, and the others follow it round. */
  private begins([dx, dy]: Way) { const head = { x: dx ? (dx > 0 ? 0 : -1) : 0, y: dy ? (dy > 0 ? 0 : -1) : 0 }; const [sx, sy] = dx ? [0, -1] : [-1, 0]; const at = (back: number, beside: number): Place => ({ x: head.x - dx * back + sx * beside, y: head.y - dy * back + sy * beside }); this.body = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]; this.way = [dx, dy]; this.now = 'goes'; this.part = 0; this.goes(null); this.told(); }

  // Time goes by.
  step(t: number, dt: number, world: World) {
    this.t = t; this.meals = this.meals.filter((at) => t < at + 1 + this.body.length * SWELL.apart); if (this.now === 'falls') { if (t - this.fell >= FALL.long) this.anew(); return; } if (this.now !== 'goes') return;
    this.stays += dt; this.part += dt * this.speed; while (this.part >= 1) { this.part -= 1; /** It has arrived there, and there is nothing under it. */ const [head] = this.body; if (!head.over && this.pits.has(keyOf(head.x, head.y))) { this.was = this.body; this.part = this.late = 0; this.bites = []; this.fell = t; this.now = 'falls'; this.told(); return; } this.goes(world); }
  }
  /** One cube on. */
  private goes(world: World | null) {
    let over = false; /** Whoever is in the air comes down first. */ if (!this.body[0].over) { const wish = this.wishes.shift(); if (wish && wish !== 'jump') this.way = wish; if (wish === 'jump') over = true; else if (this.wishes[0] === 'jump') { this.wishes.shift(); over = true; } }
    this.late = 0; this.was = this.body; this.bites = this.bites.filter(({ down }) => !down).map((one) => ({ ...one, down: true })); const head: Cell = { x: this.body[0].x + this.way[0], y: this.body[0].y + this.way[1], ...(over ? { over } : {}) }; this.body = [head, ...this.body.slice(0, -1)]; if (!world) return;
    this.goesOn(head); /** Whoever is under it while it jumps stays there. */ if (!over) this.eats(head, world); this.forgets(head, world.sees); this.feeds(head, world); this.opens(head, world);
  }
  /** Whoever goes on to new ground takes the place where they stay along, and what the old one did to them is forgotten. */
  private goesOn({ x, y }: Place) { const pull = (from: number, to: number) => Math.max(to - STAYS.near, Math.min(to + STAYS.near, from)); const here = { x: pull(this.here.x, x), y: pull(this.here.y, y) }; if (here.x === this.here.x && here.y === this.here.y) return; this.here = here; this.stays = Math.max(0, this.stays - 1 / this.speed - STAYS.forgets); }
  /** How much of the ground is gone here by now. */
  get gaps() { return Math.min(GONE.most, GONE.first + Math.max(0, this.stays - GONE.after) * GONE.more); }
  private eats(head: Place, world: World) {
    const key = keyOf(head.x, head.y); const food = this.foods.get(key); const wallet = food ? null : this.walletAt(head, world); if (!food && !wallet) return; const name = food ? (food.role === 'person' ? 'cube' : 'flower') : wallet?.empty ? 'cross' : wallet?.role === 'person' ? 'cube' : 'flower';
    this.foods.delete(key); if (wallet) this.gone.add(key); this.bites.push({ x: head.x, y: head.y, name, down: false }); this.meals.push(this.t); /** It is longer: where its end was there is one more. */ this.body = [...this.body, this.was[this.was.length - 1]]; this.eaten += 1; this.told();
  }
  private walletAt(place: Place, world: World): Cube | null { const key = keyOf(place.x, place.y); if (FACE.has(key) || this.gone.has(key) || this.pits.has(key)) return null; return world.wallet(place); }
  /** Behind it the ground is whole again, as soon as nobody sees it. */
  private forgets({ x, y }: Place, { left, right, up, down }: Reach) { const out = (one: Place, more: number) => one.x < x - left - more || one.x > x + right + more || one.y > y + up + more || one.y < y - down - more; for (const [key, one] of this.pits) if (out(one, 8)) this.pits.delete(key); for (const [key, one] of this.foods) if (out(one, 8)) this.foods.delete(key); }
  /** How many of the four beside it are gone. */
  private open(x: number, y: number, also?: ReadonlySet<number>) { let many = 0; for (const [dx, dy] of SIDES) { const key = keyOf(x + dx, y + dy); if (this.pits.has(key) || also?.has(key)) many += 1; } return many; }

  /** Where nobody is left to eat somebody new stands: alone, two beside each other, or four. */
  private feeds(head: Place, world: World) {
    const { left, right, up, down } = world.near; for (const { x, y } of this.foods.values()) if (x >= head.x - left && x <= head.x + right && y <= head.y + up && y >= head.y - down) return;
    for (let y = head.y - down; y <= head.y + up; y++) for (let x = head.x - left; x <= head.x + right; x++) if (this.walletAt({ x, y }, world)) return;
    const luck = this.next(); const many = luck < 0.55 ? 1 : luck < 0.82 ? 2 : 4; for (let i = 0; i < 80; i++) {
      const flat = this.next() < 0.5; const x = head.x - left + Math.floor(this.next() * (left + right + 1)); const y = head.y - down + Math.floor(this.next() * (up + down + 1)); const row = Array.from({ length: i < 60 ? many : 1 }, (_, n): Place => (flat ? { x: x + n, y } : { x, y: y + n }));
      if (row.some((one) => one.x > head.x + right || one.y > head.y + up || Math.max(Math.abs(one.x - head.x), Math.abs(one.y - head.y)) < 4 || this.pits.has(keyOf(one.x, one.y)) || this.lies(one) || this.open(one.x, one.y) > 1)) continue;
      row.forEach((one, n) => this.foods.set(keyOf(one.x, one.y), { ...one, role: this.next() < 0.6 ? 'person' : 'validator', from: this.t + n * 0.06 })); return;
    }
  }
  /**
   * Shapes of the ground go all round it, never so near that one could not see
   * them in time, and never more than one with each cube it goes. Between two
   * of them there is always a cube that stays: so every place can be got to,
   * and a way leads on from everywhere. That is so for the lines too: beyond
   * each of them one can come down.
   */
  private opens(head: Place, world: World) {
    const { left, right, up, down } = world.sees; const [wide, high] = [left + right + 7, up + down + 7]; const aim = wide * high * this.gaps; const far = Math.max(6, Math.ceil(this.speed)); const nearX = Math.min(far, left + 1, right + 1); const nearY = Math.min(far, up + 1, down + 1);
    const own = new Set<number>(); const free = (cells: readonly Place[]) => { own.clear(); for (const { x, y } of cells) own.add(keyOf(x, y)); return cells.every(({ x, y }) => (Math.abs(x - head.x) >= nearX || Math.abs(y - head.y) >= nearY) && !this.pits.has(keyOf(x, y)) && !this.stands({ x, y }, world) && RING.every(([dx, dy]) => own.has(keyOf(x + dx, y + dy)) || !this.pits.has(keyOf(x + dx, y + dy))) && SIDES.every(([dx, dy]) => !this.stands({ x: x + dx, y: y + dy }, world) || this.open(x + dx, y + dy, own) < 2)); };
    let lines = 0; for (const { line } of this.pits.values()) if (line) lines += 1; const [goesX, goesY] = this.way; /** One alone never takes all of it. */ const room = wide * high * LINE.share;
    for (let i = 0; i < 6; i++) {
      const ahead = this.next() < LINE.ahead; const flat = ahead ? goesY !== 0 : this.next() < 0.5; const most = Math.min(LINE.most, Math.round(Math.min(room * 0.6, (flat ? left + right : up + down) * LINE.of))); const long = Math.max(LINE.least, Math.round(most * (0.6 + 0.4 * this.next()))); if (lines + long > room) continue;
      /** Across its way, and not so that one of the ends would be right before it. */ const beside = Math.floor(long * (0.3 + 0.4 * this.next())); const [near, sight] = flat ? [nearY, goesY > 0 ? up : down] : [nearX, goesX > 0 ? right : left]; const off = near + Math.floor(this.next() * Math.max(1, sight + 4 - near)); const x0 = !ahead ? head.x - left - 3 + Math.floor(this.next() * wide) : flat ? head.x - beside : head.x + goesX * off; const y0 = !ahead ? head.y - down - 3 + Math.floor(this.next() * high) : flat ? head.y + goesY * off : head.y - beside;
      const cells = Array.from({ length: long }, (_, n): Place => (flat ? { x: x0 + n, y: y0 } : { x: x0, y: y0 + n })); if (free(cells)) { cells.forEach(({ x, y }, n) => this.pits.set(keyOf(x, y), { x, y, from: this.t + Math.abs(n - (long - 1) / 2) * LINE.after, line: true })); return; }
    }
    for (let i = 0; i < 10 && this.pits.size - lines < aim; i++) {
      const shape = SHAPES[Math.floor(this.next() * SHAPES.length)]; const [turned, a, b] = [this.next() < 0.5, this.next() < 0.5 ? 1 : -1, this.next() < 0.5 ? 1 : -1]; const x0 = head.x - left - 3 + Math.floor(this.next() * wide); const y0 = head.y - down - 3 + Math.floor(this.next() * high); const cells = shape.map(([x, y]): Place => (turned ? { x: x0 + y * a, y: y0 + x * b } : { x: x0 + x * a, y: y0 + y * b }));
      if (free(cells)) { cells.forEach(({ x, y }, n) => this.pits.set(keyOf(x, y), { x, y, from: this.t + n * AFTER })); return; }
    }
  }
  private stands(place: Place, world: World) { const key = keyOf(place.x, place.y); return this.foods.has(key) || this.walletAt(place, world) !== null || this.lies(place); }
  private lies(place: Place) { return this.body.some(({ x, y }) => x === place.x && y === place.y); }
  /** Back to where it all begins. */
  private anew() { this.now = 'waits'; this.eaten = 0; this.body = this.was = START; this.part = this.late = 0; this.way = [0, 0]; this.wishes = []; this.here = { x: 0, y: 0 }; this.stays = 0; this.pits.clear(); this.foods.clear(); this.gone.clear(); this.bites = []; this.meals = []; this.began = this.t; this.told(); }

  // Where everything is.
  /** The corner of one of its cubes, in cubes. */
  private at(i: number): Place { const b = this.body[i]; const a = this.was[i] ?? b; return { x: a.x + (b.x - a.x) * this.part, y: a.y + (b.y - a.y) * this.part }; }
  get head(): Place { return this.at(0); }
  private high(i: number) { return rise(this.was[i], this.body[i], this.part, i ? 0 : this.late); }
  /** Its cubes go one after the other, each over the edge where the head went, and from there straight down: seen from above they stay where they are and only get smaller. */
  private falling(i: number): { place: Place; size: number; part: number; turn: number; under: boolean; high: number } {
    const speed = Math.max(this.speed, this.body.length / FALL.over); const gone = (this.t - this.fell) * speed; const left = i - gone; if (left > 0) { const [a, b] = [this.body[Math.ceil(left)], this.body[Math.floor(left)]]; const part = Math.ceil(left) - left; return { place: { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part }, size: 1, part: 1, turn: 0, under: false, high: rise(a, b, part) }; }
    const since = this.t - this.fell - i / speed; const size = 1 / (1 + (since * FALL.deep) ** 2); const on = FALL.on * since * size; const [head] = this.body; return { place: { x: head.x + this.way[0] * on, y: head.y + this.way[1] * on }, size, part: 0.3 + 0.7 * size, turn: since * FALL.turns, under: true, high: 0 };
  }
  /** Wider for a moment, from the mouth on. */
  private swell(i: number) { let more = 0; for (const at of this.meals) { const u = (this.t - at - 1 / this.speed - i * SWELL.apart) / SWELL.long; if (u > 0 && u < 1) more = Math.max(more, Math.sin(u * Math.PI)); } return 1 + SWELL.much * more; }

  // What the land asks.
  hides(cube: Cube) { const key = keyOf(cube.x, cube.y); return FACE.has(key) || this.gone.has(key) || this.pits.has(key); }
  *holes(): Iterable<Place & { part: number }> { for (const { x, y, from } of this.pits.values()) { const part = curve('o', (this.t - from) / GOES); if (part > 0) yield { x, y, part }; } }
  seen(): Seen[] {
    const { t } = this; const all: Seen[] = []; for (const { x, y, role, from } of this.foods.values()) { const u = (t - from) / 0.42; if (u > 0) all.push({ x, y, name: role === 'person' ? 'cube' : 'flower', size: 0.4 + 0.6 * curve('b', u), part: curve('o', u), stands: true }); }
    const comes = this.now === 'waits' ? (t - this.began) / 0.36 : 1; const cubes: { high: number; seen: Seen[] }[] = [];
    // The head lies over those that follow it, and whoever jumps over all of them.
    for (let i = this.body.length - 1; i >= 0; i--) {
      let one: Seen; let high: number; if (this.now === 'falls') { const { place, high: up, ...how } = this.falling(i); high = up; one = { ...place, name: 'cube', ...how }; } else { high = this.high(i); one = { ...this.at(i), name: 'cube', size: this.swell(i) * (0.6 + 0.4 * curve('b', comes)), part: curve('o', comes) }; }
      one.y += JUMP.up * high; one.size = (one.size ?? 1) * (1 + JUMP.larger * high); cubes.push({ high, seen: i || this.now === 'waits' ? [one] : this.mouth(one) });
    } cubes.sort((a, b) => a.high - b.high); for (const { seen } of cubes) all.push(...seen); return all;
  }
  /** The side of the head where it goes is its mouth. That is black and lies lowest, whoever is eaten lies on it, and the other three sides and the sparkle lie over them: so they go right through it. */
  private mouth(one: Seen): Seen[] {
    const [dx, dy] = this.way; const head: Seen = { ...one, name: 'head', turn: (one.turn ?? 0) - Math.atan2(dy, dx) }; const { part } = this;
    return [{ ...head, name: 'mouth' }, ...this.bites.map(({ down, ...bite }): Seen => (down ? { name: bite.name, x: one.x - dx * part * 0.8, y: one.y - dy * part * 0.8, size: SMALL * Math.max(0, 1 - 1.2 * part) } : { ...bite, size: 1 - (1 - SMALL) * curve('s', part / 0.6) })), head];
  }
}
