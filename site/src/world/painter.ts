/**
 * The land as it is painted. Under everything lies his cube, as often as the
 * page has room for it; where something of the page stands, whole cubes of it
 * are missing. The wallets stand on it with their shadows. Over it, on a paper
 * of its own, is what happens: leaves that open under the pointer, a press
 * that goes through the cubes like a drop through water, a transfer that runs
 * from one wallet to another, and the flower of whoever makes a block.
 *
 * The cube, the flower of four, the wide flower, the empty cube and the chosen
 * one are drawn with the measures of the brand page: 192 wide, lines of 4
 * inside, the same leaves turned by 45 degrees, or by 22 to each side as well.
 */
import { CUBE, PETALS, type Hole } from '../own/ground.ts';
import { clamp } from '../own/shapes.ts';
import { curve, type Curve } from '../own/time.ts';
import { colourOf } from '../own/colour.ts';
import { keyOf, placeOf } from '../../../shared/land.ts';
import type { Address, Box, Cube, Place, Role, Tile } from '../../../shared/types.ts';
import { Camera } from './camera.ts';
import type { Frame } from './frame.ts';

const NAMES = ['grid', 'opened', 'cube', 'cube-line', 'cube-flower', 'cube-lit', 'cube-shade', 'none', 'none-line', 'pick', 'pick-line', 'pick-leaf', 'tile', 'tile-line', 'tile-ink', 'ink'] as const;
type Skin = Record<(typeof NAMES)[number], string>;
export type Tone = 'full' | 'empty' | 'chosen';
type Put = { cube: Cube; born: number; gone: number; /** Out of the way for a while: since when, or back again. */ away: boolean; since: number };
type Lit = { from: number; hold: number; to: number; part: number; kept: boolean; strong: boolean };
/** Who has the wider flower. */
const WIDE: Record<Role, number> = { person: 0, validator: 1, developer: 2 }; /** How long a cube takes to become another one. */ const TURN = 0.72;
/** Room round a drawing for petals that reach over the edge of their cube, in cubes. */
const ROOM = 0.24;
const leaves = typeof Path2D === 'undefined' ? null : new Path2D(PETALS);
const wait = (x: number, wide: number, high: number, down: number) => (high <= 2 && wide < 12 ? x * 0.03 : (((x * 37) % 11) + 11) % 11 * 0.008 + Math.abs(x - wide / 2) * 0.005 + down * 0.014);
/** The same number for a cube every time, from 0 to 1. */
function noise(x: number, y: number): number { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

/** One cube of the brand page, its corner at 0, 0 and `size` points wide. */
export function drawCube(pen: CanvasRenderingContext2D, size: number, tone: Tone, role: Role, skin: Pick<Skin, 'cube' | 'cube-line' | 'cube-flower' | 'none' | 'none-line' | 'pick' | 'pick-line' | 'pick-leaf'>, turn = 0, /** How far its flower is open: at 0 all its petals lie on the first four. */ open = 1) {
  if (!leaves) return; const fine = Math.max(4, CUBE / size); const [body, line, flower, leaf] = tone === 'chosen' ? [skin.pick, skin['pick-line'], skin['pick-line'], skin['pick-leaf']] : tone === 'empty' ? [skin.none, skin['none-line'], skin['none-line'], skin.none] : [skin.cube, skin['cube-line'], skin['cube-flower'], skin.cube];
  pen.save(); pen.scale(size / CUBE, size / CUBE); pen.fillStyle = body; pen.fillRect(0, 0, CUBE, CUBE); pen.strokeStyle = line; pen.lineWidth = fine; pen.strokeRect(fine / 2, fine / 2, CUBE - fine, CUBE - fine);
  const figure = (degrees: number, edge: string | null) => { pen.save(); pen.translate(CUBE / 2, CUBE / 2); pen.rotate((degrees * Math.PI) / 180); pen.translate(-CUBE / 2, -CUBE / 2); pen.fillStyle = leaf; pen.fill(leaves); if (edge) { pen.clip(leaves); pen.strokeStyle = edge; pen.lineWidth = fine * 2; pen.stroke(leaves); } pen.restore(); };
  if (role === 'person') figure(0, tone === 'chosen' ? null : line); else if (role === 'validator') { figure(0, flower); figure(45 * open + turn, flower); } else for (const degrees of [-22, 22, 0, 45]) figure(degrees * open + (degrees === 45 ? turn : 0), flower);
  pen.restore();
}
/** What an application's tile shows: its own picture, or the letters of its name as long as there is none. */
export type Mark = HTMLImageElement | string;

export class Painter {
  readonly camera = new Camera(); frame: Frame | null = null; private skin: Skin | null = null; private readonly base: CanvasRenderingContext2D; private readonly over: CanvasRenderingContext2D;
  private puts = new Map<number, Put>(); private going: Put[] = []; private tiles: Tile[] = []; private tilesBorn = 0; private marks: Record<string, Mark> = {}; /** By address, for what happens to somebody. */ private readonly where = new Map<Address, number>();
  private holes: readonly Hole[] = []; private covered = new Map<number, true>(); private readonly gone = new Map<number, number>(); private readonly back = new Map<number, number>(); private busyTo = 0; private readonly lit = new Map<number, Lit>(); private readonly spins = new Map<number, number>(); /** Cubes that were something else a moment ago. */ private readonly turns = new Map<number, { from: number; empty: boolean; role: Role }>(); private under = -1; private overWas = false;
  private chosen: number | null = null; private readonly sprites = new Map<string, HTMLCanvasElement>(); private spriteSize = 0; private dirty = true; private readonly eyes: { cells: readonly Place[]; at: number; since: number }[] = []; private blink = 0; /** Whether nothing may move. */ quiet = false;

  private readonly low: HTMLCanvasElement; private readonly high: HTMLCanvasElement;
  constructor(low: HTMLCanvasElement, high: HTMLCanvasElement) { this.low = low; this.high = high; const [a, b] = [low.getContext('2d'), high.getContext('2d')]; if (!a || !b) throw new Error('no canvas'); this.base = a; this.over = b; }

  size(frame: Frame) {
    const had = this.frame; this.frame = frame; this.camera.half = frame.half; for (const canvas of [this.low, this.high]) { canvas.width = Math.round(frame.width * frame.ratio); canvas.height = Math.round(frame.height * frame.ratio); }
    if (!had || had.half !== frame.half) { const { x, v, z } = this.camera.end; const [a, b] = this.camera.rest(x, v + (had ? 0 : frame.half)); this.camera.set(a, b, z); }
    this.gone.clear(); this.back.clear(); this.covered.clear(); this.turns.clear(); this.dirty = true;
  }
  /** The colours are read again when the ground, the writing or the ring has turned. */
  dress(place: Element) { this.skin = Object.fromEntries(NAMES.map((name) => [name, colourOf(name, place)])) as Skin; this.sprites.clear(); this.dirty = true; }
  paintMarks(marks: Record<string, Mark>) { this.marks = marks; this.dirty = true; }
  /** Two times three empty cubes in which something looks about. */
  look(eyes: readonly (readonly Place[])[]) { this.eyes.length = 0; for (const cells of eyes) this.eyes.push({ cells, at: 1, since: -9 }); }

  // Where things are.
  private get unit() { return this.frame ? this.frame.cell * this.camera.z : 1; }
  /** The upper left corner of a cube on the page. */
  cornerOf(x: number, y: number): [number, number] { const { frame, camera } = this; if (!frame) return [0, 0]; const u = this.unit; return [frame.cx + (x - camera.x) * u, frame.cy + (-y - 1 - camera.v) * u]; }
  middleOf({ x, y }: Place): [number, number] { const [a, b] = this.cornerOf(x, y); return [a + this.unit / 2, b + this.unit / 2]; }
  /** Which cube is at a place of the page. */
  at(px: number, py: number): Place { const { frame, camera } = this; if (!frame) return { x: 0, y: 0 }; const u = this.unit; return { x: Math.floor((px - frame.cx) / u + camera.x), y: -Math.floor((py - frame.cy) / u + camera.v) - 1 }; }
  /** What of the land is seen, and `more` cubes round it. */
  seen(more = 0): Box { const { frame } = this; if (!frame) return { left: 0, right: 0, low: 0, high: 0 }; const a = this.at(0, 0); const b = this.at(frame.width - 0.01, frame.height - 0.01); return { left: a.x - more, right: b.x + more, low: b.y - more, high: a.y + more }; }
  cubeAt({ x, y }: Place): Cube | null { const put = this.puts.get(keyOf(x, y)); return put && !put.away ? put.cube : null; }
  tileAt({ x, y }: Place): Tile | null { return this.clears ? null : this.tiles.find((one) => x >= one.x && x <= one.x + 1 && y >= one.y && y <= one.y + 1) ?? null; }
  /** Whether nobody stands there and nothing of the page does. */
  free(place: Place): boolean { return !this.cubeAt(place) && !this.covered.has(keyOf(place.x, place.y)) && !this.tileAt(place); }
  /** Whether something of the page stands there. */
  taken({ x, y }: Place): boolean { return this.covered.has(keyOf(x, y)); }
  placeOf(address: Address): Place | null { const key = this.where.get(address); return key === undefined ? null : placeOf(key); }

  // What stands on it.
  /** These wallets are there now. New ones come up one after another, from `from` on, and those that are gone go. */
  put(cubes: readonly Cube[], tiles: readonly Tile[], t: number, { all = false, from }: { /** Nobody else is there any more. */ all?: boolean; from?: Place } = {}) {
    const next = new Set<number>(); const late = (x: number, y: number) => (this.quiet ? 0 : from ? Math.min(1.1, Math.hypot(x - from.x, y - from.y) * 0.016) : noise(x, y) * 0.35);
    for (const one of cubes) {
      // A copy: whoever gave it may go on changing theirs, and what changed is to be seen.
      const cube = { ...one }; const key = keyOf(cube.x, cube.y); next.add(key); const had = this.puts.get(key); const was = cube.address ? this.where.get(cube.address) : undefined; if (was !== undefined && was !== key) { const old = this.puts.get(was); if (old && old.cube.address === cube.address) { this.puts.delete(was); this.going.push({ ...old, gone: t }); } }
      if (had && !this.quiet && t - had.born > 0.7 && had.cube.address === cube.address && (had.cube.empty !== cube.empty || had.cube.role !== cube.role)) this.turns.set(key, { from: t, empty: had.cube.empty, role: had.cube.role });
      if (cube.address) this.where.set(cube.address, key); this.puts.set(key, { cube, born: had ? had.born : this.quiet ? -9 : t + late(cube.x, cube.y), gone: Infinity, away: had ? had.away : this.clears !== null && !this.clears.has(cube.address), since: had ? had.since : -9 });
    }
    if (all) for (const [key, one] of this.puts) if (!next.has(key)) { this.puts.delete(key); if (this.where.get(one.cube.address) === key) this.where.delete(one.cube.address); if (!this.quiet) this.going.push({ ...one, gone: t + late(one.cube.x, one.cube.y) }); }
    if (all) { this.tiles = [...tiles]; this.tilesBorn = t; } else for (const tile of tiles) if (!this.tiles.some((one) => one.app === tile.app)) { this.tiles.push(tile); this.tilesBorn = t; }
    this.busyTo = Math.max(this.busyTo, t + 1.6); this.dirty = true;
  }
  /** Far away wallets are forgotten, so that a long walk does not fill the memory. */
  forget(box: Box) { for (const [key, { cube }] of this.puts) if (cube.x < box.left || cube.x > box.right || cube.y < box.low || cube.y > box.high) { this.puts.delete(key); this.where.delete(cube.address); } this.tiles = this.tiles.filter(({ x, y }) => x >= box.left && x <= box.right && y >= box.low && y <= box.high); }
  /** Whoever stands on the land steps aside for something that needs all of it, but for a few it is about. */
  private clears: ReadonlySet<Address> | null = null; private cleared = -9;
  clear(keep: readonly Address[] | null, t: number) {
    this.clears = keep ? new Set(keep) : null; this.cleared = t; const box = this.seen(2); for (const put of this.puts.values()) { const away = this.clears !== null && !this.clears.has(put.cube.address); if (away === put.away) continue; const { x, y } = put.cube; put.away = away; put.since = this.quiet || x < box.left || x > box.right || y < box.low || y > box.high ? -9 : t + noise(x, y) * 0.22; } this.busyTo = Math.max(this.busyTo, t + 0.8); this.dirty = true;
  }
  choose(place: Place | null) { const key = place ? keyOf(place.x, place.y) : null; if (key !== this.chosen) { this.chosen = key; this.dirty = true; } }
  /** The places of the page: whole cubes are missing there. */
  take(holes: readonly Hole[], t: number) { this.holes = holes; this.cover(t, !this.camera.moving && !this.quiet); this.dirty = true; }
  private cover(t: number, slowly: boolean) {
    const { frame, camera } = this; if (!frame) return; const u = this.unit; const now = new Map<number, true>(); const fine = 0.02;
    for (const [c, r, w, h] of this.holes) {
      const [left, top] = [(frame.x0 + c * frame.cell - frame.cx) / u + camera.x, (frame.y0 + r * frame.cell - frame.cy) / u + camera.v]; const [a, b] = [Math.floor(left + fine), Math.floor(top + fine)]; const [e, d] = [Math.ceil(left + (w * frame.cell) / u - fine), Math.ceil(top + (h * frame.cell) / u - fine)];
      for (let v = b; v < d; v++) for (let x = a; x < e; x++) { const key = keyOf(x, -v - 1); if (now.has(key)) continue; now.set(key, true); if (!this.covered.has(key)) { const late = slowly ? wait(x - a, w, h, v - b) : 0; const due = this.back.get(key); this.back.delete(key); this.gone.set(key, due !== undefined && due > t ? -1 : t + late); this.busyTo = Math.max(this.busyTo, t + late + 0.05); } }
    }
    for (const key of this.covered.keys()) if (!now.has(key)) { const { x, y } = placeOf(key); const due = this.gone.get(key) ?? 0; this.gone.delete(key); if (due > t) continue; const late = slowly ? noise(x, y) * 0.16 + (((x % 9) + 9) % 9) * 0.012 : 0; if (late) { this.back.set(key, t + late); this.busyTo = Math.max(this.busyTo, t + late + 0.05); } }
    this.covered = now;
  }
  /** It was moved by hand: the places of the page are over other cubes now. */
  moved(t: number) { this.cover(t, false); this.dirty = true; }
  /** The land is elsewhere now, by whole cubes, and nobody should see it: whoever is still on the way out goes on where they were. */
  shift(dx: number, dv: number) { this.going = this.going.map((one) => ({ ...one, cube: { ...one.cube, x: one.cube.x + dx, y: one.cube.y - dv } })); const moved = <T>(all: Map<number, T>) => { const had = [...all]; all.clear(); for (const [key, value] of had) { const { x, y } = placeOf(key); all.set(keyOf(x + dx, y - dv), value); } }; moved(this.gone); moved(this.back); moved(this.covered); moved(this.turns); moved(this.lit); this.under = -1; }
  /** Whether a cube of the ground is there right now. */
  private there(key: number, t: number) { const gone = this.gone.get(key); if (gone !== undefined) return t < gone; const back = this.back.get(key); return back === undefined || t >= back; }

  // What happens.
  /** The pointer opens the cube it is on, and touches those it comes near to. */
  touch(px: number, py: number, t: number) {
    const { x, y } = this.at(px, py); const key = keyOf(x, y); if (key !== this.under) { this.leave(t); this.under = key; const had = this.lit.get(key); if (had && t < had.from + 0.36 + had.hold && !had.strong) had.kept = true; else this.lit.set(key, { from: t, hold: 0.1, to: Infinity, part: 1, kept: true, strong: false }); }
    const [left, top] = this.cornerOf(x, y); const u = this.unit; const [dx, dy] = [(px - left) / u - 0.5, (py - top) / u - 0.5]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (dx * a + dy * b > 0.22) this.bloom(x + a, y - b, t + 0.05, 0.45, 0);
  }
  leave(t: number) { const lit = this.lit.get(this.under); this.under = -1; if (!lit?.kept) return; lit.kept = false; lit.hold = Math.max(0.1, t - lit.from - 0.26); lit.to = lit.from + 1.1 + lit.hold; }
  bloom(x: number, y: number, t: number, part = 1, hold = 0.3, over = false, strong = false) { const key = keyOf(x, y); const had = this.lit.get(key); if (had?.kept || (had && !over && t < had.to)) return; this.lit.set(key, { from: t, hold, to: t + 1.1 + hold, part, kept: false, strong }); }
  wave({ x, y }: Place, t: number, far = 7.3) { if (this.quiet) return; for (let j = Math.ceil(-far); j <= far; j++) for (let i = Math.ceil(-far); i <= far; i++) { const d = Math.hypot(i, j); if (d < far) this.bloom(x + i, y + j, t + d * 0.055, 1 - d / (far * 1.15), 0, true); } }
  /** The way from one cube to another, cube by cube, and round nobody: it goes under those who stand there. */
  static way(from: Place, to: Place): Place[] { const out: Place[] = []; let { x, y } = from; const [dx, dy] = [to.x - x, to.y - y]; const many = Math.abs(dx) + Math.abs(dy); const [sx, sy] = [Math.sign(dx), Math.sign(dy)]; let [i, j] = [0, 0]; for (let k = 0; k < many; k++) { if ((i + 0.5) * Math.abs(dy) < (j + 0.5) * Math.abs(dx) || j >= Math.abs(dy)) { x += sx; i += 1; } else { y += sy; j += 1; } out.push({ x, y }); } return out; }
  /** Something goes from one wallet to another: whoever is seen lights up, and between them it runs through the ground. */
  run(from: Address, to: Address, t: number) {
    if (this.quiet || this.clears) return; const [a, b] = [this.placeOf(from), this.placeOf(to)]; const box = this.seen(2); const near = (place: Place | null): place is Place => place !== null && place.x >= box.left && place.x <= box.right && place.y >= box.low && place.y <= box.high;
    if (near(a)) this.bloom(a.x, a.y, t, 1, 0.25, true, true); if (!a || !b || from === to || (!near(a) && !near(b))) { if (near(b)) this.bloom(b.x, b.y, t + 0.3, 1, 0.4, true, true); return; }
    const way = Painter.way(a, b); if (way.length > 110) { if (near(b)) this.bloom(b.x, b.y, t + 0.5, 1, 0.4, true, true); return; } const step = Math.min(0.034, 1.3 / way.length); way.forEach((place, i) => { if (near(place)) this.bloom(place.x, place.y, t + 0.12 + i * step, i === way.length - 1 ? 1 : 0.85, i === way.length - 1 ? 0.45 : 0.02, true, true); });
  }
  /** The flower of a validator turns once: it made a block. */
  spin(address: Address, t: number) { const key = this.where.get(address); if (key !== undefined && !this.quiet) this.spins.set(key, t); }
  /** Somebody stands on this cube: it is open as long as they do. */
  private stood: { key: number; from: number } | null = null;
  stand(place: Place | null, t: number) { const key = place ? keyOf(place.x, place.y) : null; if (this.stood?.key === key) return; if (this.stood) { this.lit.set(this.stood.key, { from: t - 0.4, hold: 0, to: t + 0.7, part: 1, kept: false, strong: false }); } this.stood = key === null ? null : { key, from: t }; }
  /** An empty cube that somebody looks at: it could be theirs. */
  private spot: { x: number; y: number; from: number } | null = null;
  mark(place: Place | null, t: number) { this.spot = place ? { ...place, from: t } : null; }
  /** A way over the land that stays lit: from hand to hand, and what is still to come more faintly. */
  private trail: { cubes: Place[]; done: number; from: number } | null = null;
  lead(places: readonly Place[] | null, done: number, t: number) { if (!places || places.length < 2) { this.trail = null; return; } const cubes: Place[] = []; let until = 0; places.slice(1).forEach((to, i) => { cubes.push(...Painter.way(places[i], to)); if (i + 1 <= done) until = cubes.length; }); this.trail = { cubes, done: until, from: t }; }
  /** The eyes follow a place on the page, and close now and then. */
  private gaze(px: number | null, py: number | null, t: number) {
    for (const eye of this.eyes) { const [a, b] = this.middleOf(eye.cells[1]); const dy = py === null || px === null ? 0 : (py - b) / Math.max(this.unit * 3, Math.hypot(px - a, py - b)); const at = dy < -0.42 ? 0 : dy > 0.42 ? 2 : 1; if (at !== eye.at) { eye.at = at; eye.since = t; } }
    if (t > this.blink + 0.16) this.blink = this.blink && t < this.blink + 0.5 ? this.blink : t + 2.4 + Math.random() * 4.5;
  }

  // Painting.
  private sprite(name: string, size: number, room: number, make: (pen: CanvasRenderingContext2D) => void): HTMLCanvasElement { const had = this.sprites.get(name); if (had) return had; const pad = Math.ceil(size * room); const made = document.createElement('canvas'); made.width = made.height = size + pad * 2; const pen = made.getContext('2d'); if (pen) { pen.translate(pad, pad); make(pen); } this.sprites.set(name, made); return made; }
  private tileOf(size: number, ratio: number): HTMLCanvasElement {
    return this.sprite(`grid ${size}`, size, 0, (pen) => { const { skin } = this; if (!skin || !leaves) return; const half = Math.max(1, Math.round(ratio / 2)); pen.fillStyle = skin.grid; pen.fillRect(0, 0, size, half); pen.fillRect(0, half, half, size - half); if (ratio >= 1.5) { pen.fillRect(size - half, half, half, size - half); pen.fillRect(half, size - half, size - 2 * half, half); } pen.save(); pen.scale(size / CUBE, size / CUBE); pen.clip(leaves); pen.strokeStyle = skin.grid; pen.lineWidth = (1.5 * ratio * CUBE) / size; pen.stroke(leaves); pen.restore(); });
  }
  /** A lone leaf figure in a colour, as large as a cube. */
  private leafOf(name: 'opened' | 'cube' | 'cube-lit', size: number) { return this.sprite(`leaf ${name}`, size, 0, (pen) => { const { skin } = this; if (!skin || !leaves) return; pen.scale(size / CUBE, size / CUBE); pen.fillStyle = skin[name]; pen.fill(leaves); }); }
  private bodyOf(tone: Tone, role: Role, size: number) { return this.sprite(`cube ${tone} ${role}`, size, ROOM, (pen) => { if (this.skin) drawCube(pen, size, tone, role, this.skin); }); }
  private shadeOf(size: number) { return this.sprite('shade', size, 0.8, (pen) => { const { skin } = this; if (!skin) return; pen.shadowColor = skin['cube-shade']; pen.shadowBlur = size / 2; pen.shadowOffsetX = size * 4; pen.fillStyle = '#000'; pen.fillRect(-size * 4, 0, size, size); }); }

  /** One picture. Whether there will be another right after it. */
  draw(t: number, pointer: { x: number; y: number } | null): boolean {
    const { frame, skin } = this; if (!frame || !skin) return false; const moves = this.camera.step(t); if (moves) { this.cover(t, false); this.dirty = true; }
    const size = Math.max(4, Math.round(frame.px * this.camera.z)); if (size !== this.spriteSize && (!this.camera.moving || Math.abs(Math.log(size / (this.spriteSize || 1))) > 0.35)) { this.spriteSize = size; this.sprites.clear(); this.dirty = true; }
    const busy = t < this.busyTo; if (this.dirty || busy) { this.paintBase(t); this.dirty = false; } this.gaze(pointer?.x ?? null, pointer?.y ?? null, t); const acts = this.paintOver(t); return moves || busy || acts;
  }
  /** It has to be painted again, whatever it was for. */
  again() { this.dirty = true; }
  private paintBase(t: number) {
    const { frame, skin, base, camera, spriteSize: size } = this; if (!frame || !skin) return; const { ratio } = frame; const [W, H] = [this.low.width, this.low.height]; const real = frame.px * camera.z; const still = Math.abs(real - size) < 0.001; const u = still ? size : real;
    const ox = still ? Math.round(frame.cx * ratio - camera.x * u) : frame.cx * ratio - camera.x * u; const oy = still ? Math.round(frame.cy * ratio - camera.v * u) : frame.cy * ratio - camera.v * u; base.setTransform(1, 0, 0, 1, 0, 0); base.clearRect(0, 0, W, H);
    const grid = base.createPattern(this.tileOf(size, ratio), 'repeat'); if (grid) { grid.setTransform(new DOMMatrix([u / size, 0, 0, u / size, ox % u, oy % u])); base.fillStyle = grid; base.fillRect(0, 0, W, H); }
    const [c0, c1, r0, r1] = [Math.floor(-ox / u), Math.ceil((W - ox) / u), Math.floor(-oy / u), Math.ceil((H - oy) / u)]; const missing = (key: number) => !this.there(key, t);
    // Cubes that are taken away, and the line their neighbours keep.
    base.fillStyle = skin.grid; const line = Math.max(1, Math.round(ratio / 2)); const clear = (key: number) => {
      const { x, y } = placeOf(key); const v = -y - 1; if (x < c0 || x > c1 || v < r0 || v > r1 || !missing(key)) return; const [a, b] = [Math.round(ox + x * u), Math.round(oy + v * u)]; const [w, h] = [Math.round(ox + (x + 1) * u) - a, Math.round(oy + (v + 1) * u) - b]; base.clearRect(a, b, w, h);
      if (ratio < 1.5) { if (!missing(keyOf(x - 1, y))) base.fillRect(a, b, line, h); if (!missing(keyOf(x, y + 1))) base.fillRect(a, b, w, line); }
    }; for (const key of this.gone.keys()) clear(key); for (const key of this.back.keys()) if (t < (this.back.get(key) ?? 0)) clear(key); else this.back.delete(key);
    this.paintOpened(t, c0, c1, r0, r1, ox, oy, u); this.paintCubes(t, ox, oy, u);
  }
  /** The leaves that stand open by themselves: they gather at the edges of the page, above on the right and below on the left, and as the land goes by they open there and close again. */
  private paintOpened(t: number, c0: number, c1: number, r0: number, r1: number, ox: number, oy: number, u: number) {
    const { frame, base } = this; if (!frame || !this.skin) return; const { ratio, columns, rows, cell } = frame; const leaf = this.leafOf('opened', this.spriteSize); const thin = Math.min(1, this.camera.z * 1.15); const own = { x: frame.x0 * ratio, y: frame.y0 * ratio, c: cell * ratio };
    for (let v = r0; v <= r1; v++) for (let x = c0; x <= c1; x++) {
      const [a, b] = [ox + x * u, oy + v * u]; const [c, r] = [(a + u / 2 - own.x) / own.c - 0.5, (b + u / 2 - own.y) / own.c - 0.5]; const edge = Math.max(0, 1 - Math.max(0, Math.min(c, columns - 1 - c, r, rows - 1 - r)) / 3.2) * 0.5;
      const tr = Math.hypot((columns - 1 - c) / (columns * 0.3), r / (rows * 0.42)); const bl = Math.hypot(c / (columns * 0.3), (rows - 1 - r) / (rows * 0.42)); const tl = Math.hypot(c / (columns * 0.2), r / (rows * 0.22)); const br = Math.hypot((columns - 1 - c) / (columns * 0.24), (rows - 1 - r) / (rows * 0.26)); const q = Math.max(1 - tr, 1 - bl, 0.55 - tl * 0.55, 0.8 - br * 0.8, 0);
      const most = (q * 0.62 + edge * 0.5) * 0.82 * thin; if (most <= 0) continue; const near = (noise(x, v) + noise(x + 1, v) + noise(x, v + 1)) / 3; if (near >= most) continue; const key = keyOf(x, -v - 1); if (this.cubeAt({ x, y: -v - 1 }) || !this.there(key, t)) continue;
      const s = q + edge * 0.8; base.globalAlpha = (s > 0.72 ? 1 : s > 0.42 ? 0.62 : 0.32) * Math.min(1, (most - near) / 0.035); base.drawImage(leaf, a, b, u, u);
    }
    base.globalAlpha = 1;
  }
  private paintCubes(t: number, ox: number, oy: number, u: number) {
    const { base, skin } = this; if (!skin) return; const [W, H] = [this.low.width, this.low.height]; const size = this.spriteSize; const far = 0.8 * u; type Shown = { put: Put; a: number; b: number; k: number; alpha: number; key: number }; const shown: Shown[] = [];
    const show = (put: Put, key: number, going: boolean) => {
      const [a, b] = [ox + put.cube.x * u, oy + (-put.cube.y - 1) * u]; if (a < -u * 1.8 || b < -u * 1.8 || a > W + u || b > H + u) return; if (!going && !this.there(key, t)) return;
      const turn = clamp((t - put.since) / (put.away ? 0.26 : 0.4)); if (put.away && turn >= 1) return; const came = put.away || put.since < 0 ? (t - put.born) / 0.4 : Math.min((t - put.born) / 0.4, turn <= 0 ? 0 : turn); const left = going ? (t - put.gone) / 0.26 : put.away ? turn : 0; if (came <= 0 || left >= 1) return; const k = (came >= 1 ? 1 : 0.2 + 0.8 * curve('b', came)) * (left > 0 ? 1 - 0.8 * curve('i', left) : 1); shown.push({ put, a, b, k, alpha: Math.min(1, came * 3) * (left > 0 ? 1 - curve('i', left) : 1), key });
    };
    for (const [key, put] of this.puts) show(put, key, false); if (this.going.length) { this.going = this.going.filter((put) => t < put.gone + 0.3); for (const put of this.going) show(put, -1, true); }
    const rank = (one: Shown) => (one.key === this.chosen ? 3 : one.put.cube.role === 'person' ? 0 : 1); shown.sort((a, b) => rank(a) - rank(b)); const shade = this.shadeOf(size);
    for (const { a, b, k, alpha } of shown) { base.globalAlpha = alpha; const [w, m] = [(u + 2 * far) * k, u / 2]; base.drawImage(shade, a + m - w / 2, b + m - w / 2, w, w); }
    for (const { put: { cube }, a, b, k, alpha, key } of shown) { base.globalAlpha = alpha; const was = this.turns.get(key); const body = this.bodyOf(key === this.chosen ? 'chosen' : cube.empty || was?.empty ? 'empty' : 'full', was && WIDE[was.role] < WIDE[cube.role] ? was.role : cube.role, size); const whole = (body.width / size) * u; if (k === 1 && Math.abs(u - size) < 0.001) { const pad = Math.ceil(size * ROOM); base.drawImage(body, Math.round(a) - pad, Math.round(b) - pad); } else base.drawImage(body, a + u / 2 - (whole * k) / 2, b + u / 2 - (whole * k) / 2, whole * k, whole * k); }
    base.globalAlpha = 1; for (const tile of this.tiles) this.paintTile(tile, t, ox, oy, u);
  }
  /** An application: two cubes wide, two high, with its mark. */
  private paintTile({ app, x, y }: Tile, t: number, ox: number, oy: number, u: number) {
    const { base, skin } = this; if (!skin) return; const since = clamp((t - this.cleared) / 0.36); const came = Math.min(clamp((t - this.tilesBorn - 0.2) / 0.4), this.clears ? 1 - since : this.cleared > 0 ? since : 1); if (came <= 0) return; if (!this.there(keyOf(x, y), t) || !this.there(keyOf(x + 1, y + 1), t) || !this.there(keyOf(x + 1, y), t) || !this.there(keyOf(x, y + 1), t)) return; const [a, b] = [Math.round(ox + x * u), Math.round(oy + (-y - 2) * u)]; const s = Math.round(2 * u); if (a < -s || b < -s || a > this.low.width || b > this.low.height) return;
    base.save(); base.translate(a + s / 2, b + s / 2); const k = came >= 1 ? 1 : 0.2 + 0.8 * curve('b', came); base.scale(k, k); base.translate(-s / 2, -s / 2); base.shadowColor = skin['cube-shade']; base.shadowBlur = u / 2; base.fillStyle = skin.tile; base.fillRect(0, 0, s, s); base.shadowColor = 'transparent'; const fine = Math.max(1, u / 48); base.strokeStyle = skin['tile-line']; base.lineWidth = fine; base.strokeRect(fine / 2, fine / 2, s - fine, s - fine);
    const mark = this.marks[app]; if (mark instanceof HTMLImageElement) { base.imageSmoothingQuality = 'high'; base.drawImage(mark, fine, fine, s - 2 * fine, s - 2 * fine); } else if (mark) { base.fillStyle = skin['tile-ink']; base.font = `${Math.round(s * 0.42)}px Budlum`; base.textAlign = 'center'; base.textBaseline = 'middle'; base.fillText(mark.slice(0, 1).toLowerCase(), s / 2, s * 0.53); }
    base.restore();
  }
  /** What happens over the ground right now. */
  private paintOver(t: number): boolean {
    const { frame, skin, over, camera, spriteSize: size } = this; if (!frame || !skin) return false; const { ratio } = frame; const u = frame.px * camera.z; const [ox, oy] = [frame.cx * ratio - camera.x * u, frame.cy * ratio - camera.v * u]; const [W, H] = [this.high.width, this.high.height];
    if (this.overWas) over.clearRect(0, 0, W, H); this.overWas = false; let more = false; const at = (x: number, y: number): [number, number] => [Math.round(ox + x * u), Math.round(oy + (-y - 1) * u)]; const outside = (a: number, b: number) => a < -u || b < -u || a > W || b > H;
    for (const [key, from] of this.spins) {
      const w = (t - from) / 0.9; if (w >= 1) { this.spins.delete(key); continue; } more = true; const put = this.puts.get(key); if (!put || put.away || w < 0 || !this.there(key, t)) continue; const [a, b] = at(put.cube.x, put.cube.y); if (outside(a, b)) continue; this.overWas = true;
      over.save(); over.translate(a, b); drawCube(over, u, key === this.chosen ? 'chosen' : put.cube.empty ? 'empty' : 'full', put.cube.role, skin, 90 * curve('b', w)); over.restore();
    }
    // It fills from its middle, or runs empty; and its petals open into the flower, or close.
    for (const [key, was] of this.turns) {
      const w = clamp((t - was.from) / TURN); const put = this.puts.get(key); more = true; if (w >= 1 || !put) { this.turns.delete(key); this.dirty = true; } if (!put || put.away || !this.there(key, t)) continue; const { cube } = put; const [a, b] = at(cube.x, cube.y); if (outside(a, b)) continue; this.overWas = true;
      const [fills, drains] = [was.empty && !cube.empty, !was.empty && cube.empty]; const wider = WIDE[cube.role] - WIDE[was.role]; const k = fills ? 0.16 + 0.84 * curve('b', w) : drains ? 1 - 0.84 * curve('i', w) : 1;
      over.save(); over.globalAlpha = fills ? Math.min(1, w * 6) : drains ? 1 - curve('i', w) : 1; over.translate(a + u / 2, b + u / 2); over.scale(k, k); over.translate(-u / 2, -u / 2); drawCube(over, u, key === this.chosen ? 'chosen' : drains || !cube.empty ? 'full' : 'empty', wider < 0 ? was.role : cube.role, skin, 0, wider > 0 ? curve('b', w) : wider < 0 ? 1 - curve('i', w) : 1); over.restore();
    }
    for (const [key, lit] of this.lit) {
      if (t > lit.to) { this.lit.delete(key); continue; } more ||= !lit.kept || t < lit.from + 0.6; if (t < lit.from) continue; const { x, y } = placeOf(key); const [a, b] = at(x, y); if (outside(a, b) || !this.there(key, t)) continue; const light = this.light(lit, t); if (!light) continue; const put = this.cubeAt({ x, y }); if (!put && this.tileAt({ x, y })) continue;
      over.globalAlpha = light.alpha; const w = u * light.size; over.drawImage(this.leafOf(put ? 'cube-lit' : lit.strong ? 'cube' : 'opened', size), a + (u - w) / 2, b + (u - w) / 2, w, w); this.overWas = true;
    }
    if (this.trail) {
      const { cubes, done, from } = this.trail; const since = t - from; const step = Math.min(0.03, 1.4 / cubes.length); const run = this.quiet ? -1 : ((since - 1.6) % 3.4) / 1.9; more ||= !this.quiet; cubes.forEach(({ x, y }, i) => { const [a, b] = at(x, y); const key = keyOf(x, y); if (outside(a, b) || !this.there(key, t) || this.cubeAt({ x, y }) || this.tileAt({ x, y })) return; const came = this.quiet ? 1 : clamp((since - i * step) / 0.3); if (came <= 0) return; const past = i < done; const near = since > 1.6 && run >= 0 && run <= 1 && past ? Math.max(0, 1 - Math.abs(run * done - i) / 2.6) : 0; const w = u * (0.35 + 0.65 * curve('b', came)) * (past ? 0.86 + near * 0.18 : 0.62); over.globalAlpha = past ? 0.62 + near * 0.38 : 0.7; over.drawImage(this.leafOf(past ? 'cube' : 'opened', size), a + (u - w) / 2, b + (u - w) / 2, w, w); this.overWas = true; }); over.globalAlpha = 1;
    }
    if (this.spot) { const { x, y, from } = this.spot; const [a, b] = at(x, y); if (!outside(a, b) && this.there(keyOf(x, y), t) && !this.puts.has(keyOf(x, y))) { const w = this.quiet ? 1 : clamp((t - from) / 0.36); if (w < 1) more = true; const s = u * (0.2 + 0.8 * curve('b', w)); over.globalAlpha = 1; over.drawImage(this.leafOf('cube', size), a + (u - s) / 2, b + (u - s) / 2, s, s); over.strokeStyle = skin.cube; over.lineWidth = Math.max(1.5, ratio * 1.5); const out = 1.5 * ratio * curve('o', w); over.strokeRect(a - out, b - out, u + 2 * out, u + 2 * out); this.overWas = true; } }
    if (this.stood) { const { x, y } = placeOf(this.stood.key); const [a, b] = at(x, y); const w = clamp((t - this.stood.from) / 0.36); if (!outside(a, b) && this.there(this.stood.key, t) && !this.cubeAt({ x, y })) { const s = u * (this.quiet ? 1 : 0.2 + 0.8 * curve('b', w)); over.globalAlpha = 1; over.drawImage(this.leafOf('opened', size), a + (u - s) / 2, b + (u - s) / 2, s, s); this.overWas = true; } if (w < 1) more = true; }
    over.globalAlpha = 1; for (const eye of this.eyes) {
      const cell = eye.cells[eye.at]; const [a, b] = at(cell.x, cell.y); if (outside(a, b) || !this.there(keyOf(cell.x, cell.y), t) || !this.puts.size || this.clears) continue; const w = clamp((t - eye.since) / 0.26); if (w < 1) more = true; const shut = this.quiet ? 1 : Math.min(1, Math.abs(t - this.blink) / 0.09); if (Math.abs(t - this.blink) < 0.12) more = true;
      const s = this.quiet ? 1 : 0.4 + 0.6 * curve('b', w); over.save(); over.translate(a + u / 2, b + u / 2); over.scale(s, s * Math.max(0.12, shut)); over.drawImage(this.leafOf('cube', size), -u / 2, -u / 2, u, u); over.restore(); this.overWas = true;
    }
    return more;
  }
  /** How open a leaf is and how large. */
  private light(lit: Lit, t: number): { alpha: number; size: number } | null { const u = t - lit.from; const way = (from: number, long: number, a: number, b: number, e: Curve) => a + (b - a) * curve(e, clamp((u - from) / long)); const stays = lit.kept ? Infinity : lit.hold; const alpha = u < 0.36 + stays ? way(0, 0.12, 0, lit.part, 'o') : way(0.36 + stays, 0.7, lit.part, 0, 's'); const size = u < 0.5 + stays ? way(0, 0.36, 0.2, 1, 'b') : way(0.5 + stays, 0.56, 1, 0.3, 'io'); return alpha > 0.004 ? { alpha, size } : null; }
  /** When the eyes close next: the page has to be painted for it. */
  get wink() { return this.blink; }
}
