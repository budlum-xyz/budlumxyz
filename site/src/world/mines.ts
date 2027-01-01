/**
 * The minefield without an end. It lies on the ground of the land in fields of
 * eight by eight cubes. Whoever presses a cube opens a wallet on it, and how
 * many of the eight round it are not there is written on it; where none is
 * missing the next ones open as well, as far as that goes, also over the edge
 * of the field. What is a mine elsewhere is a gap here: nothing is there when
 * one presses. Then only this one field is lost and begins anew. Whoever has
 * opened all of a field gets three others beside it. In the beginning there is
 * the one in the middle: whoever loses that one has nothing yet, and all of it
 * begins anew, also what a wave opened beyond its edge.
 *
 * Nobody should have to guess: before a field is played it is laid again until
 * somebody who only reckons gets through it, as far as one can be found.
 * Here is only what happens; the land paints it.
 */
import { chance } from '../../../shared/chance.ts';
import { keyOf, placeOf } from '../../../shared/land.ts';
import type { Box, Place } from '../../../shared/types.ts';
import { curve } from '../own/time.ts';
import type { Edge, Seen } from './land.ts';
import type { Play } from './stage.ts';

/** So many cubes a field is long and high, so many of them are gaps, and so many fields come after each that was opened. */
export const SIDE = 8; export const MANY = 10; export const MORE = 3;
/** How often a field is laid again until it can be reckoned out. */
const TRIES = 60;
/** How long a cube takes to open, and how much later the next one of a wave does. */
const OPENS = { long: 0.3, after: 0.032, most: 0.7 };
/** A field is lost: the gaps in it are seen one after the other, the cubes go, and then it is whole again. */
export const LOST = { after: 0.045, long: 0.26, goes: 0.34, all: 1.5 };
const EDGE = { long: 0.6, /** How much of the line is seen where nobody may play yet, and where all is done. */ shut: 0.5, done: 0.3, pulse: 0.5 };
const RING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** `shut` cannot be played yet, although a wave may have opened some of it. */
type State = 'shut' | 'open' | 'done';
type Field = { column: number; row: number; state: State; /** When that began. */ from: number; mines: Set<number>; /** It was laid so that one gets through it. */ fair: boolean; /** Where and when somebody pressed a gap. */ lost: (Place & { at: number }) | null };
export const fieldOf = ({ x, y }: Place): [column: number, row: number] => [Math.floor((x + SIDE / 2) / SIDE), Math.floor((y + SIDE / 2) / SIDE)];
const round = ({ x, y }: Place): Place[] => RING.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));

export class Mines implements Play {
  readonly fields = new Map<number, Field>(); /** The wallets that were opened, and since when they are seen. */ readonly opened = new Map<number, number>(); readonly flags = new Map<number, number>();
  /** Where the keyboard is. */ cursor: Place | null = null; private box: Box = { left: 0, right: 0, low: 0, high: 0 }; private t = 0; /** Until when something moves. */ private busy = 1; private refused = -9; /** Where and when everything was lost. */ private over: (Place & { at: number }) | null = null; private readonly next: () => number;
  /** Told when something was opened or lost. */ told: () => void = () => undefined; /** Told when a field is done, and which ones come after it. */ won: (field: Place, others: readonly Place[]) => void = () => undefined;
  /** The ground is moved as always, and a little closer, so that the numbers can be read. */
  readonly free: NonNullable<Play['free']> = { z: 1.5, least: 0.7, most: 2.4, eye: null, keeps: (eye) => { this.free.eye = eye; }, looks: (box) => { this.box = box; }, press: (place) => { this.lets(); this.press(place); }, flag: (place) => { this.lets(); this.flag(place); } };
  constructor(seed: number) { this.next = chance(seed); this.fieldAt(0, 0).state = 'open'; }

  /** How many wallets are open. */
  get score() { return this.opened.size; }
  get lost() { for (const { lost } of this.fields.values()) if (lost) return true; return false; }
  get done() { let many = 0; for (const { state } of this.fields.values()) if (state === 'done') many += 1; return many; }

  // The fields.
  fieldAt(column: number, row: number): Field { const key = keyOf(column, row); const had = this.fields.get(key); if (had) return had; const made: Field = { column, row, state: 'shut', from: this.t, mines: this.lays(column, row, []), fair: false, lost: null }; this.fields.set(key, made); return made; }
  private of(place: Place): Field { return this.fieldAt(...fieldOf(place)); }
  private cells({ column, row }: Pick<Field, 'column' | 'row'>): Place[] { const [x, y] = [column * SIDE - SIDE / 2, row * SIDE - SIDE / 2]; return Array.from({ length: SIDE * SIDE }, (_, i) => ({ x: x + (i % SIDE), y: y + Math.floor(i / SIDE) })); }
  /** Gaps somewhere in it; `stay` are there already, and where `free` says so there is none. */
  private lays(column: number, row: number, stay: readonly number[], free: (place: Place) => boolean = () => true): Set<number> { const out = new Set(stay); const all = this.cells({ column, row }).filter((one) => !out.has(keyOf(one.x, one.y)) && free(one)); while (out.size < MANY && all.length) { const [one] = all.splice(Math.floor(this.next() * all.length), 1); out.add(keyOf(one.x, one.y)); } return out; }
  mineAt(place: Place): boolean { return this.of(place).mines.has(keyOf(place.x, place.y)); }
  /** What is written on a cube. */
  numberAt(place: Place): number { let many = 0; for (const one of round(place)) if (this.mineAt(one)) many += 1; return many; }
  private isOpen = ({ x, y }: Place) => this.opened.has(keyOf(x, y));

  /**
   * Lays a field so that one gets through it without guessing, from where
   * somebody presses first or from what is open round it. Whatever can be read
   * from a number already stays as it is, unless the field begins anew.
   */
  private fair(field: Field, first: Place | null, anew = false) {
    const { column, row } = field; const cells = this.cells(field); const safe = new Set(first ? [first, ...round(first)].map(({ x, y }) => keyOf(x, y)) : []); const told = (one: Place) => !anew && round(one).some(this.isOpen);
    const stay = anew ? [] : cells.filter((one) => told(one) && this.mineAt(one)).map(({ x, y }) => keyOf(x, y)); const free = (one: Place) => !safe.has(keyOf(one.x, one.y)) && !told(one) && !this.isOpen(one);
    /** What lies beyond its edge is not touched, only right round the first cube nothing is missing where nobody can know it. */ for (const one of first ? round(first) : []) { const other = this.of(one); if (other !== field && !round(one).some(this.isOpen)) other.mines.delete(keyOf(one.x, one.y)); }
    let best: Set<number> | null = null; let most = -1; for (let i = 0; i < TRIES; i++) { field.mines = this.lays(column, row, stay, free); const far = this.reckons(field, first).size; if (far > most) { most = far; best = field.mines; } if (far >= SIDE * SIDE - field.mines.size) break; } if (best) field.mines = best;
  }
  /** Somebody knows something of a field: one of its cubes is open, or one right beside it. */
  private read(field: Field) { return this.cells(field).some((one) => this.isOpen(one) || round(one).some(this.isOpen)); }
  /** A field is laid once, as soon as somebody knows something of it, so that this is enough to get through. */
  private helps(field: Field, anew = false, wait = 0) { if (!this.read(field)) return; if (!field.fair) { this.fair(field, null, anew); field.fair = true; this.beside(field, wait); } this.gives(field, wait); }
  /** What is laid in one field is read in the ones round it: whoever plays there still gets through. */
  private beside(field: Field, wait: number) { for (const { x, y } of round({ x: field.column, y: field.row })) { const one = this.fields.get(keyOf(x, y)); if (one?.fair) this.gives(one, wait); } }
  /** Where that is not enough, a cube of it that nobody could know opens by itself. */
  private gives(field: Field, wait = 0) { for (let i = 0; i < SIDE && field.state === 'open' && !field.lost; i++) { const known = this.reckons(field, null); const rest = this.cells(field).filter((one) => !this.mineAt(one) && !known.has(keyOf(one.x, one.y))); if (!rest.length) return; const one = rest[Math.floor(this.next() * rest.length)]; this.flags.delete(keyOf(one.x, one.y)); this.spreads([one], one, wait + i * 0.08); } }
  /** Which cubes of a field somebody opens who never guesses. */
  reckons(field: Field, first: Place | null): Set<number> {
    const [x0, y0, wide] = [field.column * SIDE - SIDE / 2 - 2, field.row * SIDE - SIDE / 2 - 2, SIDE + 4]; const all = wide * wide; const at = (i: number): Place => ({ x: x0 + (i % wide), y: y0 + Math.floor(i / wide) }); const inside = (i: number) => { const [a, b] = [i % wide, Math.floor(i / wide)]; return a >= 2 && b >= 2 && a < wide - 2 && b < wide - 2; };
    const mine = new Uint8Array(all); const says = new Int8Array(all).fill(-1); /** 0 nobody knows, 1 open, 2 surely a gap, 3 surely none. */ const known = new Uint8Array(all); const near: number[][] = []; for (let i = 0; i < all; i++) { const [a, b] = [i % wide, Math.floor(i / wide)]; const ring: number[] = []; for (const [dx, dy] of RING) if (a + dx >= 0 && a + dx < wide && b + dy >= 0 && b + dy < wide) ring.push((b + dy) * wide + a + dx); near.push(ring); if (this.mineAt(at(i))) mine[i] = 1; }
    /** On the very edge of what is looked at nobody reckons: there is more round it. */ const whole = (i: number) => near[i].length === 8; for (let i = 0; i < all; i++) if (whole(i) && !mine[i]) says[i] = near[i].reduce((sum, j) => sum + mine[j], 0);
    const opens = (from: number) => { const way = [from]; while (way.length) { const i = way.pop() ?? 0; if (known[i] === 1 || mine[i]) continue; known[i] = 1; if (says[i] === 0) way.push(...near[i]); } };
    for (let i = 0; i < all; i++) if (this.isOpen(at(i))) known[i] = 1; if (first) opens((first.y - y0) * wide + first.x - x0);
    for (let goes = true; goes;) {
      goes = false; const rules: { of: number[]; many: number }[] = []; for (let i = 0; i < all; i++) { if (known[i] !== 1 || says[i] < 0) continue; const of = near[i].filter((j) => known[j] === 0); if (of.length) rules.push({ of, many: says[i] - near[i].reduce((sum, j) => sum + (known[j] === 2 ? 1 : 0), 0) }); }
      /** Only what belongs to the field, or was opened by a wave, can be opened: of the rest one only knows. */ const settle = (of: readonly number[], gap: boolean) => { for (const i of of) { if (known[i] !== 0) continue; goes = true; if (gap) known[i] = 2; else if (inside(i)) opens(i); else known[i] = 3; } };
      for (const { of, many } of rules) if (many === 0) settle(of, false); else if (many === of.length) settle(of, true); if (goes) continue;
      for (const a of rules) { for (const b of rules) { if (a === b || a.of.length >= b.of.length || !a.of.every((i) => b.of.includes(i))) continue; const rest = b.of.filter((i) => !a.of.includes(i)); const many = b.many - a.many; if (many === 0) settle(rest, false); else if (many === rest.length) settle(rest, true); if (goes) break; } if (goes) break; }
    } const out = new Set<number>(); for (let i = 0; i < all; i++) if (inside(i) && known[i] === 1) { const { x, y } = at(i); out.add(keyOf(x, y)); } return out;
  }

  // The hand.
  /** A cube is pressed: it opens, or, where it is open and all its gaps have flags, whatever else is round it. */
  press(place: Place) {
    if (this.over) return; const field = this.of(place); const key = keyOf(place.x, place.y); if (field.lost) return; if (field.state === 'shut' && !this.opened.has(key)) { this.refused = this.t; this.moves(EDGE.pulse); return; } if (this.flags.has(key)) return;
    if (!this.opened.has(key)) { /** The first cube of a field is always one from which one can go on, unless a number beside it says otherwise. */ if (!field.fair && !round(place).some(this.isOpen)) { this.fair(field, place); field.fair = true; this.beside(field, 0.3); } this.opens([place], place); if (!field.lost) this.helps(field, false, 0.3); return; }
    const many = this.numberAt(place); const ring = round(place); if (!many || ring.filter(({ x, y }) => this.flags.has(keyOf(x, y))).length !== many) return; const rest = ring.filter((one) => { const at = keyOf(one.x, one.y); const { state, lost } = this.of(one); return !this.flags.has(at) && !this.opened.has(at) && state !== 'shut' && !lost; }); if (rest.length) this.opens(rest, place);
  }
  /** A flag where one is sure that nothing is there; pressed again it is gone. */
  flag(place: Place) { if (this.over) return; const key = keyOf(place.x, place.y); const { state, lost } = this.of(place); if (this.opened.has(key) || state === 'shut' || lost) { if (state === 'shut') { this.refused = this.t; this.moves(EDGE.pulse); } return; } if (this.flags.has(key)) this.flags.delete(key); else this.flags.set(key, this.t); this.moves(0.4); this.told(); }
  private opens(from: readonly Place[], origin: Place): number | void {
    const gap = from.find((one) => this.mineAt(one)); if (gap) { this.loses(this.of(gap), gap); return; } const last = this.spreads(from, origin); this.told(); return last;
  }
  /** The wave goes from cube to cube, over every edge, until it comes to numbers. */
  private spreads(from: readonly Place[], origin: Place, late = 0) {
    const touched = new Map<Field, boolean>(); let edge = [...from]; let last = late;
    for (let guard = 0; edge.length && guard < 400; guard++) { const more: Place[] = []; for (const one of edge) { const key = keyOf(one.x, one.y); const field = this.of(one); if (this.opened.has(key) || this.flags.has(key) || field.lost) continue; if (!touched.has(field)) touched.set(field, this.cells(field).some(this.isOpen)); const wait = late + Math.min(OPENS.most, Math.hypot(one.x - origin.x, one.y - origin.y) * OPENS.after); last = Math.max(last, wait); this.opened.set(key, this.t + wait); if (this.numberAt(one) === 0) more.push(...round(one)); } edge = more; }
    this.moves(last + OPENS.long); const here = this.of(origin); for (const [field, had] of touched) if (field !== here && !had && !field.fair && field.state === 'open') this.helps(field, false, last); for (const field of touched.keys()) this.ends(field, last); return last;
  }
  /** Whether all of it is open. Then its gaps are known, and three others come. */
  private ends(field: Field, wait = 0) {
    if (field.state !== 'open' || field.lost || this.cells(field).some((one) => !this.isOpen(one) && !this.mineAt(one))) return; field.state = 'done'; field.from = this.t + wait; for (const key of field.mines) if (!this.flags.has(key)) this.flags.set(key, this.t + wait + this.next() * 0.25);
    const others = this.after(field); for (const one of others) { one.state = 'open'; one.from = this.t + wait + 0.2; this.helps(one, false, wait + 0.3); } this.moves(wait + 1.2); this.won({ x: field.column, y: field.row }, others.map(({ column, row }) => ({ x: column, y: row }))); /** A wave may have opened all of one before. */ for (const one of others) this.ends(one, wait);
  }
  /** Three of those right beside it, by chance; where there are not so many left, the nearest beside any other. */
  private after({ column, row }: Field): Field[] {
    const mix = <T,>(all: T[]): T[] => { for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } return all; }; const beside = (one: Pick<Field, 'column' | 'row'>) => round({ x: one.column, y: one.row }).map(({ x, y }) => this.fieldAt(x, y)).filter(({ state }) => state === 'shut'); const out = mix(beside({ column, row })).slice(0, MORE);
    if (out.length < MORE) { const rest = new Set<Field>(); for (const one of [...this.fields.values()]) if (one.state !== 'shut') for (const other of beside(one)) if (!out.includes(other)) rest.add(other); const far = (one: Field) => Math.hypot(one.column - column, one.row - row); out.push(...mix([...rest]).sort((a, b) => far(a) - far(b)).slice(0, MORE - out.length)); } return out;
  }
  private loses(field: Field, { x, y }: Place) { field.lost = { x, y, at: this.t }; if (!this.done) { this.over = field.lost; this.flags.clear(); } for (const key of this.flags.keys()) { const [a, b] = fieldOf(placeOf(key)); if (a === field.column && b === field.row) this.flags.delete(key); } this.moves(LOST.all + 0.5); this.told(); }
  /** Nothing was done yet: all of it is as it was in the beginning. */
  private begins() { this.over = null; this.opened.clear(); this.flags.clear(); this.fields.clear(); this.fieldAt(0, 0).state = 'open'; this.moves(0.5); this.told(); }
  /** Only this one field is as it was before anybody came, and its gaps are somewhere else. */
  private anew(field: Field) { for (const { x, y } of this.cells(field)) this.opened.delete(keyOf(x, y)); field.lost = null; field.fair = false; field.from = this.t; this.moves(0.5); if (this.read(field)) this.helps(field, true, 0.2); else field.mines = this.lays(field.column, field.row, []); /** Whoever played beside it knew something from it. */ this.beside(field, 0.3); this.told(); }

  // Time goes by.
  private moves(long: number) { this.busy = Math.max(this.busy, this.t + long + 0.1); }
  step(t: number) { this.t = t; if (this.over) { if (t - this.over.at >= LOST.all) this.begins(); return; } for (const field of this.fields.values()) if (field.lost && t - field.lost.at >= LOST.all) this.anew(field); }
  rests(t: number) { return t > this.busy; }

  // What the land asks.
  hides() { return true; }
  private *shown(): Iterable<Place> { const { left, right, low, high } = this.box; for (let y = high; y >= low; y--) for (let x = left; x <= right; x++) yield { x, y }; }
  /** How far the cubes of a lost field are on their way out, from the place where somebody pressed. */
  private going(field: Field, { x, y }: Place): number { const lost = this.over ?? field.lost; return lost ? curve('i', (this.t - lost.at - 0.22 - Math.min(0.85, Math.hypot(x - lost.x, y - lost.y) * 0.035)) / LOST.goes) : 0; }
  *holes(): Iterable<Place & { part: number }> { for (const field of this.fields.values()) { const { lost } = field; if (!lost) continue; const back = curve('o', (this.t - lost.at - LOST.all + 0.34) / 0.34); for (const key of field.mines) { const one = placeOf(key); const part = Math.min(1 - back, curve('o', (this.t - lost.at - Math.hypot(one.x - lost.x, one.y - lost.y) * LOST.after) / LOST.long)); if (part > 0) yield { ...one, part }; } } }
  seen(): Seen[] {
    const all: Seen[] = []; const { t } = this; for (const one of this.shown()) {
      const key = keyOf(one.x, one.y); const from = this.opened.get(key); const flag = this.flags.get(key); if (flag !== undefined) { const u = (t - flag) / 0.34; if (u > 0) all.push({ ...one, name: 'flag', size: 0.5 + 0.5 * curve('b', u), part: curve('o', u * 2), stands: true }); continue; }
      if (from === undefined) continue; const u = (t - from) / OPENS.long; if (u <= 0) continue; const gone = this.going(this.of(one), one); if (gone >= 1) continue; const size = (0.5 + 0.5 * curve('b', u)) * (1 - 0.7 * gone); const part = curve('o', u * 1.6) * (1 - gone); all.push({ ...one, name: 'tile', size, part, stands: true }); const many = this.numberAt(one); if (many) all.push({ ...one, name: `n${many}` as Seen['name'], size, part: part * curve('o', u * 1.6 - 0.4), stands: true });
    } return all;
  }
  /** Where one field ends and the next begins there is a line, as far as one sees: everybody is to know that they are all of eight by eight. */
  private bounds(): Edge[] { const { left, right, low, high } = this.box; const half = SIDE / 2; const more = { far: 1, part: EDGE.shut, thick: 1 }; const out: Edge[] = []; for (let x = Math.floor((left + half) / SIDE) * SIDE - half; x <= right + 1; x += SIDE) out.push({ x, y: low - 1, wide: 0, high: high - low + 3, ...more }); for (let y = Math.floor((low + half) / SIDE) * SIDE - half; y <= high + 1; y += SIDE) out.push({ x: left - 1, y, wide: right - left + 3, high: 0, ...more }); return out; }
  /** Round every field that can be played it is brighter, and there is one round the cube where the keyboard is. */
  edges(): Edge[] {
    const { t } = this; const pulse = Math.max(0, 1 - (t - this.refused) / EDGE.pulse); const out: Edge[] = []; for (const { column, row, state, from, lost } of this.fields.values()) { if (state === 'shut') continue; const since = t - from; const part = state === 'done' ? 1 - (1 - EDGE.done) * curve('o', since / 0.5) : 1; out.push({ x: column * SIDE - SIDE / 2, y: row * SIDE - SIDE / 2, wide: SIDE, high: SIDE, far: state === 'done' || column === 0 && row === 0 && !this.done ? 1 : curve('io', since / EDGE.long), part, thick: 1 + (state === 'open' ? 0.5 + 0.9 * Math.sin(pulse * Math.PI) : 0) + (lost ? 0.6 * Math.max(0, 1 - (t - lost.at) / 0.5) : 0) }); }
    /** Whoever is done lies under those that are still played. */ out.sort((a, b) => a.part - b.part); out.unshift(...this.bounds()); if (this.cursor) out.push({ ...this.cursor, wide: 1, high: 1, far: 1, part: 1, thick: 1, ink: true }); return out;
  }
  /** The keyboard goes from cube to cube. */
  goes(dx: number, dy: number) { const { cursor } = this; this.cursor = cursor ? { x: cursor.x + dx, y: cursor.y + dy } : { x: Math.round((this.box.left + this.box.right) / 2), y: Math.round((this.box.low + this.box.high) / 2) }; this.moves(0); return this.cursor; }
  lets() { if (!this.cursor) return; this.cursor = null; this.moves(0); }
}
