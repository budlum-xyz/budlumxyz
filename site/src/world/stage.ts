/**
 * The land under the page, and everything one does with it: moving it, coming
 * closer, pressing a cube. What stands on the page says which cubes it needs
 * and where its light is, and both are told to the painter here. Nothing is
 * laid over the land; it makes room.
 */
import { calm, seconds } from '../own/paint.ts';
import type { Kind } from '../own/flower.ts';
import { FAR as END } from '../../../shared/land.ts';
import type { Box, Cube, Land, Live, Place, Source } from '../../../shared/types.ts';
import { inksOf, spritesFor } from '../art/sprites.ts';
import { Camera } from './camera.ts';
import { Follower } from './follower.ts';
import { cellsOf, frameOf, sayFrame, spotKey, type Frame, type Hole } from './frame.ts';
import type { Snake, Reach, World } from './snake.ts';
import { LandPainter, type Guest, type Leaves, type Light, type Mood } from './land.ts';

export type Hit = { place: Place; cube: Cube | null };
/** So much went from here, or came: it is written beside whoever sent or got it. */
export type Sum = { id: number; /** It came: whoever stands here got it. */ came: boolean; place: Place; /** From the corner of its cube, in cubes: to the right and down. */ at: readonly [number, number]; /** How many cubes long it is. */ wide: number; /** How much, as it is written, and of what. */ said: string; token: string; /** When it is seen, in seconds from now, and for how long. */ wait: number; long: number; /** Something else has its place now. */ gone?: boolean };
/** The land everybody sees, or one's own ground. */
export type Which = 'land' | 'own';
/** A game that has the land. Where it is `free` one moves the ground as always, and presses its cubes; otherwise the ground stays, or goes along with the snake. */
export type Play = Guest & { /** Its own time, where it goes on with a game that was left. */ resumes?: number; /** It is told that it comes: `at` is the middle of what is seen then, and `there` says that the face is seen there already. */ arrives?: (at: Place, there: boolean) => void; /** Nothing of it is seen any more: the ground goes back to where it began. */ leads?: boolean; step: (t: number, dt: number, world: World) => void; free?: { /** How large the ground is there, and how small and large one can make it. */ z: number; least: number; most: number; /** It is told what is seen. */ looks: (box: Box) => void; press: (place: Place) => void; flag: (place: Place) => void; /** Where one looked last. */ eye: { x: number; v: number; z: number } | null; keeps: (eye: { x: number; v: number; z: number }) => void } };
/** Before the ground, behind it, or in the room it folds into. */
export type Side = 'front' | 'behind' | 'room';
export type Shown = { frame: Frame | null; /** The cube in the middle. */ at: Place; z: number; /** Whether it is on its way. */ moves: boolean; /** The cube under the pointer, once it rests there. */ over: Hit | null; which: Which; side: Side; ready: boolean; /** Something was found and is listed. */ finds: boolean; /** On a phone the words of a wallet are being written. */ writes: boolean; /** On a phone the land is moved by hand, or leads home: whatever can be pressed makes room for it until it rests. */ gives: boolean; /** What went over the land just now. */ sums: readonly Sum[]; /** The land wakes: what stands on every screen comes after the face. */ wakes: boolean; /** Somebody looks over the land from far away: only the name of the page is still there. */ roams: boolean };
/** Pieces the land is asked for in, and how long nothing has to happen until it rests. */
const PIECE = 48; const REST = 45; const CLICK = { mouse: 5, touch: 10 };
/** So long a finger rests on a cube of a game, in milliseconds, until a flag is meant. */ const LONG = 360;
/** From so far away one looks over the land, and until so near; and how long nobody has to move it until it comes back to its size. */
const FAR = { goes: 0.8, comes: 0.92 }; const LOOKS = 1.5;
type When = (column: number, row: number) => number | null;
type Need = { cells: Map<number, [number, number]>; when?: When };
const EDGES = ['top', 'right', 'bottom', 'left'] as const;

/** The snake is the one the land goes along with. */
const isSnake = (game: Play | null): game is Snake => game !== null && 'runs' in game;

class Stage {
  private painter: LandPainter | null = null; private follower: Follower | null = null; private host: HTMLElement | null = null; private frame = 0; private touched = 0; private quiet = false; private source: Source | null = null; private readonly loaded = new Set<string>(); private readonly mine = new Map<string, Cube>(); private kept: { x: number; v: number; z: number } | null = null; private pointer: { x: number; y: number } | null = null; private resting = 0; private keyOver = ''; private wheel = 0; private readonly held = new Map<number, { x: number; y: number }>(); private gone = false;
  private state: Shown = { frame: null, at: { x: 0, y: 0 }, z: 1, moves: false, over: null, which: 'land', side: 'front', ready: false, finds: false, writes: false, gives: false, sums: [], wakes: false, roams: false }; private readonly watchers = new Set<() => void>(); /** Told when a cube is pressed. */ press: (hit: Hit) => void = () => undefined; /** Somebody moves the land with a finger, or it leads home. */ private led = false; private rested = 0; /** When somebody moved the land last, or came closer or went away. */ private roamed = 0;

  readonly watch = (tell: () => void) => { this.watchers.add(tell); return () => { this.watchers.delete(tell); }; };
  readonly now = () => this.state;
  private say(next: Partial<Shown>) { this.state = { ...this.state, ...next }; for (const tell of this.watchers) tell(); }

  /** `wakes` says that the page begins with the land: then it is seen how it wakes. */
  open(host: HTMLElement, canvas: HTMLCanvasElement, ground: HTMLCanvasElement, wakes = false): () => void {
    this.gone = false; this.quiet = calm(); const painter = new LandPainter(canvas, ground); const follower = new Follower(painter); this.painter = painter; painter.own = new Set(this.mine.keys()); this.follower = follower; this.host = host; painter.quiet = this.quiet; follower.quiet = this.quiet; if (wakes && !this.quiet) this.sleeps(); painter.arrived = (who) => this.arrived(who); painter.changed = (cube) => this.shines(cube, `changed ${cube.address}`, 0.4);
    const sized = () => {
      const style = getComputedStyle(document.documentElement); const [top, right, bottom, left] = EDGES.map((name) => Number.parseFloat(style.getPropertyValue(`--edge-${name}`)) || 0); const frame = frameOf(document.documentElement.clientWidth, window.innerHeight, window.devicePixelRatio, { top, right, bottom, left }); const had = this.state.frame; if (had && had.width === frame.width && had.height === frame.height && had.ratio === frame.ratio && had.x0 === frame.x0 && had.y0 === frame.y0) return;
      sayFrame(frame); const t = seconds(); painter.size(frame, t); this.sizedAt = had ? t : -9; follower.sized(t); follower.home = frame.phone ? { x: 3, y: -8 } : { x: 9, y: -7 }; this.needs.clear(); this.say({ frame, z: painter.camera.z }); if (had) this.sharpens(); this.faceLight(); if (this.game) this.lamp(this.lamps); this.ask(); this.go();
    };
    sized(); void this.dress(); window.addEventListener('resize', sized); const heard = this.hear(host); const shown = () => { this.touched = seconds(); this.go(); }; document.addEventListener('visibilitychange', shown); this.say({ ready: true });
    return () => { this.gone = true; cancelAnimationFrame(this.frame); this.frame = 0; window.removeEventListener('resize', sized); document.removeEventListener('visibilitychange', shown); heard(); this.painter = null; this.follower = null; this.loaded.clear(); };
  }
  /** When the window got another size: what the page needs is then where it belongs at once, and nothing wanders there from where it was. */ private sizedAt = -9;
  /** So large that a cube is a whole number of points: on another page that is another size. */
  private sharp(z: number): number { const { frame } = this.state; const all = frame ? frame.cell * frame.ratio : 1; return Math.max(1, Math.round(z * all)) / all; }
  private sharpens() { const { painter } = this; if (!painter) return; const { x, v, z } = painter.camera.end; if (z === 1 || this.held.size) return; painter.camera.set(x, v, this.sharp(z)); }
  private dresses = false; private wishes = false;
  /** The colours changed. While the ring turns there is always a next one: they are made one after the other, and of those that were wished for meanwhile only the last. */
  async dress() {
    if (!this.host) return; this.follower?.dress(); this.wishes = true; if (this.dresses) return; this.dresses = true;
    try { while (this.wishes) { this.wishes = false; const sprites = await spritesFor(inksOf(), this.game !== null && !isSnake(this.game)); this.painter?.dress(sprites); this.go(); } } catch { window.setTimeout(() => void this.dress(), 1000); } finally { this.dresses = false; }
  }
  /** The ground changes: the face blinks, and the flower waits until it is over. */
  closes() { const { painter } = this; if (!painter || this.quiet || !this.seesFace()) return; const t = seconds(); painter.winks(t, 0.12); this.follower?.waits(t + 0.4); this.go(); }
  private seesFace(): boolean { const { painter } = this; const { frame, which, side } = this.state; if (!painter || !frame || which !== 'land' || side !== 'front' || this.others.size) return false; const [x, y] = painter.cornerOf(0, 0); const far = frame.cell * 6 * painter.camera.z; return x > -far && x < frame.width + far && y > -far && y < frame.height + far; }
  flower(kind: Kind) { this.follower?.be(kind); this.go(); }

  // What the page needs.
  private readonly needs = new Map<string, Need>(); private asked = false; private from: { x: number; y: number; t: number } | null = null;
  /** These cubes have to go for `name`, or none any more. They go from where one pressed, or as `when` says. */
  need(name: string, holes: readonly Hole[] | null, when?: When) { if (holes) this.needs.set(name, { cells: new Map(cellsOf(holes).map((one) => [spotKey(one[0], one[1]), one])), when }); else this.needs.delete(name); if (this.asked) return; this.asked = true; queueMicrotask(() => { this.asked = false; this.make(); }); }
  private make() {
    const { painter } = this; const { frame } = this.state; if (!painter || !frame) return; const all = new Map<number, [number, number, string]>(); const own = new Map<number, When>(); for (const [name, { cells, when }] of this.state.roams ? [] : this.needs) for (const [key, [column, row]] of cells) { all.set(key, [column, row, name]); if (when) own.set(key, when); else own.delete(key); }
    const t = seconds(); this.follower?.looks(t); const fresh = this.from && t - this.from.t < 1.6 ? ([(this.from.x - frame.x0) / frame.cell, (this.from.y - frame.y0) / frame.cell] as const) : null; const first = this.touched === 0 || t - this.sizedAt < 0.2; painter.take(all, first ? -9 : t, first ? null : fresh ?? [frame.columns / 2, frame.mid], (c, r) => own.get(spotKey(c, r))?.(c, r) ?? null); this.touched = t; this.hush(({ place, at, wide }) => { const x = place.x + Math.floor(at[0]); const y = place.y - Math.floor(at[1]); return painter.crowd(x, x + wide, y - 1, y) === Infinity; }); this.go();
  }
  /** Something stands on these cubes: the flower finds another place. */
  keepOff(name: string, holes: readonly Hole[] | null) { this.painter?.keepOff(name, holes && new Set(cellsOf(holes).map(([c, r]) => spotKey(c, r)))); this.follower?.looks(seconds()); this.go(); }
  light(name: string, light: Light | null, long?: number, wait = 0) { this.painter?.light(name, light, seconds() + wait, long); this.go(); }
  /** The light of the face, while it is there. */
  private faceLight(wait = 0) { const { frame } = this.state; if (!frame || this.asleep) return; const k = frame.phone ? 0.7 : 1; this.light('face', !this.others.size && !this.game ? { on: 'land', x: 0, y: -0.5, rx: 15 * k, ry: 11.7 * k, lines: this.shy ? 0.2 : 1, glow: this.shy ? 0.02 : 0.1 } : null, 0.7, wait); }
  private shy = false; /** Nobody has seen the land yet: it wakes when it is there. */ private asleep = false;
  /** The page begins with the land. Whoever does something meanwhile finds everything where it belongs. */
  private sleeps() { this.asleep = true; this.alone('wakes', true); this.say({ wakes: true }); window.clearTimeout(this.waking); this.waking = window.setTimeout(() => this.wake(), 4000); }
  wake() { if (!this.state.wakes) return; window.clearTimeout(this.waking); this.asleep = false; this.painter?.hurries(seconds()); this.say({ wakes: false }); this.alone('wakes', false); this.faceLight(); } private waking = 0;
  /** The page goes through the ground, or into the room. */
  goTo(side: Side) { if (side !== this.state.side) { this.hush(); /** Whoever is behind the ground does not see the flower on it; it comes again when the land lies still. */ this.alone('behind', side === 'behind'); this.painter?.bare(side === 'room', seconds()); this.say({ side, over: null }); this.touched = seconds(); this.go(); } }
  private readonly others = new Map<string, { how: Leaves; to: readonly (readonly [number, number])[] }>();
  /** Something needs the whole ground: everybody goes, and is back once nobody needs it any more. */
  empty(name: string, how: Leaves | null, to: readonly (readonly [number, number])[] = []) { if (how) this.others.set(name, { how, to }); else if (!this.others.delete(name)) return; const last = [...this.others.values()].at(-1); this.painter?.leaves(last?.how ?? null, last?.to ?? [], seconds()); if (how) this.hush(); this.say({ over: null }); this.faceLight(); this.touched = seconds(); this.go(); }
  /** The flower keeps away while something else has the page. */
  alone(name: string, sleeps: boolean) { if (sleeps) this.lonely.add(name); else this.lonely.delete(name); this.follower?.sleep(this.lonely.size > 0, seconds()); this.go(); } private readonly lonely = new Set<string>();
  finds(finds: boolean) { if (finds !== this.state.finds) this.say({ finds }); }
  /** Two of them can be there for a moment, one on its way out: it is over when both are. */
  writes(name: string, on: boolean) { if (on) this.writers.add(name); else this.writers.delete(name); const writes = this.writers.size > 0; if (writes !== this.state.writes) this.say({ writes }); } private readonly writers = new Set<string>();
  /** Whoever closed something is on the land again, also with the keyboard. */
  come() { const { activeElement } = document; if (!activeElement || activeElement === document.body) this.host?.focus({ preventScroll: true }); }
  /** Where the page was pressed last: what opens begins there. */
  pressed(x: number, y: number) { this.from = { x, y, t: seconds() }; }

  // What is known of the land.
  /** Whoever stood there before the network was found stays, and so does everybody while another one tells of the same chain: only when a new one begins they go. */
  source_(source: Source | null) { const before = this.source?.chain ?? null; this.source = source; this.loaded.clear(); if (before !== null && before !== source?.chain && this.painter && this.state.which === 'land') this.painter.put([...this.mine.values()], seconds(), { all: true }); this.ask(); }
  /** The pieces that are seen, and one round them. */
  private ask() {
    const { painter, source } = this; if (!painter || !source || this.state.which !== 'land') return; const box = painter.seen(8); const piece = (v: number) => Math.floor(v / PIECE);
    for (let y = piece(box.low); y <= piece(box.high); y++) for (let x = piece(box.left); x <= piece(box.right); x++) {
      const key = `${x} ${y}`; if (this.loaded.has(key)) continue; this.loaded.add(key); /** Behind the end of the land there is nothing to ask for. */ const part: Box = { left: Math.max(-END, x * PIECE), right: Math.min(END, x * PIECE + PIECE - 1), low: Math.max(-END, y * PIECE), high: Math.min(END, y * PIECE + PIECE - 1) }; if (part.left > part.right || part.low > part.high) continue;
      void source.land(part).then((land) => { this.misses = 0; if (this.source === source) this.add(land); }, () => { this.loaded.delete(key); this.later ||= window.setTimeout(() => { this.later = 0; this.misses += 1; this.ask(); }, 3000 * 2 ** Math.min(4, this.misses)); });
    }
    if (this.loaded.size > 260) { const wide: Box = { left: box.left - PIECE * 3, right: box.right + PIECE * 3, low: box.low - PIECE * 3, high: box.high + PIECE * 3 }; painter.forget(wide); this.loaded.clear(); this.ask(); }
  }
  private add({ cubes }: Land) {
    const { painter } = this; if (!painter || this.state.which !== 'land') return; const t = seconds();
    if (this.asleep && cubes.length) { this.asleep = false; painter.wakes(t); this.faceLight(0.8); window.clearTimeout(this.waking); this.waking = window.setTimeout(() => this.wake(), 1700); } painter.put(cubes, t, { from: { x: 0, y: 0 } }); this.go();
  }
  /** Pieces that did not come are asked for again, each time a little later. */ private later = 0; private misses = 0;
  /** Asked for again: somebody took a place, or a while has gone by. */
  again() { this.loaded.clear(); this.ask(); }
  /** One's own wallets stand on the land even where the network does not know them yet; whoever stands there already is as the network says. */
  keep(cubes: readonly Cube[]) { this.mine.clear(); for (const cube of cubes) this.mine.set(cube.address, cube); const { painter } = this; if (!painter) return; painter.own = new Set(this.mine.keys()); painter.again(); if (this.state.which === 'land') { const unknown = cubes.filter((one) => !painter.find(one.address)); if (unknown.length) painter.put(unknown, seconds()); } this.go(); }
  /** A new wallet stands on its place, and for a moment there is light round it. */
  drop(cube: Cube) { const t = seconds(); this.painter?.put([cube], t, { at_once: true }); this.painter?.wave(cube, t + 0.3); this.shines(cube, 'born', 0.2); this.go(); }
  private shines(cube: Place, name: string, long: number) { this.light(name, { on: 'land', x: cube.x + 0.5, y: -cube.y - 0.5, rx: 9, ry: 7.4, lines: 1, glow: 0.15 }, long); window.setTimeout(() => this.light(name, null), 2400); }

  /** From the land to one's own ground and back: the key turns, and whoever stands there is swept away with it. */
  turn(which: Which, key: readonly [number, number] = [0, 0]) {
    if (which === this.state.which) return; const { painter } = this; this.say({ which, over: null }); if (!painter) return; const { camera } = painter;
    if (which === 'own') { this.kept = camera.end; this.empty('own', 'sweep', [key]); } else { const back = this.kept; this.kept = null; if (back) camera.set(back.x, back.v, back.z); this.empty('own', null); if (this.source) this.ask(); }
  }

  // Going somewhere.
  /** `side` keeps so many cubes free on the right, where something is open. */
  fly(place: Place, { side = 0, z = 1, down = 0 }: { side?: number; z?: number; down?: number } = {}) { const { painter } = this; if (!painter) return; const [x, v] = Camera.of(place); const t = seconds(); if (this.quiet) painter.camera.set(...painter.camera.rest(x + side / 2, v + down), z); else painter.camera.fly(t, x + side / 2, v + down, z); this.say({ over: null }); this.touched = t; this.ask(); this.go(); }
  /** The upper right corner of the four cubes in the middle of the page is this place. */
  centre({ x, y }: Place) { const { painter } = this; if (!painter) return; const t = seconds(); if (this.quiet) painter.camera.set(x, -y, 1); else if (painter.camera.end.x !== x || painter.camera.end.v !== -y || painter.camera.end.z !== 1) painter.camera.fly(t, x, -y, 1); this.say({ over: null }); this.touched = t; this.ask(); this.go(); }
  home() { const { painter } = this; if (!painter) return; const { end } = painter.camera; if (Math.hypot(end.x, end.v) > 4) this.led = true; if (this.quiet) painter.camera.set(0, 0, 1); else painter.camera.fly(seconds(), 0, 0, 1); this.say({ over: null }); this.touched = seconds(); this.go(); }
  closer(by: number) { const { painter } = this; if (!painter) return; this.roamed = seconds(); const z = Math.min(2, Math.max(0.32, painter.camera.end.z * by)); const near = Math.abs(z - 1) < 0.12 ? 1 : z; const { x, v } = painter.camera.end; if (this.quiet) painter.camera.set(x, v, near); else painter.camera.fly(seconds(), x, v, near, { long: 0.36 }); this.ask(); this.go(); }
  wave(place: Place) { this.painter?.wave(place, seconds()); this.go(); }
  /** From far away nobody goes into a wallet: the land comes to its size first. How long that takes, in milliseconds. */
  nears(place: Place, side = 0): number { const { painter } = this; if (!painter || painter.camera.end.z >= 0.96) return 0; this.fly(place, { side }); return this.quiet ? 0 : 430; }
  /** Nobody moves the land any more: it comes back to its size, and what one looks at stays under the pointer. */
  private returns(t: number) { const { painter, pointer } = this; const { frame } = this.state; if (!painter || !frame) return; const [dx, dv] = pointer ? [(pointer.x - frame.cx) / frame.cell, (pointer.y - frame.cy) / frame.cell] : [0, 0]; const { x, v, z } = painter.camera; if (this.quiet) painter.camera.set(...painter.camera.rest(x + dx / z - dx, v + dv / z - dv), 1); else painter.camera.close(t, 1, dx, dv, 0.5 + Math.abs(Math.log(z)) * 0.3); this.touched = t; this.ask(); this.go(); }
  /** Somebody was kept, there on the page: the light of the key falls on the ground, and the face winks. */
  keepsAt(x: number, y: number) { const { frame } = this.state; if (!frame) return; const c = frame.cell; this.light('kept', { on: 'page', x: (x - frame.x0) / c, y: (y - frame.y0) / c, rx: 8.6, ry: 7, lines: 1, glow: 0.14 }, 0.2); window.setTimeout(() => this.light('kept', null, undefined, 0), 700); this.painter?.winks(seconds()); this.go(); }
  lift(place: Place) { this.painter?.lift(place, seconds()); this.go(); }
  /** It is back on its place, unless another one was taken up since. */
  lay(place: Place) { this.painter?.lay(place, seconds()); this.go(); }
  only(names: readonly string[] | null) { this.shy = names !== null; this.painter?.only(names && new Set(names), seconds()); this.faceLight(); this.go(); }
  /** It is the face that says it, so it has to be seen: from far away the land goes there first, and back again when it is over. */
  mood(mood: Mood) {
    const { painter } = this; if (!painter) return; painter.mood(mood, seconds()); this.go(); window.clearTimeout(this.sadly);
    if (mood === 'sad') { this.sadly = window.setTimeout(() => { const { frame, which, side } = this.state; if (!frame || which !== 'land' || side !== 'front' || this.others.size) return; const [x, y] = painter.cornerOf(0, 0); const far = frame.cell * 6 * painter.camera.z; if (x > far && x < frame.width - far && y > far && y < frame.height - far) return; this.left = { ...painter.camera.end }; this.home(); this.led = false; painter.mood('calm', seconds()); painter.mood('sad', seconds() + 0.5); }, 420); return; }
    const { left } = this; this.left = null; const { end } = painter.camera; if (!left || end.x !== 0 || end.v !== 0) return; if (this.quiet) painter.camera.set(left.x, left.v, left.z); else painter.camera.fly(seconds(), left.x, left.v, left.z); this.touched = seconds(); this.ask();
  }
  private sadly = 0; private left: { x: number; v: number; z: number } | null = null;
  mark(place: Place | null) { this.painter?.mark(place, seconds()); this.go(); }
  cornerOf(place: Place): [number, number] { return this.painter?.cornerOf(place.x, place.y) ?? [0, 0]; }
  cubeAt(place: Place) { return this.painter?.cubeAt(place) ?? null; }
  find(address: string) { return this.painter?.find(address) ?? null; }
  seek(who: string) { return this.painter?.seek(who) ?? null; }

  // The game.
  private game: Play | null = null; private held_: () => boolean = () => false; private played = 0; /** Its own time: while it waits for somebody none goes by. */ private clock = 0;
  /** The land is the ground of the game: the flower and whoever moves the land make room for it. `holds` says when it has to wait. */
  play(game: Play, holds: () => boolean, light?: { x: number; y: number }) {
    const { painter } = this; if (!painter) return; this.game = game; this.held_ = holds; this.held.clear(); this.host?.classList.remove('is-held', 'is-stroking'); this.pointer = null; this.led = false; this.hush(); painter.leave(seconds()); const { end } = painter.camera; const there = this.seesFace() && end.x === 0 && end.v === 0 && end.z === 1 && !painter.camera.moving; painter.receives(game, seconds()); this.say({ over: null }); this.alone('game', true); this.faceLight();
    this.lamp(light); this.played = seconds(); this.clock = game.resumes ?? 0; this.led_ = false; if (!isSnake(game)) void this.dress(); if (!game.free) painter.camera.set(0, 0, 1); else { const { free } = game; const { x, v, z: size } = free.eye ?? { x: 0, v: 0, z: free.z }; const z = this.sharp(size); painter.camera.bounds(free?.least, free?.most); if (this.quiet) painter.camera.set(x, v, z); else { /** It begins over the place where it goes on, and only comes closer. */ painter.camera.set(x, v, 1); painter.camera.fly(seconds(), x, v, z, { long: 0.9, e: 'w' }); } } const { x: atX, v: atV } = painter.camera.end; if (!this.quiet) game.arrives?.({ x: Math.round(atX), y: -Math.round(atV) }, there); this.ask(); this.go();
  }
  /** The light a game is played in, in cubes of the page: in the middle of it, or where the game says. */
  lamp(light?: { x: number; y: number }) { const { frame } = this.state; this.lamps = light; if (!frame) return; const k = frame.phone ? 0.7 : 1; this.light('game', { on: 'page', x: light?.x ?? frame.columns / 2, y: light?.y ?? frame.mid, rx: 27 * k, ry: 21 * k, lines: 1, glow: 0.1 }); } private lamps: { x: number; y: number } | undefined;
  /** It is over, and everybody is back; whoever goes on to the land begins where it begins. */
  ends(home: boolean) { const { painter } = this; if (!this.game) return; const { free } = this.game; this.game = null; this.held.clear(); this.host?.classList.remove('is-held'); if (painter) { painter.camera.bounds(); if (free) free.keeps(painter.camera.end); } const far = painter ? Math.hypot(painter.camera.end.x, painter.camera.end.v) : 0; /** The face opens its eyes once one is there. */ painter?.receives(null, seconds(), home ? (far > 4 ? Math.min(1, 0.3 + far * 0.012) : 0.1) : null); this.light('game', null); this.alone('game', false); this.faceLight(); if (painter) { const { x, v } = painter.camera; if (free && !this.quiet) painter.camera.fly(seconds(), x, v, 1, { long: 0.5 }); else painter.camera.set(...painter.camera.rest(x, v), 1); } if (home) { this.home(); this.led = false; } this.touched = seconds(); this.go(); }
  /** Something was done in the game while nothing moved. */
  stir() { this.touched = seconds(); this.go(); }
  /** To a place, so that it is in the middle, as large as it is or as `z` says. */
  shows({ x, y }: Place, z?: number) { const { painter } = this; if (!painter) return; const size = z ?? painter.camera.end.z; if (this.quiet) painter.camera.set(x, -y, size); else painter.camera.fly(seconds(), x, -y, size, { long: 0.5 }); this.go(); }
  /** Whether a place is well inside of the page. */
  sees(place: Place, far = 2): boolean { const { painter } = this; const { frame } = this.state; if (!painter || !frame) return false; const [x, y] = painter.middleOf(place); const room = far * frame.cell; return x > room && x < frame.width - room && y > room + frame.cell * 4 && y < frame.height - room - frame.cell * 4; }
  /** The land goes with the head, which stays in the middle of the page. */
  private plays(t: number) {
    const { game, painter } = this; const { frame } = this.state; if (!game || !painter || !frame) return; const dt = Math.min(0.05, Math.max(0, t - this.played)); this.played = t; const { free } = game; if (free) { free.looks(painter.seen(1)); this.rasters(); } if (this.held_()) return; this.clock += dt; const { columns, rows, mid, phone } = frame; const side = columns / 2 - 1; const sees: Reach = { left: side, right: side, up: mid, down: rows - mid };
    /** What is eaten is where one sees it: not under the name, nor under the search or the key. */ const least = (v: number) => Math.max(4, Math.min(20, v)); const world: World = { wallet: (place) => painter.cubeAt(place), sees, near: { left: least(side - 1), right: least(side - 1), up: least(mid - (phone ? 7 : 5)), down: least(rows - mid - (phone ? 7 : 5)) } }; game.step(this.clock, dt, world);
    if (!isSnake(game)) return; const { camera } = painter; if (game.now === 'waits') { this.eye.x = this.eye.v = 0; camera.set(0, 0, 1); return; } if (game.now === 'falls') { if (game.leads && !this.led_ && !this.quiet) { this.led_ = true; camera.fly(t, 0, 0, 1, { long: 0.8, snap: false }); } return; } this.led_ = false; const { x, y } = game.head; const pull = 7; const [dx, dy] = game.way; const lead = game.speed / pull; const k = 1 - Math.exp(-dt * pull); const point = frame.cell * frame.ratio; const whole = (v: number) => Math.round(v * point) / point;
    this.eye.x += (x + 0.5 + dx * lead - this.eye.x) * k; this.eye.v += (-y - 0.5 - dy * lead - this.eye.v) * k; camera.set(whole(this.eye.x), whole(this.eye.v), 1);
  }
  /** Once nobody moves it the ground lies on whole points of the screen: so every line is sharp, however large it is. */
  private rasters() { const { painter } = this; const { frame } = this.state; if (!painter || !frame || this.held.size || painter.camera.moving) return; const { x, v, z } = painter.camera; const u = frame.cell * frame.ratio * z; if (Math.abs(u - Math.round(u)) > 0.01) return; const whole = (at: number) => Math.round(at * u) / u; const [a, b] = [whole(x), whole(v)]; if (a !== x || b !== v) { painter.camera.set(a, b, z); painter.again(); } }
  /** Where the land is on its way to, finer than the points of the screen. */ private readonly eye = { x: 0, v: 0 };

  // What happens on the network.
  private wondered = -99; /** The ground is on its way to the next game. */ private led_ = false;
  private arrived(who: string) { if (this.painter?.find(who)?.empty) this.again(); }
  /** Something was sent, or a block was made: whatever of it is seen from here. */
  happen({ transfers, producer, turned = [] }: Live, said: (one: Live['transfers'][number]) => string) {
    const { painter } = this; if (!painter || this.game || this.others.size || this.state.side !== 'front' || document.visibilityState === 'hidden') return; const t = seconds(); if (producer) { painter.turn(producer, t); /** Whoever makes blocks is no longer who they were; the network may need a while to say so. */ if (painter.find(producer)?.role === 'person' && t - this.wondered > 60) { this.wondered = t; this.again(); } } /** And whoever has another flower now, stands somewhere else or is new there is asked for at once. */ if (turned.length) this.again(); if (this.quiet) return; let at = t + 0.2;
    for (const one of transfers.slice(0, 2)) { const a = painter.find(one.from); const b = painter.find(one.to); if (a && b && a !== b) { const from = at; at = painter.send(a, b, at, one.to); if (one.nft === null) this.says(a, b, said(one), one.token, from - t, at - t); at += 0.3; } } this.go();
  }
  /** The same way once more, for whoever looks at a transfer. */
  replay(from: Place, to: Place, who: string | null = null) { if (this.quiet) return; this.painter?.send(from, to, seconds() + 0.1, who); this.go(); }
  /** From one place of the page to another, `wait` seconds from now, and the way stays; or none of them any more. Returns when it arrives, in the same seconds. */
  trail(from: null): void; trail(from: Place, to: Place, wait: number): number; trail(from: Place | null, to?: Place, wait = 0): number | void { const { painter } = this; const t = seconds(); if (!painter) return wait; this.go(); if (!from || !to) { painter.trailOff(t); return; } if (this.quiet) { painter.trail(from, to, t - 9); return 0; } return painter.trail(from, to, t + wait) - t; }
  /** Which cube of the land lies at a point of the page. */
  placeAt(px: number, py: number): Place { return this.painter?.at(px, py) ?? { x: 0, y: 0 }; }
  private sum = 0;
  /** What is written over the land makes room at once, for all of the page or for what opens there. */
  private hush(where: (one: Sum) => boolean = () => true) { if (this.state.sums.some((one) => !one.gone && where(one))) this.say({ sums: this.state.sums.map((one) => (where(one) ? { ...one, gone: true } : one)) }); }
  /** What went is written beside whoever sent it, and beside whoever gets it when it is there, as far as there is room. */
  private says(from: Place, to: Place, said: string, token: string, leaves: number, comes: number) {
    const { painter } = this; const phone = this.state.frame?.phone ?? false; if (!painter || painter.camera.end.z !== 1) return; const long = said.length * 0.4 + token.length * 0.36 + 0.4; const wide = Math.ceil(long); const beside = Math.abs(to.x - from.x) > 3; const up = to.y > from.y;
    const room = (place: Place, first: 'up' | 'down', left: number): readonly [number, number] | null => { const rows = first === 'up' ? [-0.92, 1.32] : [1.32, -0.92]; for (const row of rows) for (const column of [left, 1.3, -long - 0.3]) { const a = place.x + Math.floor(column); const high = place.y - Math.floor(row); if (painter.crowd(a, a + wide, high, high) === 0) return [column, row]; } return null; };
    const made: Sum[] = []; const out = phone ? null : room(from, beside || !up ? 'up' : 'down', 1.3); const in_ = phone ? (painter.crowd(to.x - 1, to.x + 1, to.y - 1, to.y - 1) === 0 ? ([0, 1] as const) : null) : room(to, beside || up ? 'up' : 'down', -1); if (out) made.push({ id: (this.sum += 1), came: false, place: from, at: out, wide, said, token, wait: Math.max(0, leaves), long: 1.4 }); if (in_) made.push({ id: (this.sum += 1), came: true, place: to, at: in_, wide: phone ? 1 : wide, said, token, wait: Math.max(0, comes - 0.15), long: 1.9 }); if (!made.length) return;
    this.say({ sums: [...this.state.sums, ...made] }); for (const { id, wait, long } of made) window.setTimeout(() => this.say({ sums: this.state.sums.filter((one) => one.id !== id) }), (wait + long) * 1000);
  }
  /** Told with every picture: for whatever stands on the land and goes along with it. */
  readonly along = (tell: () => void) => { this.goers.add(tell); return () => { this.goers.delete(tell); }; }; private readonly goers = new Set<() => void>();
  /** Where something has room beside a cube, `wide` cubes long: to the right of it, to the left, under it or over it. The flower keeps off it as long as it is there. */
  beside({ x, y }: Place, wide: number): 'right' | 'left' | 'under' | 'over' {
    const { painter, follower } = this; if (!painter) return 'right'; const half = Math.ceil(wide / 2); const hides = (place: Place) => follower?.hidesNow(place) ?? false; const all = [['right', x + 1, x + wide, y - 1, y], ['left', x - wide, x - 1, y - 1, y], ['under', x - half, x + half, y - 2, y - 1], ['over', x - half, x + half, y + 1, y + 2]] as const;
    const [where, ...cubes] = [...all].map((one) => ({ one, many: painter.crowd(one[1], one[2], one[3], one[4], hides) })).sort((a, b) => a.many - b.many)[0].one; painter.keepOff('pointed', painter.under_(...cubes)); return where;
  }
  alone_() { this.painter?.keepOff('pointed', null); }

  // Every picture.
  private naps = 0;
  private go() { if (!this.frame && !this.gone) this.frame = requestAnimationFrame(this.draw); }
  private readonly draw = () => {
    this.frame = 0; const { painter, follower } = this; if (!painter || document.visibilityState === 'hidden') return; const t = seconds(); this.plays(t); if (!this.game && painter.camera.end.z < 1 && !painter.camera.moving && !this.held.size && !follower?.held && t - this.roamed > LOOKS && this.state.side === 'front') this.returns(t);
    if (follower) follower.calms = t - this.touched > REST - 4; const walks = follower?.step(t) ?? false; const fresh = follower?.paint(t, walks) ?? false; const more = painter.draw(t, this.pointer, fresh); this.tell(t); this.rests(t); for (const tell of this.goers) tell(); if (this.host && follower) { const { seen } = follower; const said = seen ? `${Math.round(seen.x)} ${Math.round(seen.y)}` : ''; if (this.host.dataset.flower !== said) this.host.dataset.flower = said; }
    if (more || walks || (this.game && !this.game.rests?.()) || this.held.size || (!this.game && painter.camera.end.z < 1)) this.go(); else if (!this.quiet && t - this.touched < REST) this.frame = requestAnimationFrame(this.draw); else if (!this.quiet) { /** It rests until the face blinks or looks round. */ window.clearTimeout(this.naps); this.naps = window.setTimeout(() => this.go(), Math.max(50, (painter.wakesAt(this.pointer !== null) - t) * 1000)); }
  };
  private readonly said = { x: NaN, y: NaN, z: NaN };
  /** The place in the middle, and how close one is, when either changes. */
  private tell(t: number) {
    const { painter } = this; if (!painter) return; const moves = painter.camera.moving || (this.held.size > 0 && Boolean(this.host?.classList.contains('is-held'))); if (moves !== this.state.moves) this.say({ moves }); const { end } = painter.camera; /** What is left of its way is less than one sees. */ const comes = !this.held.size && Math.hypot(end.x - painter.camera.x, end.v - painter.camera.v) < 0.15; if ((moves && !comes) || this.held.size) this.rested = t;
    const { gives, frame, which, side, roams } = this.state; const far = side === 'front' && !this.game && painter.camera.z < (roams ? FAR.comes : FAR.goes); if (far !== roams) { this.say({ roams: far }); this.alone('roams', far); this.make(); }
    const makes = this.led && Boolean(frame?.phone) && !this.quiet && which === 'land' && side === 'front' && !this.others.size && ((moves && !comes) || (gives && t - this.rested < 0.12)); if (!makes && (!moves || comes) && !this.held.size) this.led = false; if (makes !== gives) this.say({ gives: makes }); const { x, v, z } = painter.camera; const at = { x: Math.round(x), y: -Math.round(v) }; const near = Math.round(z * 100) / 100; if (at.x === this.said.x && at.y === this.said.y && near === this.said.z) return; Object.assign(this.said, at, { z: near }); if (this.host) this.host.dataset.at = `${at.x} ${at.y}`; this.say({ at, z: near }); this.ask();
  }
  /** Whose cube the pointer rests on. */
  private rests(t: number) {
    const { painter, pointer } = this; if (!painter || this.game || this.held.size || painter.camera.moving || !pointer) { if (this.state.over) this.say({ over: null }); this.keyOver = ''; return; } const place = painter.at(pointer.x, pointer.y); const key = `${place.x} ${place.y}`; const cube = painter.taken(place) ? null : painter.cubeAt(place);
    if (key !== this.keyOver) { this.keyOver = key; this.resting = t; if (this.state.over) this.say({ over: null }); return; } if (!this.state.over && cube && t - this.resting > 0.09) this.say({ over: { place, cube } });
  }

  // Hands.
  private hear(host: HTMLElement): () => void {
    let from: { x: number; y: number; far: boolean; kind: string } | null = null; let trail: { x: number; y: number; t: number }[] = []; let pinch: { far: number; z: number } | null = null; let pinched = false; /** When a finger has rested long enough. */ let rests = 0; /** The finger that lies on the flower. */ let strokes: { id: number; far: number; x: number; y: number } | null = null; const land = () => this.painter; const inside = (target: EventTarget | null) => target instanceof Node && host.contains(target);
    const spread = () => { const [a, b] = [...this.held.values()]; return { far: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const down = (event: PointerEvent) => {
      const painter = land(); if (!painter || (this.game && !this.game.free) || (event.pointerType === 'mouse' && event.button !== 0)) return; window.clearTimeout(rests); /** Whoever only leaves the menu or the search presses nothing. */ if (this.game && this.held_()) return; host.setPointerCapture(event.pointerId); this.touched = seconds(); this.say({ over: null });
      /** The first finger is alone, whoever let go somewhere else before. */ if (event.isPrimary) { this.held.clear(); pinch = null; pinched = false; }
      // Whoever lays a hand on the flower strokes it: the land stays where it is.
      if (!this.held.size && !strokes && this.follower?.over(event.clientX, event.clientY, seconds(), event.pointerType === 'touch')) { strokes = { id: event.pointerId, far: 0, x: event.clientX, y: event.clientY }; this.follower.stroke(event.clientX, event.clientY, seconds()); host.classList.add('is-stroking'); this.go(); return; }
      this.held.set(event.pointerId, { x: event.clientX, y: event.clientY }); this.roamed = seconds(); /** A land that flies stops under the hand; a game that comes closer still gets there. */ if (!this.game) { const { x, v, z } = painter.camera; painter.camera.set(x, v, z); }
      if (this.held.size >= 2) { pinch = { far: spread().far, z: painter.camera.z }; from = null; } else { from = { x: event.clientX, y: event.clientY, far: false, kind: event.pointerType }; trail = [{ x: event.clientX, y: event.clientY, t: seconds() }]; /** A finger that rests on a cube puts a flag there. */ if (this.game?.free && event.pointerType !== 'mouse') { const [x, y] = [event.clientX, event.clientY]; rests = window.setTimeout(() => { if (!from || from.far || !this.game?.free) return; from = null; this.game.free.flag(painter.at(x, y)); try { navigator.vibrate?.(12); } catch { /* It is only not felt. */ } this.go(); }, LONG); } } this.go();
    };
    const move = (event: PointerEvent) => {
      /** It let go where nobody saw it. */ if (!event.buttons && (this.held.has(event.pointerId) || strokes?.id === event.pointerId)) up(event);
      const painter = land(); const { frame } = this.state; if (!painter || !frame || (this.game && !this.game.free)) return; this.touched = seconds(); if (strokes?.id === event.pointerId) { strokes.far += Math.hypot(event.clientX - strokes.x, event.clientY - strokes.y); strokes.x = event.clientX; strokes.y = event.clientY; this.follower?.stroke(event.clientX, event.clientY, seconds()); if (event.pointerType !== 'touch') this.pointer = { x: event.clientX, y: event.clientY }; this.go(); return; } const had = this.held.get(event.pointerId);
      if (!had) { if (event.pointerType === 'touch') return; this.pointer = { x: event.clientX, y: event.clientY }; this.follower?.move(event.clientX, event.clientY, seconds()); if (!this.quiet) painter.touch(event.clientX, event.clientY, seconds()); this.go(); return; }
      const [dx, dy] = [event.clientX - had.x, event.clientY - had.y]; had.x = event.clientX; had.y = event.clientY; this.roamed = seconds(); const u = frame.cell * painter.camera.z;
      if (pinch && this.held.size >= 2) { const now = spread(); painter.swells(seconds()); painter.camera.zoom((pinch.z * now.far) / Math.max(1, pinch.far), (now.x - frame.cx) / frame.cell, (now.y - frame.cy) / frame.cell); painter.camera.set(painter.camera.x - dx / u / 2, painter.camera.v - dy / u / 2); this.go(); return; }
      if (!from) return; if (!from.far) { if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < CLICK[from.kind === 'touch' ? 'touch' : 'mouse']) return; from.far = true; this.led = !this.game; window.clearTimeout(rests); host.classList.add('is-held'); painter.camera.set(painter.camera.x - (event.clientX - from.x) / u, painter.camera.v - (event.clientY - from.y) / u); } else painter.camera.set(painter.camera.x - dx / u, painter.camera.v - dy / u);
      trail.push({ x: event.clientX, y: event.clientY, t: seconds() }); if (trail.length > 12) trail.shift(); if (event.pointerType !== 'touch') this.pointer = { x: event.clientX, y: event.clientY }; this.go();
    };
    const up = (event: PointerEvent) => {
      window.clearTimeout(rests);       if (strokes?.id === event.pointerId) { const { far } = strokes; strokes = null; host.classList.remove('is-stroking'); const t = seconds(); this.follower?.lets(t, far < 12 && event.type === 'pointerup'); this.roamed = t; this.touched = t; this.go(); return; } const painter = land(); const { frame } = this.state; if (!this.held.delete(event.pointerId) || !painter || !frame) return; host.classList.remove('is-held'); const t = seconds(); /** After two fingers: those that are still there go on, also a single one, and when all are gone the land settles. */ if (pinch || pinched) { const [last] = this.held.values(); pinch = this.held.size > 1 ? { far: spread().far, z: painter.camera.z } : null; pinched = last !== undefined; from = last && !pinch ? { ...last, far: true, kind: event.pointerType } : null; if (from) { this.led = !this.game; host.classList.add('is-held'); } if (!last) this.settle(); this.go(); return; }
      if (from?.far) { const last = trail.at(-1); const first = trail.find((one) => t - one.t < 0.09) ?? last; const dt = last && first ? last.t - first.t : 0; const u = frame.cell * painter.camera.z; const held = !last || t - last.t > 0.08 || dt < 0.008; const [vx, vy] = held || !last || !first ? [0, 0] : [-(last.x - first.x) / dt / u, -(last.y - first.y) / dt / u]; if (this.quiet) { const [x, v] = painter.camera.z === 1 ? painter.camera.rest(painter.camera.x, painter.camera.v) : [painter.camera.x, painter.camera.v]; painter.camera.set(x, v); } else painter.camera.glide(t, vx, vy); from = null; this.go(); return; }
      if (from && event.type === 'pointerup') { from = null; if (event.pointerType === 'touch') this.follower?.move(event.clientX, event.clientY, t); const place = painter.at(event.clientX, event.clientY); if (this.game) { this.game.free?.press(place); this.go(); return; } if (!this.quiet) painter.wave(place, t); this.pressed(event.clientX, event.clientY); this.press({ place, cube: painter.cubeAt(place) }); } from = null; this.go();
    };
    const roll = (event: WheelEvent) => {
      const painter = land(); const { frame } = this.state; if (!painter || !frame) return; event.preventDefault(); if (this.game && !this.game.free) return; this.touched = seconds(); this.roamed = seconds(); this.keyOver = ''; if (this.state.over) this.say({ over: null }); const step = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? frame.height : 1; const u = frame.cell * painter.camera.z;
      if (event.ctrlKey || event.metaKey) { painter.swells(seconds()); painter.camera.zoom(painter.camera.z * Math.exp(-event.deltaY * step * 0.0055), (event.clientX - frame.cx) / frame.cell, (event.clientY - frame.cy) / frame.cell); } else { const [dx, dy] = event.shiftKey && !event.deltaX ? [event.deltaY, 0] : [event.deltaX, event.deltaY]; painter.camera.set(painter.camera.x + (dx * step) / u, painter.camera.v + (dy * step) / u); }
      window.clearTimeout(this.wheel); this.wheel = window.setTimeout(() => this.settle(), 130); this.go();
    };
    /** The other button puts a flag on a cube of a game; a finger has done that already. */ const other = (event: MouseEvent) => { const painter = land(); if (!painter || !this.game?.free) return; event.preventDefault(); if ((event as PointerEvent).pointerType !== 'touch' && !this.held_()) this.game.free.flag(painter.at(event.clientX, event.clientY)); this.go(); };
    const out = (event: PointerEvent) => { if (event.relatedTarget && inside(event.relatedTarget)) return; if (!this.held.size) { this.pointer = null; if (this.state.over) this.say({ over: null }); land()?.leave(seconds()); this.go(); } };
    const key = (event: KeyboardEvent) => {
      const painter = land(); if (!painter || this.game || event.target !== host || event.altKey || event.ctrlKey || event.metaKey) return; const far = event.shiftKey ? 8 : 2; const way = ({ ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, -far], ArrowDown: [0, far] } as Record<string, [number, number]>)[event.key]; const { x, v } = painter.camera.end; this.touched = seconds(); this.roamed = seconds();
      if (way) { event.preventDefault(); if (this.quiet) { painter.camera.set(...painter.camera.rest(x + way[0], v + way[1])); } else painter.camera.fly(seconds(), x + way[0], v + way[1], painter.camera.end.z, { long: 0.22, e: 'o' }); this.go(); } else if (event.key === '+' || event.key === '=') this.closer(1.35); else if (event.key === '-') this.closer(1 / 1.35); else if (event.key === 'Home') this.home();
      else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); const place = { x: Math.round(x), y: -Math.round(v) - 1 }; const box = painter.seen(); let best: Place = place; let least = Infinity; for (let y = box.low; y <= box.high; y++) for (let a = box.left; a <= box.right; a++) { const d = Math.hypot(a - place.x, y - place.y); if (d < least && painter.cubeAt({ x: a, y })) { least = d; best = { x: a, y }; } } this.pressed(...painter.middleOf(best)); this.press({ place: best, cube: painter.cubeAt(best) }); }
    };
    const enter = (event: PointerEvent) => { if (!inside(event.target) && event.pointerType !== 'touch') { this.pointer = null; this.keyOver = ''; if (this.state.over) this.say({ over: null }); this.follower?.move(event.clientX, event.clientY, seconds()); land()?.leave(seconds()); this.touched = seconds(); this.go(); } };
    host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up); host.addEventListener('pointerleave', out); host.addEventListener('wheel', roll, { passive: false }); host.addEventListener('keydown', key); host.addEventListener('contextmenu', other); window.addEventListener('pointermove', enter, { passive: true });
    return () => { host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move); host.removeEventListener('pointerup', up); host.removeEventListener('pointercancel', up); host.removeEventListener('pointerleave', out); host.removeEventListener('wheel', roll); host.removeEventListener('keydown', key); host.removeEventListener('contextmenu', other); window.clearTimeout(rests); window.removeEventListener('pointermove', enter); window.clearTimeout(this.wheel); this.held.clear(); };
  }
  /** After the hands: back onto the lines, and to whole points where it is closer or further. */
  private settle() {
    const { painter } = this; const { frame } = this.state; if (!painter || !frame) return; const { x, v, z } = painter.camera; const near = Math.abs(z - 1) < 0.08 ? 1 : this.sharp(z); if (this.quiet) { painter.camera.set(...(near === 1 ? painter.camera.rest(x, v) : [x, v] as [number, number]), near); } else painter.camera.fly(seconds(), x, v, near, { long: 0.26, e: 'o' }); this.touched = seconds(); this.go();
  }
}
export const stage = new Stage();
