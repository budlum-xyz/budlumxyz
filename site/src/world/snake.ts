/**
 * The game on the land. The four cubes round 0, 0 are a snake: it goes where
 * the hand goes, eats the wallets it meets and is faster after each of them.
 * Before it cubes of the ground go, and whoever gets into such a gap falls
 * through it. Here is only what happens; the land paints it with the cubes it
 * has, and the stage says when time goes by.
 */
import { chance } from '../../../shared/chance.ts';
import { keyOf } from '../../../shared/land.ts';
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
type Pit = Place & { from: number };
type Food = Place & { role: Role; from: number };
/** Somebody on the way into the mouth. */
type Bite = Seen & { from: number };

/** The four cubes that meet in 0, 0. */
export const START: readonly Place[] = [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: -1 }, { x: -1, y: -1 }];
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
/** How much of the ground is gone, at first and at most. */
const GONE = { first: 0.07, more: 0.0022, most: 0.17 };
/** How long somebody takes into the mouth, how long a cube of the snake is wider then, and how much. */
const BITE = 0.16; const SWELL = { long: 0.3, much: 0.2, apart: 0.07 };
/** Falling: so fast in the end, so long until then, and how long it is watched at most. */
const FALL = { fast: 14, slow: 0.75, most: 5 };

export class Snake implements Guest {
  now: Now = 'waits'; eaten = 0; /** From the head on: where each cube goes, and where it comes from. */ body: readonly Place[] = START; private was: readonly Place[] = START; /** How far it is from there. */ private part = 0;
  /** Where it goes, and what the hand said since. */ way: Way = [0, 0]; private wishes: Way[] = []; /** The side it went to last: whoever falls on the way up or down glides there. */ private side = 1;
  readonly pits = new Map<number, Pit>(); readonly foods = new Map<number, Food>(); /** Wallets of the land that were eaten: they are back when the game begins anew. */ private readonly gone = new Set<number>(); private bites: Bite[] = []; private meals: number[] = []; private t = 0; private fell = 0; private began = -9;
  /** Told when it begins, eats, falls or begins anew. */ told: () => void = () => undefined; private readonly next: () => number;
  constructor(seed: number) { this.next = chance(seed); }
  /** Cubes in a second. */
  get speed() { return SPEED * FASTER ** this.eaten; }

  // The hand.
  steer(way: Way) {
    if (this.now === 'falls' || (this.now === 'waits' && this.t - this.began < 0.35)) return; if (this.now === 'waits') { this.begins(way); return; }
    const last = this.wishes.at(-1) ?? this.way; /** Nobody turns round on the spot. */ if ((last[0] === way[0] && last[1] === way[1]) || (last[0] === -way[0] && last[1] === -way[1]) || this.wishes.length > 1) return; this.wishes.push(way);
  }
  /** Of the four cubes the one that lies there is the head, and the others follow it round. */
  private begins([dx, dy]: Way) { const head = { x: dx ? (dx > 0 ? 0 : -1) : 0, y: dy ? (dy > 0 ? 0 : -1) : 0 }; const [sx, sy] = dx ? [0, -1] : [-1, 0]; const at = (back: number, beside: number): Place => ({ x: head.x - dx * back + sx * beside, y: head.y - dy * back + sy * beside }); this.body = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]; this.way = [dx, dy]; if (dx) this.side = dx; this.now = 'goes'; this.part = 0; this.goes(null); this.told(); }

  // Time goes by.
  step(t: number, dt: number, world: World) {
    this.t = t; this.bites = this.bites.filter(({ from }) => t < from + BITE); this.meals = this.meals.filter((at) => t < at + 2); if (this.now === 'falls') { if (this.lost(world)) this.anew(); return; } if (this.now !== 'goes') return;
    this.part += dt * this.speed; while (this.part >= 1) { this.part -= 1; /** It has arrived there, and there is nothing under it. */ if (this.pits.has(keyOf(this.body[0].x, this.body[0].y))) { this.was = this.body; this.part = 0; this.fell = t; this.now = 'falls'; this.told(); return; } this.goes(world); }
  }
  /** One cube on. */
  private goes(world: World | null) {
    const wish = this.wishes.shift(); if (wish) { this.way = wish; if (wish[0]) this.side = wish[0]; } this.was = this.body; const head = { x: this.body[0].x + this.way[0], y: this.body[0].y + this.way[1] }; this.body = [head, ...this.body.slice(0, -1)]; if (!world) return;
    this.eats(head, world); this.forgets(head, world.sees); this.feeds(head, world); this.opens(head, world);
  }
  private eats(head: Place, world: World) {
    const key = keyOf(head.x, head.y); const food = this.foods.get(key); const wallet = food ? null : this.walletAt(head, world); if (!food && !wallet) return; const name = food ? (food.role === 'person' ? 'cube' : 'flower') : wallet?.empty ? 'cross' : wallet?.role === 'person' ? 'cube' : 'flower';
    this.foods.delete(key); if (wallet) this.gone.add(key); this.bites.push({ ...head, name, from: this.t }); this.meals.push(this.t); this.eaten += 1; this.told();
  }
  private walletAt(place: Place, world: World): Cube | null { const key = keyOf(place.x, place.y); if (this.gone.has(key) || this.pits.has(key)) return null; return world.wallet(place); }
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
      if (row.some((one) => one.x > head.x + right || one.y > head.y + up || Math.max(Math.abs(one.x - head.x), Math.abs(one.y - head.y)) < 4 || this.pits.has(keyOf(one.x, one.y)) || this.open(one.x, one.y) > 1)) continue;
      row.forEach((one, n) => this.foods.set(keyOf(one.x, one.y), { ...one, role: this.next() < 0.6 ? 'person' : 'validator', from: this.t + n * 0.06 })); return;
    }
  }
  /**
   * Shapes of the ground go all round it, never so near that one could not see
   * them in time. Between two of them there is always a cube that stays: so
   * every place can be got to, and a way leads on from everywhere.
   */
  private opens(head: Place, world: World) {
    const { left, right, up, down } = world.sees; const [wide, high] = [left + right + 7, up + down + 7]; const aim = wide * high * Math.min(GONE.most, GONE.first + this.eaten * GONE.more); const far = Math.max(6, Math.ceil(this.speed)); const nearX = Math.min(far, left + 1, right + 1); const nearY = Math.min(far, up + 1, down + 1);
    for (let i = 0; i < 10 && this.pits.size < aim; i++) {
      const shape = SHAPES[Math.floor(this.next() * SHAPES.length)]; const [turned, a, b] = [this.next() < 0.5, this.next() < 0.5 ? 1 : -1, this.next() < 0.5 ? 1 : -1]; const x0 = head.x - left - 3 + Math.floor(this.next() * wide); const y0 = head.y - down - 3 + Math.floor(this.next() * high); const cells = shape.map(([x, y]): Place => (turned ? { x: x0 + y * a, y: y0 + x * b } : { x: x0 + x * a, y: y0 + y * b })); const own = new Set(cells.map(({ x, y }) => keyOf(x, y)));
      const free = cells.every(({ x, y }) => (Math.abs(x - head.x) >= nearX || Math.abs(y - head.y) >= nearY) && !this.pits.has(keyOf(x, y)) && !this.stands({ x, y }, world) && RING.every(([dx, dy]) => own.has(keyOf(x + dx, y + dy)) || !this.pits.has(keyOf(x + dx, y + dy))) && SIDES.every(([dx, dy]) => !this.stands({ x: x + dx, y: y + dy }, world) || this.open(x + dx, y + dy, own) < 2));
      if (free) cells.forEach(({ x, y }, n) => this.pits.set(keyOf(x, y), { x, y, from: this.t + n * AFTER }));
    }
  }
  private stands(place: Place, world: World) { const key = keyOf(place.x, place.y); return this.foods.has(key) || this.walletAt(place, world) !== null || this.body.some(({ x, y }) => x === place.x && y === place.y); }
  /** Back to where it all begins. */
  private anew() { this.now = 'waits'; this.eaten = 0; this.body = this.was = START; this.part = 0; this.way = [0, 0]; this.wishes = []; this.pits.clear(); this.foods.clear(); this.gone.clear(); this.bites = []; this.meals = []; this.began = this.t; this.told(); }

  // Where everything is.
  /** The corner of one of its cubes, in cubes. */
  private at(i: number): Place { const [a, b] = [this.was[i], this.body[i]]; return { x: a.x + (b.x - a.x) * this.part, y: a.y + (b.y - a.y) * this.part }; }
  get head(): Place { return this.at(0); }
  /** On through the gap: the same way as before, and down at an angle, slower than one falls. */
  private glides(since: number): Place { const [dx, dy] = this.way; const v = Math.min(10, Math.max(5, this.speed)); const { fast, slow } = FALL; const settles = 1 - Math.exp(-since / slow); const sways = Math.sin(since * 3.4) * 0.4 * settles; return { x: (dx || this.side * 0.9) * v * since + sways, y: dy * v * settles * slow - fast * (since - slow * settles) }; }
  /** Its cubes go one after the other, each over the edge where the head went. */
  private falling(i: number): { place: Place; turn: number; under: boolean } {
    const gone = (this.t - this.fell) * this.speed; const left = i - gone; if (left > 0) { const [a, b] = [this.body[Math.ceil(left)], this.body[Math.floor(left)]]; const part = Math.ceil(left) - left; return { place: { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part }, turn: 0, under: false }; }
    const since = this.t - this.fell - i / this.speed; const { x, y } = this.glides(since); return { place: { x: this.body[0].x + x, y: this.body[0].y + y }, turn: Math.sin(since * 2.3) * 0.42 * (this.way[0] || this.side), under: true };
  }
  private lost({ sees }: World): boolean { if (this.t - this.fell > FALL.most) return true; const { place, under } = this.falling(this.body.length - 1); const from = this.body[0]; return under && (place.y < from.y - sees.down - 5 || Math.abs(place.x - from.x) > Math.max(sees.left, sees.right) + 5); }
  /** Wider for a moment, from the mouth on. */
  private swell(i: number) { let more = 0; for (const at of this.meals) { const u = (this.t - at - BITE * 0.4 - i * SWELL.apart) / SWELL.long; if (u > 0 && u < 1) more = Math.max(more, Math.sin(u * Math.PI)); } return 1 + SWELL.much * more; }

  // What the land asks.
  hides(cube: Cube) { const key = keyOf(cube.x, cube.y); return this.gone.has(key) || this.pits.has(key); }
  *holes(): Iterable<Place & { part: number }> { for (const { x, y, from } of this.pits.values()) { const part = curve('o', (this.t - from) / GOES); if (part > 0) yield { x, y, part }; } }
  seen(): Seen[] {
    const { t } = this; const all: Seen[] = []; for (const { x, y, role, from } of this.foods.values()) { const u = (t - from) / 0.42; if (u > 0) all.push({ x, y, name: role === 'person' ? 'cube' : 'flower', size: 0.4 + 0.6 * curve('b', u), part: curve('o', u), stands: true }); }
    for (const { from, ...one } of this.bites) all.push({ ...one, size: 1 - 0.7 * curve('i', (t - from) / BITE) }); const comes = this.now === 'waits' ? (t - this.began) / 0.36 : 1;
    // The head lies over those that follow it.
    for (let i = this.body.length - 1; i >= 0; i--) if (this.now === 'falls') { const { place, turn, under } = this.falling(i); all.push({ ...place, name: 'cube', turn, under }); } else all.push({ ...this.at(i), name: 'cube', size: this.swell(i) * (0.6 + 0.4 * curve('b', comes)), part: curve('o', comes) }); return all;
  }
}
