/**
 * What is painted of the land: his cube as often as it fits, the light that
 * falls on its lines, the wallets, and whatever moves between them. The page
 * says which cubes it needs and they go; nothing is laid over them.
 *
 * It lies on two papers. On the lower one is the ground, which is painted
 * again only when it moves, or when cubes of it go or come. On the upper one
 * is everybody who stands on it, and what opens under the pointer: that is
 * little, and it is all there is to paint while the land lies still.
 */
import { curve, Track, type Curve } from '../own/time.ts';
import { chance } from '../own/shapes.ts';
import { calledOf } from '../../../shared/asked.ts';
import { keyOf } from '../../../shared/land.ts';
import type { Address, Box, Cube, Place } from '../../../shared/types.ts';
import type { Name, Sprites } from '../art/sprites.ts';
import { Camera } from './camera.ts';
import { mayOpen, openAt } from './corners.ts';
import { spotKey, type Frame } from './frame.ts';
import { wayOf } from './walk.ts';

/** Where something is laid on the paper. */
export type Laid = [left: number, top: number, wide: number, high: number]; /** So much of the paper is painted. */ type Part = readonly [left: number, top: number, right: number, bottom: number];
/** A light: where, how far it reaches, how strongly it falls on the lines and how much of it is seen itself. */
export type Light = { /** On the land, or on the page. */ on: 'land' | 'page'; x: number; y: number; rx: number; ry: number; lines: number; glow: number };
/** The lines as one light lights them, as strong as it can be: for cubes of this size, with its own middle at `x`, `y` on the paper and the first line at `a`, `b`. `cut` are the sides on which the page ends before the light does. */
type Shone = { /** How far the light reached when it was painted. */ reach: number; paper: HTMLCanvasElement; u: number; wide: number; high: number; x: number; y: number; a: number; b: number; cut: readonly [left: boolean, top: boolean, right: boolean, bottom: boolean]; sharp: boolean };
type Lit = Light & { lines_: Track; glow_: Track; gone: boolean; shone: Shone | null };
type Falls = { one: Lit; lines: number; glow: number; x: number; y: number; rx: number; ry: number };
type Stand = { cube: Cube; from: number; long: number; a: number; b: number; e: Curve; drop: boolean };
type Gone = { column: number; row: number; from: number; a: number; b: 0 | 1; /** What on the page needs it, and when it goes again where that needs it only later. */ of: string; again: number };
type Petal = { x: number; y: number; from: number; hold: number; part: number; kept: boolean };
/** Something on its way to somebody, until it is there. */
type Run = { until: number; to: Address };
/** What a cube goes through where it stands: its first money fills its petals, or somebody becomes a validator and they open. */
type Change = { how: 'fills' | 'opens'; from: number };
export type Mood = 'calm' | 'sad';
/** Something of the drawings that is on the land and is no wallet of it: `x`, `y` is its corner, in cubes. */
export type Seen = Place & { name: Name; size?: number; part?: number; turn?: number; /** It is behind the ground, and seen through its lines. */ under?: boolean; /** It stands there, and makes room for what is written as everybody does. */ stands?: boolean };
/** Something else has the land for a while: it says who is not there meanwhile, which cubes of the ground are gone and what is seen besides. */
export type Guest = { hides: (cube: Cube) => boolean; /** Both as it is after its last step. */ holes: () => Iterable<Place & { part: number }>; seen: () => readonly Seen[]; /** What is played round it has a line, `far` of it drawn so far. */ edges?: () => readonly Edge[]; /** Nothing of it moves now: then nothing has to be painted. It knows that by its own time, which is not that of the page. */ rests?: () => boolean; /** What the ground hears of it: whoever paints it takes them out. */ stirs?: Stir[] };
/** A drop that falls onto the ground, `far` cubes around; without that only this one cube opens. `wait` is how many seconds from now. */
export type Stir = Place & { far?: number; part?: number; wait?: number };
/** A line round some cubes: the lowest left one of them, and how many. */
export type Edge = Place & { wide: number; high: number; far: number; part: number; /** How thick it is, where 1 is as it should be. */ thick: number; /** In the colour of the writing. */ ink?: boolean };
/**
 * How everybody leaves the ground when something else needs it: into the thing
 * that takes their place, or off with the turning key. They come back the same
 * way.
 */
export type Leaves = 'gather' | 'sweep';
/** A guest that is gone, as it was seen last: it closes in on itself, one cube after the other, and the ground with it. */
type Parting = { from: number; seen: readonly Seen[]; edges: readonly Edge[]; holes: readonly (Place & { part: number })[]; middle: Place };
const PARTS = { long: 0.3, all: 0.2 };
/** Whoever is not there as long as a guest is goes as fast as this. */ const HIDES = 0.24;
type Away = { how: Leaves; /** Where they go, on the page. */ to: readonly (readonly [number, number])[]; on: boolean; from: number; before: Away | null };
const LEAVES: Readonly<Record<Leaves, { out: number; back: number }>> = { gather: { out: 0.6, back: 0.54 }, sweep: { out: 0.36, back: 0.4 } };
/** When all of them are gone, and when they are all back. */
const ALL_GONE = 0.95;

/** The face: which of its cubes are an eye, and the four of the mouth, on the land. */
const inEye = ({ x, y }: Place) => (y >= -3 && y <= 3 && ((x >= -6 && x <= -4) || (x >= 3 && x <= 5)) ? 0 - y : null);
const MOUTH: Readonly<Record<string, number>> = { '-2 -2': -1, '-1 -3': 1, '0 -3': 1, '1 -2': -1 };
type Step = readonly [right: number, up: number]; const NOWHERE: Step = [0, 0]; const isFace = (one: Place) => one.x > -8 && one.x < 8 && (inEye(one) !== null || MOUTH[`${one.x} ${one.y}`] !== undefined);
/** So long after the last step the land counts as still. */ const SWELLS = 0.16; /** From so many points on a page is a large one. */ const LARGE = 2_600_000; /** Paper for a light is cut in these steps, so that it is not cut anew for every point more. */ const STEP = 128;
/** How long the eyes are closed when they blink. */
const BLINK = 0.05; /** What is further away than this goes out of sight and is seen again where it arrives. */ const SEEN = 64; const PART = 14;
/** A cube that goes shrinks into its middle; one that comes back grows out of it. */
const GOES = 0.26; const COMES = 0.3;
/** The petals fill one after the other: across, and across again. Then they are a cube. */
const QUARTERS = [[0, 0], [1, 1], [1, 0], [0, 1]] as const; const FILLS = { cross: 0.1, first: 0.12, apart: 0.26, long: 0.24, cube: 1.3, all: 2.6 }; const OPENS = 1.1;
/** The land wakes: the eyes are there first and still closed, then the mouth, then they open. */
const WAKES = { eyes: 0.02, mouth: 0.36, open: 0.86, light: 0.8 };
/** How light gets less from its middle on: it is the same for all of them, only larger or smaller. */
let falls_: HTMLCanvasElement | null = null;
function falls(): HTMLCanvasElement { if (falls_) return falls_; const made = document.createElement('canvas'); made.width = made.height = 128; const pen = made.getContext('2d'); if (pen) { const wash = pen.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, a] of [[0, 1], [0.45, 0.55], [1, 0]] as const) wash.addColorStop(at, `rgb(0 0 0 / ${a})`); pen.fillStyle = wash; pen.fillRect(0, 0, 128, 128); } falls_ = made; return made; }

export class LandPainter {
  frame: Frame | null = null; readonly camera = new Camera(); quiet = false; sprites: Sprites | null = null;
  /** The upper paper and the lower one. */
  private readonly canvas: HTMLCanvasElement; private readonly ground: HTMLCanvasElement; private readonly brush: CanvasRenderingContext2D | null; private readonly pen: CanvasRenderingContext2D | null;
  private groundKey = ''; /** Papers of lights that are gone, for the next ones. */ private readonly spare: HTMLCanvasElement[] = [];
  private readonly stands = new Map<number, Stand>(); private order: Stand[] = []; private readonly byAddress = new Map<Address, number>();
  private readonly gone = new Map<number, Gone>(); private readonly petals = new Map<number, Petal>(); private readonly lights = new Map<string, Lit>(); private runs: Run[] = [];
  private under = NaN; private stood: { key: number; from: number } | null = null; private lifted: { key: number; from: number; up: boolean } | null = null; private spot: { place: Place; from: number; on: boolean } | null = null;
  private readonly dim = new Track(0); private bright: ReadonlySet<string> | null = null; private readonly sad = new Track(0);
  /** Where the eyes look, across and up; the mouth goes along, a little later. */ private readonly look = { x: new Track(0), y: new Track(0) }; private readonly turnsTo = { x: new Track(0), y: new Track(0) }; private looks: readonly [number, number] = [0, 0]; private glances = 6; private pointed = -99; private winkAt = 3; private shakes = -9; private readonly turns = new Map<Address, number>();
  private away: Away | null = null; private readonly next = chance(20_261_228); private stale = true; private wasBusy = false; /** Told when money reached somebody. */ arrived: (who: Address) => void = () => undefined; private readonly changes = new Map<number, Change>(); /** Told when somebody became something else: light falls on them. */ changed: (cube: Cube, how: Change['how']) => void = () => undefined; private wokeAt = -9;
  /** One's own wallets are cubes from the moment they are opened, also while there is nothing in them. */ own: ReadonlySet<Address> = new Set();
  /** Whoever stands in front of everybody: the flower. It is painted with them, so that it is never larger or somewhere else than the land under it. */ front: { box: () => Laid | null; lay: (brush: CanvasRenderingContext2D, box: Laid) => void } | null = null; /** Where it was painted last. */ private stoodAt: Laid | null = null;

  constructor(canvas: HTMLCanvasElement, ground: HTMLCanvasElement) { this.canvas = canvas; this.ground = ground; this.brush = canvas.getContext('2d'); this.pen = ground.getContext('2d'); }
  /** The window has another size. The lights stay as they are painted as long as they fit: otherwise all of them would be painted again for every step of a window that is being pulled. */
  size(frame: Frame, t = -9) { const first = !this.frame; this.whole = frame; this.coarse = !first && t >= 0 && this.large(); this.lays(); for (const one of this.spare.splice(0)) one.width = one.height = 0; if (!first) this.swells(t); }
  /** Both papers, as fine as they are needed now. */
  private lays() { const { whole } = this; if (!whole) return; const frame = this.coarse ? { ...whole, ratio: whole.ratio / 2 } : whole; this.frame = frame; const [wide, high] = [Math.ceil(frame.width * frame.ratio), Math.ceil(frame.height * frame.ratio)]; for (const one of [this.canvas, this.ground]) { if (one.width !== wide) one.width = wide; if (one.height !== high) one.height = high; } this.groundKey = ''; this.again(); }
  /** On a large screen with fine points four times as many of them are painted as anybody sees while everything gets larger or smaller: until that is over there is one for four. */
  private large() { const { whole } = this; return whole !== null && whole.ratio > 1 && whole.width * whole.height * whole.ratio ** 2 > LARGE; } private whole: Frame | null = null; private coarse = false; /** How many pictures came too late while the hand made it larger or smaller, and when the last one was. */ private late = 0; private drew = -9;
  private eases(t: number) { const swells = t < this.swelling; if (swells) { const waited = t - this.drew; this.drew = t; if (waited < 0.5) this.late = Math.max(0, Math.min(6, this.late + (waited > 0.03 ? 1 : -0.25))); } else this.drew = -9; const coarse = swells && this.large() && (this.coarse || this.late >= 2); if (coarse !== this.coarse) { this.coarse = coarse; this.lays(); } }
  /** Cubes get larger or smaller under the hand, or with the window: until that is over they are only drawn larger from a few sizes, and not painted anew for every one. */
  swells(t: number) { this.swelling = t + SWELLS; this.again(); } private swelling = -9; private near = false;
  dress(sprites: Sprites) { if (this.sprites !== sprites) this.sprites?.drops(); this.sprites = sprites; this.relit(); }
  private relit() { for (const one of this.lights.values()) this.dims(one); this.groundKey = ''; this.again(); }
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
  seek(who: string): Cube | null { const had = this.find(who); if (had) return had; let near: Cube | null = null; for (const { cube, b } of this.order) if (b > 0 && cube.name !== null) { if (cube.name === who || cube.name === `${who}.bud`) return cube; if (calledOf(cube.name) === calledOf(who)) near ??= cube; } return near; }
  free(place: Place) { return !this.cubeAt(place); }
  /** Something of the page stands on these cubes: they stay, but the flower keeps off them. */
  keepOff(name: string, cells: ReadonlySet<number> | null) { if (cells) this.kept.set(name, cells); else this.kept.delete(name); if (name === 'marks') { this.groundKey = ''; this.again(); } } private readonly kept = new Map<string, ReadonlySet<number>>();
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
      const key = keyOf(cube.x, cube.y); here.add(key); const { address } = cube; const before = address ? this.byAddress.get(address) : undefined; /** Somebody else may stand there by now: they stay. */ if (before !== undefined && before !== key && this.stands.get(before)?.cube.address === address) this.leave_(before, t, 0, now); const had = this.stands.get(key);
      if (had && had.b > 0) { if (address && had.cube.address === address) this.become(had.cube, cube, key, t); else if (this.byAddress.get(had.cube.address) === key) this.byAddress.delete(had.cube.address); had.cube = cube; if (address) this.byAddress.set(address, key); continue; } const wait = this.wakesIn(cube, t) ?? late(cube) + (from ? 0 : this.next() * 0.16);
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
  /** Whoever stands outside is not needed any more. One's own stay: the network may not know them yet. */
  forget({ left, right, low, high }: Box) { for (const [key, { cube }] of this.stands) if (cube.x < left || cube.x > right || cube.y < low || cube.y > high) { if (this.own.has(cube.address)) continue; this.stands.delete(key); if (this.byAddress.get(cube.address) === key) this.byAddress.delete(cube.address); } this.sort(); }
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
  bare(on: boolean, t: number) { if (this.quiet) this.floor.set(on ? 0 : 1); else this.floor.to(t, on ? 0.3 : 0.36, on ? 0 : 1, 's'); this.again(); } private readonly floor = new Track(1);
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
      this.gone.set(key, { column, row, from: now ? -9 : t + wait, a: had ? this.missing(had, t) : 0, b: 1, of, again: Infinity });
    }
    // Those that are not needed any more come back at once, one after the other: the furthest first, and last where one pressed.
    const back = [...this.gone.values()].filter((one) => one.b === 1 || one.again < Infinity).map((one) => ({ one, key: spotKey(one.column, one.row), d: origin ? Math.hypot(one.column - origin[0], one.row - origin[1]) : 0 })).filter(({ key }) => !cells.has(key) || later.has(key)); const [least, most] = back.reduce(([a, b], { d }) => [Math.min(a, d), Math.max(b, d)], [Infinity, 0]);
    for (const { key, one, d } of back) { const at = t + ((most - d) / Math.max(10, most - least)) * 0.24; const again = later.get(key) ?? Infinity; if (one.b === 0) one.again = Infinity; else this.gone.set(key, { ...one, from: now ? -9 : at, a: this.missing(one, t), b: 0, again }); } this.again();
  }
  private readonly missing = ({ from, a, b }: Pick<Gone, 'from' | 'a' | 'b'>, t: number) => (t <= from ? a : a + (b - a) * curve('o', (t - from) / (b ? GOES : COMES)));
  light(name: string, light: Light | null, t: number, long = 0.7) {
    const had = this.lights.get(name); if (!light) { if (had) { had.gone = true; had.lines_.to(t, 0.4, 0, 'o'); had.glow_.to(t, 0.4, 0, 'o'); } this.again(); return; }
    const one: Lit = had ? Object.assign(had, light, { gone: false }) : { ...light, lines_: new Track(0), glow_: new Track(0), gone: false, shone: null }; if (this.quiet) { one.lines_.set(light.lines); one.glow_.set(light.glow); } else { one.lines_.to(t, long, light.lines, 'o'); one.glow_.to(t, long, light.glow, 'o'); } this.lights.set(name, one); this.again();
  }

  // The ground hears.
  touch(px: number, py: number, t: number) { const { x, y } = this.at(px, py); const key = keyOf(x, y); if (key === this.under) return; this.leave(t); this.under = key; if (key !== this.stood?.key && !this.taken({ x, y })) this.petals.set(key, { x, y, from: t, hold: Infinity, part: 1, kept: true }); this.again(); }
  leave(t: number) { const { under } = this; const one = this.petals.get(under); this.under = NaN; /** The one under the flower stays open. */ if (one?.kept && under !== this.stood?.key) { one.kept = false; one.hold = Math.max(0.12, t - one.from); } }
  bloom(x: number, y: number, t: number, part = 1, hold = 0.3, over = false) { const key = keyOf(x, y); const had = this.petals.get(key); if (had?.kept || (had && !over)) return; this.petals.set(key, { x, y, from: t, hold, part, kept: false }); this.again(); }
  /** A press goes through the cubes like a drop through water. */
  wave({ x, y }: Place, t: number, far = 6.4) { for (let j = Math.ceil(-far); j <= far; j++) for (let i = Math.ceil(-far); i <= far; i++) { const d = Math.hypot(i, j); if (d > 0.5 && d < far) this.bloom(x + i, y + j, t + d * 0.05, 0.9 * (1 - d / (far * 1.1)), 0.02, true); } }
  /** The flower stands on this cube: it is open as long as it does. */
  stand(place: Place | null, t: number) { const key = place ? keyOf(place.x, place.y) : null; if (this.stood && this.stood.key !== key) { const one = this.petals.get(this.stood.key); if (one?.kept && this.stood.key !== this.under) { one.kept = false; one.hold = Math.max(0.12, t - one.from); } } this.stood = key === null ? null : { key, from: t }; if (place && key !== null && !(key === this.under && this.petals.get(key)?.kept)) this.petals.set(key, { ...place, from: t, hold: Infinity, part: 1, kept: true }); this.again(); }

  // Money.
  /**
   * From one wallet to another the cubes open one after the other, and close
   * again behind it: as they do under the pointer when somebody goes over
   * them. What is too far away to be seen closes in on itself on the way out,
   * and opens again there. Returns when it arrives.
   */
  send(from: Place, to: Place, t: number, who: Address | null, quick = 1): number {
    const { long, at } = wayOf(from, to); // Neighbours have no cube between them: it is there at once.
    if (long < 3) { if (who && long === 2) this.arrived(who); return t; }
    const pace = Math.max(0.03, Math.min(0.075, 2.1 / Math.min(SEEN, long))) * quick; const opens = (first: number, many: number, from_: number, how: (i: number) => number) => { for (let i = 0; i < many; i++) { const { x, y } = at(first + i); this.bloom(x, y, from_ + i * pace, how(i), 0.12, true); } return from_ + many * pace; };
    const end = long <= SEEN ? opens(1, long - 2, t, () => 1) : opens(long - 1 - PART, PART, opens(1, PART, t, (i) => 1 - i / PART) + 0.3, (i) => (i + 1) / PART); if (who) this.runs.push({ until: end, to: who }); this.again(); return end;
  }
  /** The same between two places of the page, and what was passed stays a little open until nobody looks at the way any more. */
  trail(from: Place, to: Place, t: number): number { const { long, at } = wayOf(from, to); const end = this.send(from, to, t, null, 0.6); for (let i = 1; i < long - 1; i++) { const one = at(i); const key = keyOf(one.x, one.y); const had = this.trails.get(key); if (!had || had.gone !== null) this.trails.set(key, { ...one, from: t + ((i - 1) / Math.max(1, long - 2)) * (end - t), gone: null }); } this.again(); return end; }
  trailOff(t: number) { for (const [key, one] of this.trails) { one.gone ??= t; /** What has not opened yet does not any more. */ const petal = this.petals.get(key); if (petal && !petal.kept && petal.from > t) this.petals.delete(key); } this.again(); }
  private readonly trails = new Map<number, Place & { from: number; gone: number | null }>();
  get sends() { return this.runs.length > 0; }

  /** Whoever had to go for the guest is back when it is gone; and the face wakes as it does in the morning, `wakes` seconds later, where it is seen. */
  guest: Guest | null = null; private came = -9; private parting: Parting | null = null; private readonly dugAt = new Map<number, number>();
  receives(guest: Guest | null, t: number, wakes: number | null = null) {
    const had = this.guest; this.guest = guest; if (guest) { this.parting = null; this.came = this.quiet ? -9 : t; this.again(); return; } if (!had) return;
    if (!this.quiet) { const { camera } = this; this.parting = { from: t, seen: had.seen(), edges: had.edges?.() ?? [], holes: [...had.holes()], middle: { x: camera.x, y: -camera.v } }; if (wakes !== null) this.wokeAt = t + wakes; }
    for (const one of this.order) if (one.b > 0 && had.hides(one.cube)) Object.assign(one, { from: this.quiet ? -9 : t + (wakes === null || !isFace(one.cube) ? this.next() * 0.3 : this.wakesIn(one.cube, t) ?? 0), long: 0.42, a: 0, b: 1, e: 'b' as Curve, drop: true }); this.again();
  }
  /** How much of what is going is still there. */
  private parts({ x, y }: Place, t: number): number { const { parting } = this; if (!parting) return 0; return 1 - curve('io', (t - parting.from - Math.min(PARTS.all, Math.hypot(x - parting.middle.x, y - parting.middle.y) * 0.012)) / PARTS.long); }
  /** What a guest lets fall onto the ground. */
  private hears(all: Stir[] | undefined, t: number) { if (!all?.length) return; for (const { x, y, far, part = 1, wait = 0 } of all.splice(0)) { if (this.quiet) continue; if (far) this.wave({ x, y }, t + wait, far); else this.bloom(x, y, t + wait, part, 0.1, true); } }
  private guests(brush: CanvasRenderingContext2D, all: readonly Seen[], ox: number, oy: number, u: number, t: number) { for (const { x, y, name, size = 1, part = 1, turn = 0, stands } of all) { const [px, py] = [ox + x * u, oy + (-y - 1) * u]; this.sprite(brush, name, px, py, u, size, stands ? part * this.clearOf(px, py) * (1 - this.covered(px, py, t)) : part, turn); } }

  // Every picture.
  /** Paints when something changed; `fresh` says that whoever stands in front did. Whether there will be more. */
  draw(t: number, pointer: { x: number; y: number } | null, fresh = false): boolean {
    this.eases(t);
    const { frame, brush, pen, sprites, camera } = this; if (!frame || !brush || !pen || !sprites) return false; const { guest } = this; const moves = camera.step(t) || t < this.swelling; this.near = moves; this.watch(t, pointer); this.hears(guest?.stirs, t); const plays = guest !== null && !guest.rests?.(); const busy = this.busy(t) || moves || plays; const seen = guest && (busy || fresh || this.stale || this.wasBusy) ? guest.seen() : []; if (!busy && !fresh && !this.stale && !this.wasBusy) return false; /** Nobody else has changed: then only so much is painted as the flower needs. */ const only = !busy && !this.stale && !this.wasBusy; this.wasBusy = busy; this.stale = false; const box = this.front?.box() ?? null;
    const { ratio } = frame; const { width, height } = this.canvas; const u = frame.cell * camera.z * ratio; const ox = frame.cx * ratio - camera.x * u; const oy = frame.cy * ratio - camera.v * u; this.under_ground(pen, t, ox, oy, u, moves, seen.filter(({ under }) => under));
    brush.setTransform(1, 0, 0, 1, 0, 0); brush.globalAlpha = 1; let part: Part = [0, 0, width, height]; if (only) { const all = [this.stoodAt, box].filter((one) => one !== null); part = all.length ? [Math.floor(Math.min(...all.map(([x]) => x))) - 1, Math.floor(Math.min(...all.map(([, y]) => y))) - 1, Math.ceil(Math.max(...all.map(([x, , w]) => x + w))) + 1, Math.ceil(Math.max(...all.map(([, y, , h]) => y + h))) + 1] : [0, 0, 0, 0]; brush.save(); brush.beginPath(); brush.rect(part[0], part[1], part[2] - part[0], part[3] - part[1]); brush.clip(); } brush.clearRect(0, 0, width, height); if (this.floor.now(t) > 0.5) this.opened(brush, t, ox, oy, u); this.people(brush, t, ox, oy, u, part); if (this.parting) this.gone_(brush, this.parting, ox, oy, u, t); this.guests(brush, seen.filter(({ under }) => !under), ox, oy, u, t); if (guest?.edges) this.edges(brush, guest.edges(), ox, oy, u); this.place(brush, t, ox, oy, u); if (box) this.front?.lay(brush, box); this.stoodAt = box; if (only) brush.restore(); return busy;
  }
  private gone_(brush: CanvasRenderingContext2D, { seen, edges, from }: Parting, ox: number, oy: number, u: number, t: number) { this.guests(brush, seen.flatMap((one): Seen[] => { const k = this.parts(one, t); return k <= 0 || one.under ? [] : [{ ...one, size: (one.size ?? 1) * (0.3 + 0.7 * k), part: (one.part ?? 1) * k }]; }), ox, oy, u, t); const k = 1 - curve('o', (t - from) / PARTS.long); if (k > 0) this.edges(brush, edges.map((one) => ({ ...one, part: one.part * k })), ox, oy, u); }
  /** The ground is painted only when it is another one than before. */
  private under_ground(pen: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number, moves: boolean, under: readonly Seen[]) {
    const floor = this.floor.now(t); const lights = [...this.lights.values()].map((one): Falls => { const [x, y, rx, ry] = this.spotOf(one, ox, oy, u); return { one, lines: one.lines_.now(t), glow: one.glow_.now(t), x, y, rx, ry }; }).filter(({ lines, glow }) => lines > 0.004 || glow > 0.003); let turns = false; for (const one of this.gone.values()) if (t < one.from + COMES + 0.05 || one.again < Infinity) { turns = true; break; }
    const dug = [...(this.guest?.holes() ?? []), ...(this.parting?.holes.map((one) => ({ ...one, part: one.part * this.parts(one, t) })).filter(({ part }) => part > 0) ?? [])]; this.dugAt.clear(); for (const { x, y, part } of dug) this.dugAt.set(keyOf(x, y), part); const key = `${ox} ${oy} ${u} ${floor} ${moves} ${this.gone.size} ${lights.map(({ lines, glow, x, y, rx, ry }) => `${lines} ${glow} ${x} ${y} ${rx} ${ry}`).join()}`; if (key === this.groundKey && !turns && !this.turned && !dug.length && !this.dug && !under.length) return; this.dug = dug.length + under.length > 0; this.turned = turns; this.groundKey = key; const { width, height } = this.ground; pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalAlpha = 1; pen.globalCompositeOperation = 'source-over'; pen.clearRect(0, 0, width, height); if (floor <= 0.004) return;
    pen.globalAlpha = floor; for (const { glow, x, y, rx, ry } of lights) { if (glow < 0.003) continue; pen.save(); pen.translate(x, y); pen.scale(rx, ry); const wash = pen.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [at, k] of [[0, 1], [0.2, 0.64], [0.4, 0.36], [0.6, 0.16], [0.8, 0.04], [1, 0]] as const) wash.addColorStop(at, `rgb(251 252 250 / ${glow * k})`); pen.fillStyle = wash; pen.fillRect(-1, -1, 2, 2); pen.restore(); }
    this.lines(pen, 'cell', ox, oy, u, 0, 0, width, height, moves); this.shine(pen, lights, ox, oy, u, moves, floor); this.corners(pen, ox, oy, u, floor, moves); pen.globalAlpha = 1; this.holes(pen, t); this.gaps(pen, dug, ox, oy, u); if (under.length) { pen.globalCompositeOperation = 'destination-over'; this.guests(pen, under, ox, oy, u, t); pen.globalCompositeOperation = 'source-over'; }
  }
  private turned = false; /** Whether something was gone or under the ground in the last picture. */ private dug = false;
  private busy(t: number): boolean {
    if (this.parting) { if (t - this.parting.from < PARTS.all + PARTS.long + 0.05) return true; this.parting = null; } if (this.guest && t - this.came < HIDES + 0.05) return true;
    if (this.dim.busy(t) || this.floor.busy(t) || this.sad.busy(t) || this.look.x.busy(t) || this.look.y.busy(t) || this.turnsTo.x.busy(t) || this.turnsTo.y.busy(t) || this.runs.length || this.petals.size > (this.petals.has(this.under) ? 1 : 0) + (this.stood && this.stood.key !== this.under ? 1 : 0) || t - this.shakes < 0.9 || (t > this.winkAt && t < this.winkAt + this.holds + 0.25)) { this.tidy(t); return true; }
    for (const [key, one] of this.trails) { if (one.gone !== null && t - one.gone > 0.32) this.trails.delete(key); else if (t < one.from + 0.32 || one.gone !== null) return true; } if (t - this.wokeAt < WAKES.open + 0.4) return true; if (this.changes.size) { for (const [key, one] of this.changes) if (t - one.from > FILLS.all) this.changes.delete(key); if (this.changes.size) return true; }
    if (this.away) { if (t - this.away.from < ALL_GONE + 0.1) return true; this.away.before = null; if (!this.away.on) this.away = null; } if (this.lifted && t - this.lifted.from < 0.5) return true; if (this.spot && t - this.spot.from < 0.5) return true; for (const one of this.stands.values()) if (t < one.from + one.long) return true; else if (one.b === 0) this.stands.delete(keyOf(one.cube.x, one.cube.y));
    for (const [key, one] of this.gone) if (t < one.from + COMES || one.again < Infinity) return true; else if (one.b === 0) this.gone.delete(key); for (const [name, one] of this.lights) if (one.lines_.busy(t) || one.glow_.busy(t)) return true; else if (one.gone) this.forgets(name, one); for (const from of this.turns.values()) if (t - from < 1.2) return true;
    for (const one of this.petals.values()) if (one.kept && t - one.from < 0.5) return true; if (this.order.length !== this.stands.size) this.sort(); this.turns.clear(); return false;
  }
  private tidy(t: number) { for (const [key, one] of this.petals) if (!one.kept && t > one.from + one.hold + 0.9) this.petals.delete(key); this.runs = this.runs.filter(({ until, to }) => { if (t < until) return true; this.arrived(to); return false; }); for (const [name, one] of this.lights) if (one.gone && !one.lines_.busy(t) && !one.glow_.busy(t)) this.forgets(name, one); if (this.spot && !this.spot.on && t - this.spot.from > 0.5) this.spot = null; }
  /** The eyes look to where one points: to either side, up and down, and into the corners. When nobody points they look round by themselves now and then, and they blink. */
  private watch(t: number, pointer: { x: number; y: number } | null) {
    if (this.quiet) return; if (t > this.winkAt + this.holds + 0.25) { this.winkAt = t + 3.4 + this.next() * 5; this.holds = BLINK; } const [x, y] = this.cornerOf(0, 0); const cell = (this.frame?.cell ?? 30) * this.camera.z; if (pointer) this.pointed = t;
    /** Whoever is on the edge of it does not make them go to and fro. */ const aim = (v: number, had: number, far: number) => (v > (had > 0 ? far - 1.4 : far) ? 1 : v < -(had < 0 ? far - 1.4 : far) ? -1 : 0); let next = this.looks;
    if (pointer) next = [aim((pointer.x - x) / cell, this.looks[0], 7.5), aim((y - pointer.y) / cell, this.looks[1], 5.6)]; else if (t - this.pointed > 1.2 && t > this.glances) { const away = next[0] !== 0 || next[1] !== 0; next = away ? [0, 0] : ([[1, 0], [-1, 0], [1, 1], [-1, 1], [0, 1], [-1, 0]] as const)[Math.floor(this.next() * 6)]; this.glances = t + (away ? 5 + this.next() * 7 : 1.1 + this.next() * 1.3); } else if (t - this.pointed <= 1.2 && !pointer) this.glances = Math.max(this.glances, t + 2.4);
    if (next[0] === this.looks[0] && next[1] === this.looks[1]) return; const far = Math.abs(next[0] - this.looks[0]) + Math.abs(next[1] - this.looks[1]); /** From one side to the other they close on the way, as eyes do. */ if (far > 1 && t < this.winkAt) { this.winkAt = t; this.holds = 0.02; } this.looks = next; const long = 0.2 + far * 0.05; for (const [track, to] of [[this.look.x, next[0]], [this.look.y, next[1]]] as const) if (track.end !== to) track.to(t + 0.04, long, to, 'io'); for (const [track, to] of [[this.turnsTo.x, next[0]], [this.turnsTo.y, next[1]]] as const) if (track.end !== to) track.to(t + 0.13, long + 0.06, to, 'd');
  }
  /** When something happens by itself the next time. As long as one points at something the eyes stay there. */
  wakesAt(pointed: boolean) { return pointed ? this.winkAt : Math.min(this.winkAt, this.glances); }

  private lines(brush: CanvasRenderingContext2D, name: 'cell' | 'lit', ox: number, oy: number, u: number, left: number, top: number, wide: number, high: number, near = false) { const { sprites } = this; const sprite = sprites?.get(name, Math.max(4, u), near); if (!sprite) return; const { image, side } = sprite; const paper = brush.createPattern(image, 'repeat'); if (!paper) return; const k = u / side; paper.setTransform(new DOMMatrix([k, 0, 0, k, (ox % u) - left, (oy % u) - top])); brush.fillStyle = paper; brush.fillRect(0, 0, wide, high); }
  private spotOf({ on, x, y, rx, ry }: Light, ox: number, oy: number, u: number): [number, number, number, number] { const { frame } = this; if (!frame) return [0, 0, 1, 1]; const c = frame.cell * frame.ratio; return on === 'land' ? [ox + x * u, oy + y * u, rx * u, ry * u] : [frame.x0 * frame.ratio + x * c, frame.y0 * frame.ratio + y * c, rx * c, ry * c]; }
  /**
   * What light does to the lines: they are clearer the nearer it is. That is
   * painted once for each light, as strong as it can be, and laid on the
   * ground as strong as it is: so it costs nothing more while a light comes or
   * goes. While the land moves it goes along with its lines, at most half a
   * cube beside its place, and is painted anew when all of it lies still.
   */
  private shine(brush: CanvasRenderingContext2D, lights: readonly Falls[], ox: number, oy: number, u: number, near: boolean, floor: number) {
    const { width, height } = this.ground; const whole = (v: number) => Math.abs(v - Math.round(v)) < 0.02; const rests = !near && whole(ox) && whole(oy) && whole(u); const wrap = (v: number) => v - Math.floor(v / u) * u;
    for (const { one, lines, x, y, rx, ry } of lights) {
      const [l, t, r, b] = [x - rx, y - ry, x + rx, y + ry]; if (lines <= 0.004 || r <= 0 || b <= 0 || l >= width || t >= height) continue; let k = 1; let left = 0; let top = 0; const { shone } = one;
      /** Where it is laid so that its lines fall on those of the land. */ if (shone) { k = u / shone.u; const lays = (v: number, first: number, o: number) => v - (wrap(v + first * k - o + u / 2) - u / 2); left = lays(x - shone.x * k, shone.a, ox); top = lays(y - shone.y * k, shone.b, oy); }
      const fits = shone && Math.abs(k - 1) < (rests ? 1e-6 : 0.04) && /** It may reach further on another page. */ Math.abs((rx * 2) / (shone.reach * k) - 1) < (rests ? 0.001 : 0.06) && (!rests || (shone.sharp && Math.abs(left - x + shone.x) < 0.5 && Math.abs(top - y + shone.y) < 0.5)) && !(shone.cut[0] && left > Math.max(0, l) + 0.5) && !(shone.cut[1] && top > Math.max(0, t) + 0.5) && !(shone.cut[2] && left + shone.wide * k < Math.min(width, r) - 0.5) && !(shone.cut[3] && top + shone.high * k < Math.min(height, b) - 0.5);
      if (!fits) { this.lit(one, [l, t, r, b], ox, oy, u, near, rests); k = 1; left = x - (one.shone?.x ?? 0); top = y - (one.shone?.y ?? 0); }
      if (one.shone) { const { paper, wide, high } = one.shone; brush.globalAlpha = floor * Math.min(1, lines); brush.drawImage(paper, 0, 0, wide, high, left, top, wide * k, high * k); }
    } brush.globalAlpha = floor;
  }
  /** One light, painted. Of what is larger than the page there is only what can be seen, and a little round it while the land moves. */
  private lit(one: Lit, [l, t, r, b]: readonly [number, number, number, number], ox: number, oy: number, u: number, near: boolean, rests: boolean) {
    const { width, height } = this.ground; const more = one.on === 'land' && (r - l) * (b - t) <= width * height ? Infinity : rests ? 0 : 0.1 * Math.max(width, height); const cut = [l < -more, t < -more, r > width + more, b > height + more] as const; const left = Math.floor(Math.max(-more, l)); const top = Math.floor(Math.max(-more, t)); const wide = Math.ceil(Math.min(width + more, r)) - left; const high = Math.ceil(Math.min(height + more, b)) - top;
    const paper = one.shone?.paper ?? this.spare.pop() ?? document.createElement('canvas'); if (paper.width < wide || paper.height < high || paper.width * paper.height > 2 * (wide + STEP) * (high + STEP)) { paper.width = Math.ceil(wide / STEP) * STEP; paper.height = Math.ceil(high / STEP) * STEP; } const pen = paper.getContext('2d'); if (!pen) return;
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalCompositeOperation = 'copy'; this.lines(pen, 'lit', ox - left, oy - top, u, 0, 0, wide, high, near); pen.globalCompositeOperation = 'destination-in'; pen.drawImage(falls(), l - left, t - top, r - l, b - t);
    const first = (v: number) => v - Math.floor(v / u) * u; one.shone = { paper, u, reach: r - l, wide, high, x: (l + r) / 2 - left, y: (t + b) / 2 - top, a: first(ox - left), b: first(oy - top), cut, sharp: rests };
  }
  /** Its paper is there for the next one. */
  private dims(one: Lit) { if (one.shone && this.spare.length < 2) this.spare.push(one.shone.paper); one.shone = null; }
  private forgets(name: string, one: Lit) { this.dims(one); this.lights.delete(name); }
  /** The petals that stand open in the corners. From far away the land is only looked over, and they are gone. */
  private corners(brush: CanvasRenderingContext2D, ox: number, oy: number, u: number, floor: number, near: boolean) {
    const { frame, sprites, camera } = this; if (!frame || !sprites) return; const all = floor * Math.min(1, Math.max(0, (camera.z - 0.62) / 0.3)); if (all <= 0) return; const { ratio, columns, rows } = frame; const c = frame.cell * ratio; const [x0, y0] = [frame.x0 * ratio, frame.y0 * ratio]; const { width, height } = this.ground; const [a, b] = [Math.floor(-ox / u), Math.floor((width - ox) / u)]; const [low, high] = [Math.floor(-oy / u), Math.floor((height - oy) / u)]; const sprite = sprites.get('opened', u, near || Math.abs(u - Math.round(u)) > 0.01); if (!sprite) return; const { image, room, side } = sprite; const k = u / side;
    for (let j = low; j <= high; j++) for (let i = a; i <= b; i++) {
      const [x, y] = [ox + i * u, oy + j * u]; const [col, row] = [(x - x0) / c, (y - y0) / c]; if (!mayOpen(col, row, columns, rows)) continue; const key = spotKey(Math.round(col), Math.round(row)); if (this.kept.get('marks')?.has(key)) continue; const part = openAt(i, -j - 1, Math.max(0, Math.min(columns - 1, col)), Math.max(0, Math.min(rows - 1, row)), columns, rows) * all; if (part < 0.01) continue; brush.globalAlpha = part; if (k === 1) brush.drawImage(image, Math.round(x) - room, Math.round(y) - room); else brush.drawImage(image, x - room * k, y - room * k, image.width * k, image.height * k);
    }
  }
  private sprite(brush: CanvasRenderingContext2D, name: Name, x: number, y: number, u: number, size = 1, part = 1, turn = 0) {
    if (part < 0.004 || size < 0.02) return; const sprite = this.sprites?.get(name, u, this.near || Math.abs(u - Math.round(u)) > 0.01); if (!sprite) return; const { image, room, side } = sprite; const k = (u / side) * size; brush.globalAlpha = Math.min(1, part);
    if (k === 1 && !turn) brush.drawImage(image, Math.round(x) - room, Math.round(y) - room); else { /** Whoever is as large as the others lies on the same points as they do, turned or not. */ const [mx, my] = k === 1 ? [Math.round(x) + side / 2, Math.round(y) + side / 2] : [x + u / 2, y + u / 2]; if (turn) { brush.save(); brush.translate(mx, my); brush.rotate(turn); brush.drawImage(image, -(room + side / 2) * k, -(room + side / 2) * k, image.width * k, image.height * k); brush.restore(); } else brush.drawImage(image, mx - (room + side / 2) * k, my - (room + side / 2) * k, image.width * k, image.height * k); } brush.globalAlpha = 1;
  }
  /** Petals that opened under the pointer, round a press, and where the flower stands. */
  private opened(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number) {
    for (const one of this.trails.values()) { const part = 0.62 * curve('o', (t - one.from) / 0.3) * (one.gone === null ? 1 : 1 - curve('s', (t - one.gone) / 0.3)); if (part > 0 && !this.taken(one)) this.sprite(brush, 'opened', ox + one.x * u, oy + (-one.y - 1) * u, u, 1, part); }
    for (const one of this.petals.values()) { const age = t - one.from; if (age < 0) continue; const left = age - one.hold; const part = one.part * curve('o', age / 0.14) * (left > 0 ? 1 - curve('s', left / 0.7) : 1); const size = 0.25 + 0.75 * curve('b', age / 0.36) - (left > 0.1 ? 0.6 * curve('io', (left - 0.1) / 0.6) : 0); /** Where a cube of the page is gone there is nothing that could open. */ const hole = this.gone.size ? this.gone.get(spotKey(...this.pageCell(one.x, one.y))) : undefined; const dug = this.dugAt.get(keyOf(one.x, one.y)) ?? 0; this.sprite(brush, 'opened', ox + one.x * u, oy + (-one.y - 1) * u, u, size, part * (1 - dug) * (hole ? 1 - this.missing(hole, t) : 1)); }
  }
  private holes(brush: CanvasRenderingContext2D, t: number) {
    const { frame } = this; if (!frame) return; const { ratio } = frame; const c = frame.cell * ratio; const [x0, y0] = [frame.x0 * ratio, frame.y0 * ratio];
    for (const one of this.gone.values()) { if (t >= one.again) Object.assign(one, { from: one.again, a: this.missing(one, one.again), b: 1, again: Infinity }); const part = this.missing(one, t); if (part <= 0) continue; const x = Math.round(x0 + one.column * c); const y = Math.round(y0 + one.row * c); brush.clearRect(x, y, c, c); if (part < 1) this.sprite(brush, 'cell', x, y, c, 1 - 0.9 * part, 1 - part); }
  }
  /** Cubes of the land that are gone for the guest: they go as those of the page do. */
  private gaps(brush: CanvasRenderingContext2D, all: Iterable<Place & { part: number }>, ox: number, oy: number, u: number) { const { width, height } = this.ground; for (const { x, y, part } of all) { const [a, b] = [Math.round(ox + x * u), Math.round(oy + (-y - 1) * u)]; if (a < -u || b < -u || a > width || b > height) continue; brush.clearRect(a, b, Math.round(u), Math.round(u)); if (part < 1) this.sprite(brush, 'cell', a, b, u, 1 - 0.9 * part, 1 - part); } }
  private people(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number, [left, top, right, bottom]: Part) {
    const { gone, bright, away, guest } = this; const { ratio = 1 } = this.frame ?? {}; const dim = this.dim.now(t); const sad = this.sad.now(t); const [lookX, lookY, mouthX, mouthY] = [this.look.x.now(t), this.look.y.now(t), this.turnsTo.x.now(t), this.turnsTo.y.now(t)]; const age = t - this.shakes; const shake = age > 0 && age < 0.9 ? Math.sin(age * 22) * Math.exp(-age * 4.6) * 0.42 : 0; const blink = t - this.winkAt; const shut = Math.max(this.wokeAt < 0 ? 0 : 1 - curve('io', (t - this.wokeAt - WAKES.open) / 0.34), this.quiet || blink < 0 || blink > this.holds + 0.22 ? 0 : blink < 0.09 ? curve('io', blink / 0.09) : blink < 0.09 + this.holds ? 1 : 1 - curve('o', (blink - 0.09 - this.holds) / 0.13));
    for (const one of this.order) {
      const { cube } = one; let hides = 1; if (guest?.hides(cube)) { if (away || isFace(cube)) continue; hides = 1 - curve('o', (t - this.came) / HIDES); if (hides <= 0) continue; } let x = ox + cube.x * u; let y = oy + (-cube.y - 1) * u; if (x < left - 2 * u || y < top - 2 * u || x > right + u || y > bottom + u) continue; const level = this.level(one, t); if (level <= 0.002 && one.b === 0) continue; let part = Math.min(1, level * 1.4) * hides;
      /** Whoever may be eaten holds still. */ const [lx, ly] = !guest && cube.x > -8 && cube.x < 8 ? this.looking(cube, shut, sad, lookX, lookY, mouthX, mouthY) : NOWHERE; const key = keyOf(cube.x, cube.y); const bare = cube.empty && !this.own.has(cube.address); let shrink = 1; let turned_ = 0; part *= this.clearOf(x, y);
      if (away) {
        const px = (x + u / 2) / ratio; const py = (y + u / 2) / ratio; const q = this.far(away, t, px, py, Math.abs(key * 7) % 97); if (q >= 1) continue;
        if (q > 0) { if (bare) part *= Math.max(0, 1 - q * 2.4); else if (away.how === 'sweep') { const [kx, ky] = away.to[0]; const d = Math.hypot(px - kx, py - ky) || 1; const k = q * q; x += ((px - kx) / d) * k * u * 9; y += ((py - ky) / d) * k * u * 9; shrink = 1 - 0.94 * k; part *= Math.min(1, (1 - q) * 2); turned_ = (away.on ? -1 : 1) * k * Math.PI * 0.5; } else { let [kx, ky] = away.to[0]; for (const one_ of away.to) if (Math.hypot(one_[0] - px, one_[1] - py) < Math.hypot(kx - px, ky - py)) [kx, ky] = one_; const k = curve('w', q); x += (kx - px) * ratio * k; y += (ky - py) * ratio * k; shrink = q < 0.68 ? 1 - 0.3 * (q / 0.68) : 0.7 - 0.62 * ((q - 0.68) / 0.32); part *= Math.min(1, (1 - q) * 8); } }
      } else if (gone.size) part *= 1 - this.covered(x + lx * u, y - ly * u, t); if (dim > 0 && !bright?.has(cube.address)) part *= 1 - 0.86 * dim; const lifted = this.lifted?.key === key ? this.lifted : null;
      if (one.drop && one.b > 0 && t < one.from + one.long) y -= (1 - curve('o', (t - one.from) / one.long)) * u * 0.44; const size = (one.b > 0 ? 0.6 + 0.4 * level : 0.4 + 0.6 * level) * shrink;
      x += lx * u; y -= ly * u; if (sad > 0 && isFace(cube)) { x += shake * u; y += sad * u * 0.12; }
      if (lifted) { const gone_ = lifted.up ? 1 : 1 - curve('o', (t - lifted.from) / 0.2); this.sprite(brush, 'opened', x, y, u, 1, part * gone_); part *= 1 - gone_; }
      const change = lifted ? undefined : this.changes.get(key); if (change && this.changing(brush, change, x, y, u, size, part, t)) continue;
      if (bare) { this.sprite(brush, 'cross', x, y, u, size, part); continue; } const turned = this.turns.get(cube.address); this.sprite(brush, cube.role === 'person' ? 'cube' : 'flower', x, y, u, size, part, turned_ + (turned === undefined ? 0 : curve('io', (t - turned) / 1.1) * Math.PI * 0.5));
    }
  }
  /** How far a cube of the face is from its own place, while the eyes look or close and the mouth follows. */
  private looking(cube: Place, shut: number, sad: number, lookX: number, lookY: number, mouthX: number, mouthY: number): Step { const eye = inEye(cube); if (eye !== null) return [lookX, lookY + eye * shut]; const mouth = MOUTH[`${cube.x} ${cube.y}`]; return mouth === undefined ? NOWHERE : [mouthX, mouthY + mouth * sad]; }
  /** How much of what is seen here lies where cubes of the page are gone: something is written there, and nobody stands in front of it, not even an eye that looks up. */
  private covered(x: number, y: number, t: number): number {
    const { frame, gone } = this; if (!frame) return 0; const c = frame.cell * frame.ratio; const fx = (x - frame.x0 * frame.ratio) / c; const fy = (y - frame.y0 * frame.ratio) / c; if (Math.abs(this.camera.z - 1) > 0.001) { const hole = gone.get(spotKey(Math.round(fx), Math.round(fy))); return hole ? this.missing(hole, t) : 0; }
    let most = 0; const [c0, r0] = [Math.floor(fx + 0.02), Math.floor(fy + 0.02)]; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const over = Math.max(0, 1 - Math.abs(fx - c0 - i)) * Math.max(0, 1 - Math.abs(fy - r0 - j)); if (over < 0.04) continue; const hole = gone.get(spotKey(c0 + i, r0 + j)); if (hole) most = Math.max(most, this.missing(hole, t) * Math.min(1, over * 2.4)); } return most;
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
  /** The lines round what is played. They begin in one corner and go round. */
  private edges(brush: CanvasRenderingContext2D, all: readonly Edge[], ox: number, oy: number, u: number) {
    const inks = this.sprites?.inks; if (!inks) return; const { ratio = 1 } = this.frame ?? {}; brush.lineJoin = 'miter'; for (const { x, y, wide, high, far, part, thick, ink } of all) { if (far <= 0 || part <= 0) continue; const [a, b, w, h] = [Math.round(ox + x * u), Math.round(oy + (-y - high) * u), Math.round(wide * u), Math.round(high * u)]; if (a + w < 0 || b + h < 0 || a > this.canvas.width || b > this.canvas.height) continue; const line = Math.max(ratio < 1 ? 1 : 2, Math.round(u * 0.075 * thick * ratio) / ratio); const long = 2 * (w + h); brush.globalAlpha = Math.min(1, part) * (ink ? inks.ink[1] : inks.edge[1]); brush.strokeStyle = ink ? inks.ink[0] : inks.edge[0]; brush.lineWidth = line; brush.setLineDash(far < 1 ? [long * far, long] : []); brush.strokeRect(a, b, w, h); } brush.setLineDash([]); brush.globalAlpha = 1;
  }
  /** The empty cube somebody chose. */
  private place(brush: CanvasRenderingContext2D, t: number, ox: number, oy: number, u: number) { const { spot } = this; if (!spot) return; const age = t - spot.from; const part = spot.on ? curve('o', age / 0.2) : 1 - curve('o', age / 0.24); this.sprite(brush, 'spot', ox + spot.place.x * u, oy + (-spot.place.y - 1) * u, u, spot.on ? 0.5 + 0.5 * curve('b', age / 0.34) : 1, part); }
}
