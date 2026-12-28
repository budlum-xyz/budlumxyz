/**
 * What is painted of the land: his cube as often as it fits, the light that
 * falls on its lines, the wallets, and whatever moves between them. The page
 * says which cubes it needs and they go; nothing is laid over them.
 */
import { curve, Track, type Curve } from '../own/time.ts';
import { chance } from '../own/shapes.ts';
import { keyOf } from '../../../shared/land.ts';
import type { Address, Box, Cube, Place } from '../../../shared/types.ts';
import type { Sprites } from '../art/sprites.ts';
import { Camera } from './camera.ts';
import { spotKey, type Frame } from './frame.ts';

/** A light: where, how far it reaches, how strongly it falls on the lines and how much of it is seen itself. */
export type Light = { /** On the land, or on the page. */ on: 'land' | 'page'; x: number; y: number; rx: number; ry: number; lines: number; glow: number };
type Lit = Light & { lines_: Track; glow_: Track; gone: boolean };
type Stand = { cube: Cube; from: number; long: number; a: number; b: number; e: Curve; drop: boolean };
type Gone = { column: number; row: number; from: number; a: number; b: 0 | 1; /** How much of a picture behind it is seen, from 0 to 1, and when that goes if nobody looks through any more. */ lit: number; out: number; /** What on the page needs it, and when it goes again where that needs it only later. */ of: string; again: number };
type Petal = { x: number; y: number; from: number; hold: number; part: number; kept: boolean };
type Run = { way: readonly Place[]; from: number; pace: number; token: string; to: Address | null; dive: boolean; rise: boolean; told: boolean };
/** What a cube goes through where it stands: its first money fills its petals, or somebody becomes a validator and they open. */
type Change = { how: 'fills' | 'opens'; from: number };
/** A picture behind the ground: where it lies on the page, and through which cubes of the page it is seen. */
export type Seen = { image: HTMLImageElement; x: number; y: number; width: number; height: number; /** Each of them with the moment from which it is seen there, or no more. */ cells: ReadonlyMap<number, { from: number; on: boolean }> };
export type Mood = 'calm' | 'sad';
/**
 * How everybody leaves the ground when something else needs it: into the thing
 * that takes their place, off with the turning key, or up on the other end of
 * the threads. They come back the same way.
 */
export type Leaves = 'gather' | 'sweep' | 'rise';
type Away = { how: Leaves; /** Where they go, on the page. */ to: readonly (readonly [number, number])[]; on: boolean; from: number; before: Away | null };
const LEAVES: Readonly<Record<Leaves, { out: number; back: number }>> = { gather: { out: 0.6, back: 0.54 }, sweep: { out: 0.36, back: 0.4 }, rise: { out: 0.62, back: 0.6 } };
/** When all of them are gone, and when they are all back. */
const ALL_GONE = 0.95;

/** The face: which of its cubes are an eye, and the four of the mouth, on the land. */
const inEye = ({ x, y }: Place) => (y >= -3 && y <= 3 && ((x >= -6 && x <= -4) || (x >= 3 && x <= 5)) ? 0 - y : null);
const MOUTH: Readonly<Record<string, number>> = { '-2 -2': -1, '-1 -3': 1, '0 -3': 1, '1 -2': -1 };
/** How long the eyes are closed when they blink. */
const BLINK = 0.05; const TAIL = 5; const FADE = 0.9; /** How long money falls. */ const FALLS = 0.34;
/** A cube that goes shrinks into its middle; one that comes back grows out of it. */
const GOES = 0.26; const COMES = 0.3;
/** The petals fill one after the other: across, and across again. Then they are a cube. */
const QUARTERS = [[0, 0], [1, 1], [1, 0], [0, 1]] as const; const FILLS = { cross: 0.1, first: 0.12, apart: 0.26, long: 0.24, cube: 1.3, all: 2.6 }; const OPENS = 1.1;
/** What is too far away falls through the ground, and comes up through it there: these cubes make way for it. */
const PIT = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const; const PIT_OPENS = 0.24;
/** The land wakes: the eyes are there first and still closed, then the mouth, then they open. */
const WAKES = { eyes: 0.02, mouth: 0.36, open: 0.86, light: 0.8 };

export class LandPainter {
  frame: Frame | null = null; readonly camera = new Camera(); quiet = false; sprites: Sprites | null = null; private readonly brush: CanvasRenderingContext2D | null; private readonly canvas: HTMLCanvasElement;
  private readonly layer = document.createElement('canvas'); private readonly map = document.createElement('canvas'); private layerKey = '';
  private readonly stands = new Map<number, Stand>(); private order: Stand[] = []; private readonly byAddress = new Map<Address, number>();
  private readonly gone = new Map<number, Gone>(); private readonly petals = new Map<number, Petal>(); private readonly lights = new Map<string, Lit>(); private runs: Run[] = [];
  private under = NaN; private stood: { key: number; from: number } | null = null; private lifted: { key: number; from: number; up: boolean } | null = null; private spot: { place: Place; from: number; on: boolean } | null = null;
  private readonly dim = new Track(0); private bright: ReadonlySet<string> | null = null; private readonly sad = new Track(0); private readonly look = new Track(0); /** The mouth goes along, a little later. */ private readonly turnsTo = new Track(0); private looks = 0; private winkAt = 3; private shakes = -9; private readonly turns = new Map<Address, number>();
  private away: Away | null = null; private readonly tokens = new Map<string, HTMLImageElement>(); private readonly next = chance(20_261_228); private stale = true; private wasBusy = false; /** Told when money reached somebody. */ arrived: (who: Address) => void = () => undefined; private readonly changes = new Map<number, Change>(); /** Told when somebody became something else: light falls on them. */ changed: (cube: Cube, how: Change['how']) => void = () => undefined; private readonly pits = new Map<number, { place: Place; from: number; until: number }>(); private wokeAt = -9;
  /** One's own wallets are cubes from the moment they are opened, also while there is nothing in them. */ own: ReadonlySet<Address> = new Set();
  /** What is seen through the cubes that are gone: a picture, laid on the page. */ private view: Seen | null = null;

  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.brush = canvas.getContext('2d'); }
  size(frame: Frame) { this.frame = frame; for (const one of [this.canvas, this.layer]) { one.width = Math.ceil(frame.width * frame.ratio); one.height = Math.ceil(frame.height * frame.ratio); } this.map.width = Math.ceil(this.canvas.width / 10); this.map.height = Math.ceil(this.canvas.height / 10); this.layerKey = ''; this.again(); }
  dress(sprites: Sprites) { this.sprites = sprites; this.layerKey = ''; this.again(); }
  again() { this.stale = true; }

  // Where something is.
  /** The upper left corner of a cube on the page, in the page's measure. */
  cornerOf(x: number, y: number): [number, number] { const { frame, camera } = this; if (!frame) return [0, 0]; const u = frame.cell * camera.z; return [frame.cx + (x - camera.x) * u, frame.cy + (-y - 1 - camera.v) * u]; }
  middleOf({ x, y }: Place): [number, number] { const [a, b] = this.cornerOf(x, y); const u = (this.frame?.cell ?? 0) * this.camera.z; return [a + u / 2, b + u / 2]; }
  at(px: number, py: number): Place { const { frame, camera } = this; if (!frame) return { x: 0, y: 0 }; const u = frame.cell * camera.z; return { x: Math.floor((px - frame.cx) / u + camera.x), y: -Math.floor((py - frame.cy) / u + camera.v) - 1 }; }
  seen(more = 0): Box { const { frame, camera } = this; if (!frame) return { left: 0, right: 0, low: 0, high: 0 }; const u = frame.cell * camera.z; return { left: Math.floor(camera.x - frame.cx / u) - more, right: Math.ceil(camera.x + (frame.width - frame.cx) / u) + more, low: -Math.ceil(camera.v + (frame.height - frame.cy) / u) - more, high: -Math.floor(camera.v - frame.cy / u) + more }; }
  private pageCell(x: number, y: number): [number, number] { const { frame } = this; if (!frame) return [0, 0]; const [px, py] = this.cornerOf(x, y); return [Math.round((px - frame.x0) / frame.cell), Math.round((py - frame.y0) / frame.cell)]; }
  cubeAt({ x, y }: Place): Cube | null { if (this.away?.on) return null; const one = this.stands.get(keyOf(x, y)); return one && one.b > 0 ? one.cube : null; }
  find(address: Address): Cube | null { const key = this.byAddress.get(address); const one = key === undefined ? undefined : this.stands.get(key); return one && one.b > 0 ? one.cube : null; }
  /** The same by whatever somebody is called. */
  seek(who: string): Cube | null { const had = this.find(who); if (had) return had; for (const { cube, b } of this.order) if (b > 0 && cube.name !== null && (cube.name === who || cube.name === `${who}.bud`)) return cube; return null; }
  free(place: Place) { return !this.cubeAt(place); }
  /** Something of the page stands on these cubes: they stay, but the flower keeps off them. */
  keepOff(name: string, cells: ReadonlySet<number> | null) { if (cells) this.kept.set(name, cells); else this.kept.delete(name); } private readonly kept = new Map<string, ReadonlySet<number>>();
  used(place: Place) { if (this.taken(place)) return true; const [c, r] = this.pageCell(place.x, place.y); const key = spotKey(c, r); for (const cells of this.kept.values()) if (cells.has(key)) return true; return false; }
  /** How much is in the way of something written over these cubes: whoever stands there, and whatever the page has there. */
  crowd(left: number, right: number, low: number, high: number, hides?: (place: Place) => boolean): number { const { frame } = this; if (!frame) return Infinity; let many = 0; for (let y = low; y <= high; y++) for (let x = left; x <= right; x++) { const [c, r] = this.pageCell(x, y); if (c < 0 || r < 0 || c >= frame.columns || r >= frame.rows || this.taken({ x, y })) return Infinity; const one = this.stands.get(keyOf(x, y)); if (one && one.b > 0) many += one.cube.empty ? 0.4 : 1; if (hides?.({ x, y })) many += 0.8; } return many; }
  /** The cubes of the page under these cubes of the land. */
  under_(left: number, right: number, low: number, high: number): Set<number> { const all = new Set<number>(); for (let y = low; y <= high; y++) for (let x = left; x <= right; x++) all.add(spotKey(...this.pageCell(x, y))); return all; }
  /** Whether the page has taken the cube that is there now. */
  taken({ x, y }: Place) { const [c, r] = this.pageCell(x, y); const one = this.gone.get(spotKey(c, r)); return one !== undefined && (one.b === 1 || one.again < Infinity); }

  // Who stands there.
  put(cubes: readonly Cube[], t: number, { all = false, from, at_once = false }: { /** Whoever is not among them goes. */ all?: boolean; /** Where it begins. */ from?: Place; at_once?: boolean } = {}) {
    const late = (place: Place) => (from ? Math.min(0.9, Math.hypot(place.x - from.x, place.y - from.y) * 0.016) : 0); const here = new Set<number>(); const now = at_once || this.quiet;
    for (const cube of cubes) {
      // The cubes of the face belong to no wallet: they have no address, and are not one and the same.
      const key = keyOf(cube.x, cube.y); here.add(key); const { address } = cube; const before = address ? this.byAddress.get(address) : undefined; if (before !== undefined && before !== key) this.leave_(before, t, 0, now); const had = this.stands.get(key);
      if (had && had.b > 0) { if (address && had.cube.address === address) this.become(had.cube, cube, key, t); had.cube = cube; if (address) this.byAddress.set(address, key); continue; } const wait = this.wakesIn(cube, t) ?? late(cube) + (from ? 0 : this.next() * 0.16);
      this.stands.set(key, { cube, from: now ? -9 : t + wait, long: 0.42, a: 0, b: 1, e: 'b', drop: true }); if (address) this.byAddress.set(address, key);
    }
    if (all) for (const [key, one] of this.stands) if (!here.has(key) && one.b > 0) this.leave_(key, t, late(one.cube), now); this.sort(); this.again();
  }
  /** It is still the same wallet, but no longer what it was. */
  private become(was: Cube, is: Cube, key: number, t: number) { if (this.quiet || this.own.has(is.address)) return; const how = was.empty && !is.empty ? 'fills' : was.role === 'person' && is.role !== 'person' && !is.empty ? 'opens' : null; if (!how) return; this.changes.set(key, { how, from: t }); this.changed(is, how); if (how !== 'fills') return; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) this.bloom(is.x + dx, is.y + dy, t + FILLS.cube + (dx && dy ? 0.15 : 0.06), 1, 0.5, true); }
  /** The first time the land is seen it wakes: from now on the face comes as it does in the morning. */
  wakes(t: number) { if (this.quiet) return; this.wokeAt = t; this.again(); }
  /** Somebody is there already: its eyes open at once. */
  hurries(t: number) { if (t - this.wokeAt < WAKES.open) { this.wokeAt = t - WAKES.open; this.again(); } }
  private wakesIn(cube: Place, t: number): number | null { if (t - this.wokeAt > 1.2) return null; const eye = inEye(cube) !== null; const at = eye ? WAKES.eyes + (cube.x < 0 ? cube.x + 6 : cube.x - 1) * 0.045 : MOUTH[`${cube.x} ${cube.y}`] === undefined ? WAKES.light + Math.min(0.7, Math.hypot(cube.x, cube.y) * 0.014) : WAKES.mouth + (cube.x + 2) * 0.045; return Math.max(0, this.wokeAt + at - t); }
  /** Its eyes close and open once. */
  winks(t: number, holds = BLINK) { if (this.quiet) return; this.winkAt = t; this.holds = holds; this.again(); } /** How long the eyes stay closed. */ private holds = BLINK;
  private leave_(key: number, t: number, wait: number, now = false) { const one = this.stands.get(key); if (!one) return; Object.assign(one, { from: now ? -9 : t + wait, long: 0.24, a: this.level(one, t), b: 0, e: 'dn' as Curve, drop: false }); if (this.byAddress.get(one.cube.address) === key) this.byAddress.delete(one.cube.address); }
  forget({ left, right, low, high }: Box) { for (const [key, { cube }] of this.stands) if (cube.x < left || cube.x > right || cube.y < low || cube.y > high) { this.stands.delete(key); this.byAddress.delete(cube.address); } this.sort(); }
  private sort() { this.order = [...this.stands.values()].sort((a, b) => a.cube.x - b.cube.x || b.cube.y - a.cube.y); }
  private readonly level = (one: Stand, t: number) => (t <= one.from ? one.a : one.a + (one.b - one.a) * curve(one.e, (t - one.from) / one.long));
  /** A wallet left its cube for the page; where it stood, its petals stay. */
  lift({ x, y }: Place, t: number) { const key = keyOf(x, y); if (this.lifted?.key !== key || !this.lifted.up) this.lifted = { key, from: t, up: true }; this.again(); }
  /** And back again, if it is still this one. */
  lay({ x, y }: Place, t: number) { if (this.lifted?.up && this.lifted.key === keyOf(x, y)) this.lifted = { ...this.lifted, from: t, up: false }; this.again(); }
  /** Only these are seen as they are; the others step back into the ground. */
  only(names: ReadonlySet<string> | null, t: number) { if (names) this.bright = names; this.dim.to(t, 0.26, names ? 1 : 0, 'o'); this.again(); }
  mood(mood: Mood, t: number) { const aim = mood === 'sad' ? 1 : 0; if (this.sad.end === aim) return; this.sad.to(t, 0.34, aim, 'b'); if (aim) this.shakes = t + 0.2; this.again(); }
  mark(place: Place | null, t: number) { if (place) this.spot = { place, from: t, on: true }; else if (this.spot?.on) this.spot = { ...this.spot, from: t, on: false }; this.again(); }
  /** The petals of whoever made a block turn once. */
  turn(who: Address, t: number) { if (!this.quiet && this.find(who)) { this.turns.set(who, t); this.again(); } }

  /** The ground itself hands over to the walls of the room, and takes over again; whoever stands on it is still seen. */
  bare(on: boolean, t: number) { if (this.quiet) this.floor.set(on ? 0 : 1); else this.floor.to(t, on ? 0.14 : 0.2, on ? 0 : 1, 'o'); this.again(); } private readonly floor = new Track(1);
  /** Everybody leaves the ground, or comes back. */
  leaves(how: Leaves | null, to: readonly (readonly [number, number])[], t: number) {
    const had = this.away; if (!how) { if (had?.on) this.away = { ...had, on: false, from: this.quiet ? -9 : t, before: this.quiet ? null : had }; this.again(); return; }
    if (had?.on) { this.away = t - had.from > ALL_GONE ? { how, to, on: true, from: -9, before: null } : { ...had, to }; this.again(); return; } this.away = { how, to, on: true, from: this.quiet ? -9 : t, before: had && t - had.from < ALL_GONE ? had : null }; this.again();
  }
  /** How far on its way a cube is: 0 on the ground, 1 gone. */
  private far(away: Away | null, t: number, px: number, py: number, n: number): number {
    if (!away) return 0; const { how, to, on, from, before } = away; const [kx, ky] = to[0] ?? [0, 0]; const angle = Math.min(1, Math.max(0, Math.atan2(ky - py, px - kx) / Math.PI)); const wait = how === 'sweep' ? (on ? 0.04 + 0.4 * angle : 0.36 * (1 - angle)) : (n % 7) * (on ? 0.036 : 0.03); const start = before ? this.far(before, from, px, py, n) : on ? 0 : 1; const long = on ? LEAVES[how].out : LEAVES[how].back; const k = Math.min(1, Math.max(0, (t - from - wait) / long)); return start + ((on ? 1 : 0) - start) * k;
  }

  // What the page takes.
  /** These cubes are gone from now on, each for something on the page. They go and come from `origin` on, wave by wave, or in the order that is told. */
  take(cells: ReadonlyMap<number, readonly [column: number, row: number, of: string]>, t: number, origin: readonly [number, number] | null, when?: (column: number, row: number) => number | null) {
    const now = this.quiet || !this.frame; /** Gone already, for a page that is left, and needed by the next one only later: until then the cube is back. */ const later = new Map<number, number>();
    for (const [key, [column, row, of]] of cells) {
      const had = this.gone.get(key); if (had && had.of === of && (had.b === 1 || had.again < Infinity)) continue; const wait = when?.(column, row) ?? (origin ? Math.min(0.5, Math.hypot(column - origin[0], row - origin[1]) * 0.024) : 0);
      const waits = wait > 0.6 && !now; if (had?.b === 1 && t >= had.from) { had.of = of; if (waits) later.set(key, t + wait); continue; } if (had && waits && this.missing(had, t) > 0) { Object.assign(had, { of, again: t + wait }); continue; }
      this.gone.set(key, { column, row, from: now ? -9 : t + wait, a: had ? this.missing(had, t) : 0, b: 1, lit: had?.lit ?? 0, out: t, of, again: Infinity });
    }
    // Those that are not needed any more come back at once, one after the other: the furthest first, and last where one pressed. A picture goes with them.
    const back = [...this.gone.values()].filter((one) => one.b === 1 || one.again < Infinity).map((one) => ({ one, key: spotKey(one.column, one.row), d: origin ? Math.hypot(one.column - origin[0], one.row - origin[1]) : 0 })).filter(({ one, key }) => !cells.has(key) || later.has(key) || one.lit > 0); const [least, most] = back.reduce(([a, b], { d }) => [Math.min(a, d), Math.max(b, d)], [Infinity, 0]);
    for (const { key, one, d } of back) { const at = t + ((most - d) / Math.max(10, most - least)) * 0.24; const again = later.get(key) ?? Infinity; if (cells.has(key) && again === Infinity) one.out = at; else if (one.b === 0) one.again = Infinity; else this.gone.set(key, { ...one, from: now ? -9 : at, a: this.missing(one, t), b: 0, again }); } this.again();
  }
  private readonly missing = ({ from, a, b }: Pick<Gone, 'from' | 'a' | 'b'>, t: number) => (t <= from ? a : a + (b - a) * curve('o', (t - from) / (b ? GOES : COMES)));
  light(name: string, light: Light | null, t: number, long = 0.7) {
    const had = this.lights.get(name); if (!light) { if (had) { had.gone = true; had.lines_.to(t, 0.4, 0, 'o'); had.glow_.to(t, 0.4, 0, 'o'); } this.again(); return; }
    const one: Lit = had ? Object.assign(had, light, { gone: false }) : { ...light, lines_: new Track(0), glow_: new Track(0), gone: false }; if (this.quiet) { one.lines_.set(light.lines); one.glow_.set(light.glow); } else { one.lines_.to(t, long, light.lines, 'o'); one.glow_.to(t, long, light.glow, 'o'); } this.lights.set(name, one); this.again();
  }
  /** A picture that is seen where the cubes are gone, or none: then the cubes come back over it. Where something else needs one of them, it goes there. */
  behind(view: Seen | null, t: number) { if (view) { this.view = view; this.covers = null; this.viewed = Math.max(...[...view.cells.values()].map((one) => one.from)) + 0.4; } else if (this.view) { if (this.quiet) this.view = null; else this.covers ??= t; } this.again(); } private covers: number | null = null; private viewed = 0; /** Something of it is still on its way. */ private lights_ = false; private drawnAt = 0;

  // The ground hears.
  touch(px: number, py: number, t: number) { const { x, y } = this.at(px, py); const key = keyOf(x, y); if (key === this.under) return; this.leave(t); this.under = key; if (!this.taken({ x, y })) this.petals.set(key, { x, y, from: t, hold: Infinity, part: 1, kept: true }); this.again(); }
  leave(t: number) { const one = this.petals.get(this.under); this.under = NaN; if (one?.kept) { one.kept = false; one.hold = Math.max(0.12, t - one.from); } }
  bloom(x: number, y: number, t: number, part = 1, hold = 0.3, over = false) { const key = keyOf(x, y); const had = this.petals.get(key); if (had?.kept || (had && !over)) return; this.petals.set(key, { x, y, from: t, hold, part, kept: false }); this.again(); }
  /** A press goes through the cubes like a drop through water. */
  wave({ x, y }: Place, t: number, far = 6.4) { for (let j = Math.ceil(-far); j <= far; j++) for (let i = Math.ceil(-far); i <= far; i++) { const d = Math.hypot(i, j); if (d > 0.5 && d < far) this.bloom(x + i, y + j, t + d * 0.05, 0.9 * (1 - d / (far * 1.1)), 0.02, true); } }
  /** The flower stands on this cube: it is open as long as it does. */
  stand(place: Place | null, t: number) { const key = place ? keyOf(place.x, place.y) : null; if (this.stood && this.stood.key !== key) { const one = this.petals.get(this.stood.key); if (one?.kept) { one.kept = false; one.hold = Math.max(0.12, t - one.from); } } this.stood = key === null ? null : { key, from: t }; if (place && key !== null) this.petals.set(key, { ...place, from: t, hold: Infinity, part: 1, kept: true }); this.again(); }

  // Money.
  token(name: string, image: HTMLImageElement) { this.tokens.set(name, image); }
  /** Cube by cube from one wallet to another. What is too far away to be seen falls behind the ground and comes up again there. */
  send(from: Place, to: Place, t: number, token: string, who: Address | null) {
    const way: Place[] = [{ ...from }]; let { x, y } = from; const corner = Math.abs(to.x - x) > 3 ? Math.round((x + to.x) / 2) : x; for (const [a, b] of [[corner, y], [corner, to.y], [to.x, to.y]] as const) while (x !== a || y !== b) { if (x !== a) x += Math.sign(a - x); else y += Math.sign(b - y); way.push({ x, y }); }
    // Neighbours have no cube between them: it is there at once.
    if (way.length < 3) { if (who && way.length === 2) this.arrived(who); return t; } const pace = Math.max(0.045, Math.min(0.09, 2.4 / way.length)); const add = (part: readonly Place[], at: number, dive: boolean, rise: boolean) => { this.runs.push({ way: part, from: at, pace, token, to: rise || !dive ? who : null, dive, rise, told: false }); return at + part.length * pace; };
    this.again(); if (way.length <= 64) return add(way, t, false, false); const cut = 14; const end = add(way.slice(0, cut), t, true, false); this.pit(way[cut - 1], end - pace * 4, end + FALLS * 0.7); this.pit(way[way.length - cut], end + 0.08, end + 0.36 + pace * 4); return add(way.slice(-cut), end + 0.36, false, true);
  }
  get sends() { return this.runs.length > 0; }

  // Every picture.
  /** Paints when something changed. Whether there will be more. */
  draw(t: number, pointer: { x: number; y: number } | null): boolean {
    const { frame, brush, sprites, camera } = this; if (!frame || !brush || !sprites) return false; const moves = camera.step(t); this.watch(t, pointer); const busy = this.busy(t) || moves; if (!busy && !this.stale && !this.wasBusy) return false; this.wasBusy = busy; this.stale = false;
    const { ratio } = frame; const { width, height } = this.canvas; const u = frame.cell * camera.z * ratio; const ox = frame.cx * ratio - camera.x * u; const oy = frame.cy * ratio - camera.v * u; brush.setTransform(1, 0, 0, 1, 0, 0); brush.globalAlpha = 1; brush.globalCompositeOperation = 'source-over'; brush.clearRect(0, 0, width, height);
    const floor = this.floor.now(t); if (floor > 0.004) { brush.globalAlpha = floor; this.lines(brush, 'cell', ox, oy, u); this.shine(brush, t, ox, oy, u, floor); brush.globalAlpha = 1; if (floor > 0.5) this.opened(brush, t, ox, oy, u); } this.deep(brush, t, ox, oy, u); this.holes(brush, t); this.people(brush, t, ox, oy, u); this.money(brush, t, ox, oy, u); this.place(brush, t, ox, oy, u); brush.globalCompositeOperation = 'destination-over'; if (floor > 0.004) this.glow(brush, t, ox, oy, u, floor); brush.globalCompositeOperation = 'source-over'; return busy;
  }
  private busy(t: number): boolean {
    if (this.covers !== null && t - this.covers > 0.85) { this.view = null; this.covers = null; } if (this.covers !== null || this.lights_ || this.dim.busy(t) || this.floor.busy(t) || (this.view && t < this.viewed) || this.sad.busy(t) || this.look.busy(t) || this.turnsTo.busy(t) || this.runs.length || this.petals.size > (this.petals.has(this.under) ? 1 : 0) + (this.stood ? 1 : 0) || t - this.shakes < 0.9 || (t > this.winkAt && t < this.winkAt + this.holds + 0.25)) { this.tidy(t); return true; }
    if (t - this.wokeAt < WAKES.open + 0.4) return true; if (this.changes.size || this.pits.size) { this.tidy(t); for (const [key, one] of this.changes) if (t - one.from > FILLS.all) this.changes.delete(key); if (this.changes.size || this.pits.size) return true; }
    if (this.away) { if (t - this.away.from < ALL_GONE + 0.1) return true; this.away.before = null; if (!this.away.on) this.away = null; } if (this.lifted && t - this.lifted.from < 0.5) return true; if (this.spot && t - this.spot.from < 0.5) return true; for (const one of this.stands.values()) if (t < one.from + one.long) return true; else if (one.b === 0) this.stands.delete(keyOf(one.cube.x, one.cube.y));
    for (const [key, one] of this.gone) if (t < one.from + COMES || one.again < Infinity) return true; else if (one.b === 0) this.gone.delete(key); for (const one of this.lights.values()) if (one.lines_.busy(t) || one.glow_.busy(t)) return true; for (const from of this.turns.values()) if (t - from < 1.2) return true;
    for (const one of this.petals.values()) if (one.kept && t - one.from < 0.5) return true; if (this.order.length !== this.stands.size) this.sort(); this.turns.clear(); return false;
  }
  private tidy(t: number) { for (const [key, one] of this.petals) if (!one.kept && t > one.from + one.hold + 0.9) this.petals.delete(key); this.runs = this.runs.filter((one) => { const runs = t < one.from + (one.way.length + TAIL + 2) * one.pace + FADE + 0.3; if (!runs && !one.told && one.to) { one.told = true; this.arrived(one.to); } return runs; }); for (const [key, one] of this.pits) { if (t > one.until && this.lights.get(`pit ${key}`)?.gone === false) this.light(`pit ${key}`, null, t); if (t > one.until + COMES) this.pits.delete(key); } for (const [name, one] of this.lights) if (one.gone && !one.lines_.busy(t) && !one.glow_.busy(t)) this.lights.delete(name); if (this.spot && !this.spot.on && t - this.spot.from > 0.5) this.spot = null; }
  /** The eyes look to where one points, and blink from time to time. */
  private watch(t: number, pointer: { x: number; y: number } | null) {
    if (this.quiet) return; if (t > this.winkAt + this.holds + 0.25) { this.winkAt = t + 3.4 + this.next() * 5; this.holds = BLINK; } const [x] = this.cornerOf(0, 0); const cell = (this.frame?.cell ?? 30) * this.camera.z; const aim = !pointer ? 0 : pointer.x > x + cell * 7.5 ? 1 : pointer.x < x - cell * 7.5 ? -1 : 0; if (aim !== this.looks) { this.looks = aim; this.look.to(t + 0.05, 0.14, aim, 'o'); this.turnsTo.to(t + 0.13, 0.16, aim, 'o'); }
  }
  get wink() { return this.winkAt; }

  private lines(brush: CanvasRenderingContext2D, name: 'cell' | 'lit', ox: number, oy: number, u: number) { const { sprites } = this; if (!sprites) return; const side = Math.max(4, Math.round(u)); const tile = sprites.get(name, side).image; const paper = brush.createPattern(tile, 'repeat'); if (!paper) return; const k = u / side; paper.setTransform(new DOMMatrix([k, 0, 0, k, ox % u, oy % u])); brush.fillStyle = paper; brush.fillRect(0, 0, brush.canvas.width, brush.canvas.height); }
  private spotOf({ on, x, y, rx, ry }: Light, ox: number, oy: number, u: number): [number, number, number, number] { const { frame } = this; if (!frame) return [0, 0, 1, 1]; const c = frame.cell * frame.ratio; return on === 'land' ? [ox + x * u, oy + y * u, rx * u, ry * u] : [frame.x0 * frame.ratio + x * c, frame.y0 * frame.ratio + y * c, rx * c, ry * c]; }
  /** The light itself: a breath of it over the ground, behind the lines and where the cubes are gone. */
  private glow(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number, floor = 1) {
    for (const one of this.lights.values()) { const part = one.glow_.now(t) * floor; if (part < 0.003) continue; const [x, y, rx, ry] = this.spotOf(one, ox, oy, u); brush.save(); brush.translate(x, y); brush.scale(rx, ry); const wash = brush.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [at, k] of [[0, 1], [0.35, 0.42], [0.7, 0.09], [1, 0]] as const) wash.addColorStop(at, `rgb(251 252 250 / ${part * k})`); brush.fillStyle = wash; brush.fillRect(-1, -1, 2, 2); brush.restore(); }
  }
  /** And what it does to the lines: they are clearer the nearer it is. */
  private shine(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number, floor = 1) {
    const all = [...this.lights.values()].map((one) => ({ part: one.lines_.now(t), at: this.spotOf(one, ox, oy, u) })).filter((one) => one.part > 0.004); if (!all.length) return; const key = JSON.stringify([ox, oy, u, all]);
    if (key !== this.layerKey) {
      this.layerKey = key; const pen = this.layer.getContext('2d'); const map = this.map.getContext('2d'); if (!pen || !map) return; const k = this.map.width / this.layer.width; map.globalCompositeOperation = 'source-over'; map.setTransform(1, 0, 0, 1, 0, 0); map.clearRect(0, 0, this.map.width, this.map.height); map.globalCompositeOperation = 'lighter';
      for (const { part, at: [x, y, rx, ry] } of all) { map.setTransform(rx * k, 0, 0, ry * k, x * k, y * k); const wash = map.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [at, a] of [[0, 1], [0.45, 0.55], [1, 0]] as const) wash.addColorStop(at, `rgb(0 0 0 / ${part * a})`); map.fillStyle = wash; map.fillRect(-1, -1, 2, 2); }
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalCompositeOperation = 'source-over'; pen.clearRect(0, 0, this.layer.width, this.layer.height); this.lines(pen, 'lit', ox, oy, u); pen.globalCompositeOperation = 'destination-in'; pen.imageSmoothingEnabled = true; pen.drawImage(this.map, 0, 0, this.layer.width, this.layer.height);
    }
    brush.globalAlpha = floor; brush.drawImage(this.layer, 0, 0); brush.globalAlpha = 1;
  }
  private sprite(brush: CanvasRenderingContext2D, name: 'cross' | 'spot' | 'trace' | 'opened' | 'full' | 'cube' | 'chosen' | 'flower' | 'cell', x: number, y: number, u: number, size = 1, part = 1, turn = 0) {
    if (part < 0.004 || size < 0.02 || !this.sprites) return; const side = Math.max(2, Math.round(u)); const { image, room } = this.sprites.get(name, side); const k = (u / side) * size; brush.globalAlpha = Math.min(1, part);
    if (k === 1 && !turn) brush.drawImage(image, Math.round(x) - room, Math.round(y) - room); else { const [mx, my] = [x + u / 2, y + u / 2]; if (turn) { brush.save(); brush.translate(mx, my); brush.rotate(turn); brush.drawImage(image, -(room + side / 2) * k, -(room + side / 2) * k, image.width * k, image.height * k); brush.restore(); } else brush.drawImage(image, mx - (room + side / 2) * k, my - (room + side / 2) * k, image.width * k, image.height * k); } brush.globalAlpha = 1;
  }
  /** Petals that opened under the pointer, round a press, and where the flower stands. */
  private opened(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number) {
    for (const one of this.petals.values()) { const age = t - one.from; if (age < 0) continue; const left = age - one.hold; const part = one.part * curve('o', age / 0.14) * (left > 0 ? 1 - curve('s', left / 0.7) : 1); const size = 0.25 + 0.75 * curve('b', age / 0.36) - (left > 0.1 ? 0.6 * curve('io', (left - 0.1) / 0.6) : 0); this.sprite(brush, 'opened', ox + one.x * u, oy + (-one.y - 1) * u, u, size, part); }
  }
  private holes(brush: CanvasRenderingContext2D, t: number) {
    const { frame, view, sprites } = this; if (!frame || !sprites) return; const { ratio } = frame; const c = frame.cell * ratio; const start = [frame.x0 * ratio, frame.y0 * ratio] as const; const step = Math.min(0.05, Math.max(0, t - this.drawnAt)) / 0.22; this.drawnAt = t; this.lights_ = false;
    for (const [key, one] of this.gone) {
      if (t >= one.again) Object.assign(one, { from: one.again, a: this.missing(one, one.again), b: 1, again: Infinity }); const part = this.missing(one, t); if (part <= 0) continue; const x = Math.round(start[0] + one.column * c); const y = Math.round(start[1] + one.row * c); brush.clearRect(x, y, c, c);
      // A cube that goes shows what is behind it, and one that comes back covers it; where the cube is gone already it comes or goes by itself.
      if (view || one.lit) { const own = view?.cells.get(key); const aim = one.lit > 0 && (one.b === 0 || (this.covers !== null && t < one.out)) ? one.lit : view && this.covers === null && one.b === 1 && own?.on && (t >= own.from || one.lit > 0) ? 1 : 0; one.lit = this.quiet || (aim === 1 && part < 1) ? aim : aim > one.lit ? Math.min(aim, one.lit + step) : Math.max(aim, one.lit - step); if (one.lit !== aim) this.lights_ = true; }
      if (view && one.lit > 0) { const k = c * (0.2 + 0.8 * part); const a = x + (c - k) / 2; const b = y + (c - k) / 2; const { image } = view; const sx = image.naturalWidth / (view.width * ratio); const sy = image.naturalHeight / (view.height * ratio); brush.globalAlpha = part * one.lit; brush.drawImage(image, (a - view.x * ratio) * sx, (b - view.y * ratio) * sy, k * sx, k * sy, a, b, k, k); brush.globalAlpha = 1; }
      if (part < 1) this.sprite(brush, 'cell', x, y, c, 1 - 0.9 * part, 1 - part);
    }
  }
  /** Where money falls through the ground: the cubes round that place make way for it. */
  private deep(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number) { for (const { place, from, until } of this.pits.values()) { const part = curve('o', (t - from) / PIT_OPENS) * (1 - curve('o', (t - until) / COMES)); if (part <= 0) continue; for (const [a, b] of PIT) { const x = Math.round(ox + (place.x + a) * u); const y = Math.round(oy + (-place.y - b - 1) * u); const side = Math.ceil(u); brush.clearRect(x, y, side, side); if (part < 1) this.sprite(brush, 'cell', x, y, u, 1 - 0.9 * part, 1 - part); } } }
  private pit(place: Place, from: number, until: number) { const key = keyOf(place.x, place.y); this.pits.set(key, { place, from, until }); this.light(`pit ${key}`, { on: 'land', x: place.x + 0.5, y: -place.y - 0.5, rx: 4.4, ry: 4.4, lines: 0.5, glow: 0.4 }, from, 0.3); }
  private people(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number) {
    const { canvas, gone, bright, away } = this; const { ratio = 1 } = this.frame ?? {}; const dim = this.dim.now(t); const sad = this.sad.now(t); const look = this.look.now(t); const turnsTo = this.turnsTo.now(t); const age = t - this.shakes; const shake = age > 0 && age < 0.9 ? Math.sin(age * 22) * Math.exp(-age * 4.6) * 0.42 : 0; const blink = t - this.winkAt; const shut = Math.max(this.wokeAt < 0 ? 0 : 1 - curve('io', (t - this.wokeAt - WAKES.open) / 0.34), this.quiet || blink < 0 || blink > this.holds + 0.22 ? 0 : blink < 0.09 ? curve('io', blink / 0.09) : blink < 0.09 + this.holds ? 1 : 1 - curve('o', (blink - 0.09 - this.holds) / 0.13));
    for (const one of this.order) {
      const { cube } = one; let x = ox + cube.x * u; let y = oy + (-cube.y - 1) * u; if (x < -2 * u || y < -2 * u || x > canvas.width + u || y > canvas.height + u) continue; const level = this.level(one, t); if (level <= 0.002 && one.b === 0) continue; let part = Math.min(1, level * 1.4);
      const key = keyOf(cube.x, cube.y); const bare = cube.empty && !this.own.has(cube.address); let shrink = 1; let turned_ = 0; part *= this.clearOf(x, y);
      if (away) {
        const px = (x + u / 2) / ratio; const py = (y + u / 2) / ratio; const q = this.far(away, t, px, py, Math.abs(key * 7) % 97); if (q >= 1) continue;
        if (q > 0) { if (bare) part *= Math.max(0, 1 - q * 2.4); else if (away.how === 'sweep') { const [kx, ky] = away.to[0]; const d = Math.hypot(px - kx, py - ky) || 1; const k = q * q; x += ((px - kx) / d) * k * u * 9; y += ((py - ky) / d) * k * u * 9; shrink = 1 - 0.94 * k; part *= Math.min(1, (1 - q) * 2); turned_ = (away.on ? -1 : 1) * k * Math.PI * 0.5; } else if (away.how === 'rise') y -= (py * ratio + u * 2) * curve('w', q); else { let [kx, ky] = away.to[0]; for (const one_ of away.to) if (Math.hypot(one_[0] - px, one_[1] - py) < Math.hypot(kx - px, ky - py)) [kx, ky] = one_; const k = curve('w', q); x += (kx - px) * ratio * k; y += (ky - py) * ratio * k; shrink = q < 0.68 ? 1 - 0.3 * (q / 0.68) : 0.7 - 0.62 * ((q - 0.68) / 0.32); part *= Math.min(1, (1 - q) * 8); } }
      } else if (gone.size) { const [c, r] = this.pageCell(cube.x, cube.y); const hole = gone.get(spotKey(c, r)); if (hole) part *= 1 - this.missing(hole, t); } if (dim > 0 && !bright?.has(cube.address)) part *= 1 - 0.86 * dim; const lifted = this.lifted?.key === key ? this.lifted : null;
      if (one.drop && one.b > 0 && t < one.from + one.long) y -= (1 - curve('o', (t - one.from) / one.long)) * u * 0.44; const size = (one.b > 0 ? 0.6 + 0.4 * level : 0.4 + 0.6 * level) * shrink;
      if (cube.x > -8 && cube.x < 8) { const eye = inEye(cube); if (eye !== null) { x += look * u; y -= (eye * u) * shut; } const mouth = MOUTH[`${cube.x} ${cube.y}`]; if (mouth !== undefined) { x += turnsTo * u; y -= mouth * sad * u; } if (sad > 0 && (eye !== null || mouth !== undefined)) { x += shake * u; y += sad * u * 0.12; } }
      if (lifted) { const gone_ = lifted.up ? 1 : 1 - curve('o', (t - lifted.from) / 0.2); this.sprite(brush, 'trace', x, y, u, 1, part * gone_); part *= 1 - gone_; }
      const change = lifted ? undefined : this.changes.get(key); if (change && this.changing(brush, change, x, y, u, size, part, t)) continue;
      if (bare) { this.sprite(brush, 'cross', x, y, u, size, part); continue; } const turned = this.turns.get(cube.address); this.sprite(brush, cube.role === 'person' ? 'cube' : 'flower', x, y, u, size, part, turned_ + (turned === undefined ? 0 : curve('io', (t - turned) / 1.1) * Math.PI * 0.5));
    }
  }
  /** What is seen of a cube while it becomes something else. When that is over it is drawn like any other. */
  private changing(brush: CanvasRenderingContext2D, { how, from }: Change, x: number, y: number, u: number, size: number, part: number, t: number): boolean {
    const age = t - from; if (how === 'opens') { if (age >= OPENS) return false; const s = size * (age < 0.25 ? 1 - 0.08 * curve('io', age / 0.25) : 0.92 + 0.08 * curve('b', (age - 0.25) / 0.45)); this.sprite(brush, 'cube', x, y, u, s, part); this.sprite(brush, 'flower', x, y, u, s * (0.74 + 0.26 * curve('b', (age - 0.2) / 0.5)), part * curve('o', (age - 0.2) / 0.36)); return true; }
    const made = age - FILLS.cube; if (made >= 0.45) return false; const strong = curve('o', (age - FILLS.cross) / 0.5); const stays = 1 - curve('o', (made - 0.24) / 0.1); this.sprite(brush, 'cross', x, y, u, size, part * (1 - strong)); this.sprite(brush, 'spot', x, y, u, size, part * strong * (1 - curve('o', made / 0.1)));
    QUARTERS.forEach(([a, b], i) => { const full = curve('o', (age - FILLS.first - i * FILLS.apart) / FILLS.long) * stays; if (full <= 0) return; brush.save(); brush.beginPath(); brush.rect(x + (a * u) / 2, y + (b * u) / 2, u / 2, u / 2); brush.clip(); this.sprite(brush, 'full', x, y, u, size, part * full); brush.restore(); });
    if (made > 0) this.sprite(brush, 'cube', x, y, u, size * (0.86 + 0.14 * curve('b', made / 0.45)), part * curve('o', made / 0.12)); return true;
  }
  /** Whoever stands under the name of the page steps back: it is read everywhere. */
  private clearOf(x: number, y: number): number { const { frame } = this; if (!frame) return 1; const c = frame.cell * frame.ratio; const half = frame.phone ? 3.4 : 4.6; const mx = (frame.x0 * frame.ratio + (frame.columns / 2) * c - x) / c - 0.5; const my = (y - frame.y0 * frame.ratio) / c - (frame.phone ? 2 : 0.6); const d = Math.max(Math.abs(mx) - half, Math.abs(my) - 0.9); return Math.min(1, Math.max(0, d + 0.4)); }
  private money(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number) {
    for (const run of this.runs) {
      const { way, pace } = run; const head = (t - run.from) / pace; const last = way.length - 1; const fade = FADE / pace; if (head < 0) continue; if (head >= last && !run.told) { run.told = true; if (run.to) this.arrived(run.to); }
      for (let i = Math.max(0, Math.floor(head - TAIL - fade)); i <= Math.min(last, Math.floor(head)); i++) {
        const place = way[i]; if (i === 0 || (i === last && !run.dive) || this.taken(place)) continue; const x = ox + place.x * u; const y = oy + (-place.y - 1) * u; const behind = head - i; const stays = TAIL - Math.max(0, head - last); if (behind > stays) this.sprite(brush, 'trace', x, y, u, 1, 1 - (behind - stays) / fade);
        if (behind > 0.6 && behind < stays + 1.2) { const come = curve('o', (behind - 0.6) / 2); const go = behind > stays ? 1 - (behind - stays) / 1.2 : 1; this.sprite(brush, 'cube', x, y, u, (0.72 + 0.28 * come) * (0.6 + 0.4 * go), Math.min(1, come * 1.6) * go); }
      }
      const falls = run.dive ? (t - run.from - last * pace) / FALLS : 0; if (run.dive ? falls >= 1 : head > last + 0.8) continue; const at = Math.min(last, head); const a = way[Math.floor(at)]; const b = way[Math.min(last, Math.floor(at) + 1)]; const k = at - Math.floor(at); const x = ox + (a.x + (b.x - a.x) * k) * u; const y = oy + (-(a.y + (b.y - a.y) * k) - 1) * u; const over = Math.max(0, head - last + 0.2); const size = run.dive ? 1 - 0.92 * curve('dn', falls) : run.rise ? Math.min(1, 0.3 + head * 0.35) * (1 - 0.6 * Math.min(1, over)) : 1 - 0.6 * Math.min(1, over); const image = this.tokens.get(run.token) ?? this.tokens.get('BUD');
      if (image && !this.taken({ x: Math.round(a.x), y: Math.round(a.y) })) { /** His sign is 60 wide on a paper of 64. */ const room = (64 / 60) * u * size; brush.globalAlpha = run.dive ? Math.min(1, size * 1.6) : over > 0 ? Math.max(0, 1 - over) : 1; if (falls > 0) { brush.save(); brush.translate(x + u / 2, y + u / 2 + u * 0.24 * falls); brush.rotate(falls * 0.9); brush.drawImage(image, -room / 2, -room / 2, room, room); brush.restore(); } else brush.drawImage(image, x + u / 2 - room / 2, y + u / 2 - room / 2, room, room); brush.globalAlpha = 1; }
    }
  }
  /** The empty cube somebody chose. */
  private place(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number) { const { spot } = this; if (!spot) return; const age = t - spot.from; const part = spot.on ? curve('o', age / 0.2) : 1 - curve('o', age / 0.24); this.sprite(brush, 'spot', ox + spot.place.x * u, oy + (-spot.place.y - 1) * u, u, spot.on ? 0.5 + 0.5 * curve('b', age / 0.34) : 1, part); }
}
