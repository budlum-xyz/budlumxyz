/**
 * The land under the page, and everything one does with it: moving it, coming
 * closer, pressing a cube. What stands on the page says which cubes it needs
 * with `data-hole`, in cubes of the page or with nothing at all, and then they
 * are counted here. Nothing is laid over the land; it makes room.
 */
import { calm, seconds } from '../own/paint.ts';
import { readHoles, steps, type Hole } from '../own/ground.ts';
import type { Kind } from '../own/flower.ts';
import { EYES, keyOf } from '../../../shared/land.ts';
import type { Box, Cube, Land, Live, Place, Source, Tile } from '../../../shared/types.ts';
import { Camera } from './camera.ts';
import { Follower } from './follower.ts';
import { frameOf, sayFrame, type Frame } from './frame.ts';
import { Painter, type Mark } from './painter.ts';

export type Hit = { place: Place; cube: Cube | null; tile: Tile | null };
export type Which = 'land' | 'own';
export type Shown = { frame: Frame | null; /** The cube in the middle. */ at: Place; z: number; /** Whether it is on its way. */ moves: boolean; /** The cube under the pointer, once it rests there. */ over: Hit | null; /** Where the pointer is, whoever stands there. */ point: Place | null; which: Which; ready: boolean };
/** Pieces the land is asked for in, and how long nothing has to happen until it rests. */
const PIECE = 48; const REST = 45; const CLICK = { mouse: 5, touch: 10 };

class Stage {
  private painter: Painter | null = null; private follower: Follower | null = null; private host: HTMLElement | null = null; private frame = 0; private touched = 0; private quiet = false; private source: Source | null = null; private readonly loaded = new Set<string>(); private readonly mine = new Map<string, Cube>(); private kept: { x: number; v: number; z: number } | null = null; private own: { cubes: readonly Cube[]; tiles: readonly Tile[] } = { cubes: [], tiles: [] }; private pointer: { x: number; y: number } | null = null; private resting = 0; private keyOver = ''; private wheel = 0; private readonly held = new Map<number, { x: number; y: number }>(); private gone = false;
  private state: Shown = { frame: null, at: { x: 0, y: 0 }, z: 1, moves: false, over: null, point: null, which: 'land', ready: false }; private readonly watchers = new Set<() => void>(); /** Told when a cube is pressed. */ press: (hit: Hit) => void = () => undefined; /** Told when somebody moves the land by hand. */ hand: () => void = () => undefined; private pictures: Record<string, Mark> = {};

  readonly watch = (tell: () => void) => { this.watchers.add(tell); return () => { this.watchers.delete(tell); }; };
  readonly now = () => this.state;
  private say(next: Partial<Shown>) { this.state = { ...this.state, ...next }; for (const tell of this.watchers) tell(); }

  open(host: HTMLElement, low: HTMLCanvasElement, high: HTMLCanvasElement, flower: HTMLCanvasElement): () => void {
    this.gone = false; this.quiet = calm(); const painter = new Painter(low, high); const follower = new Follower(flower, painter); this.painter = painter; this.follower = follower; this.host = host; painter.quiet = this.quiet; follower.quiet = this.quiet; painter.paintMarks(this.pictures); painter.look(EYES);
    const sized = () => { const style = getComputedStyle(document.documentElement); const edge = (name: string) => Number.parseFloat(style.getPropertyValue(`--edge-${name}`)) || 0; const frame = frameOf(document.documentElement.clientWidth, window.innerHeight, window.devicePixelRatio, { top: edge('top'), right: edge('right'), bottom: edge('bottom'), left: edge('left') }); const had = this.state.frame; if (had && had.width === frame.width && had.height === frame.height && had.ratio === frame.ratio && had.x0 === frame.x0 && had.y0 === frame.y0) return; sayFrame(frame); painter.size(frame); follower.home = frame.phone ? { x: 4, y: -9 } : { x: 9, y: -6 }; this.say({ frame, z: painter.camera.z }); this.read(); this.ask(); this.go(); };
    sized(); this.dress(); const watched = new MutationObserver(() => this.soon()); watched.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-hole', 'hidden', 'open'] }); window.addEventListener('resize', sized); void document.fonts?.ready.then(() => this.soon());
    const heard = this.hear(host); const shown = () => { this.touched = seconds(); /* What happened while nobody looked is asked for again. */ if (document.visibilityState === 'visible') { this.loaded.clear(); this.ask(); } this.go(); }; document.addEventListener('visibilitychange', shown); if (this.own.cubes.length && this.state.which === 'own') painter.put(this.own.cubes, this.own.tiles, seconds(), { all: true }); this.say({ ready: true });
    return () => { this.gone = true; cancelAnimationFrame(this.frame); this.frame = 0; watched.disconnect(); window.removeEventListener('resize', sized); document.removeEventListener('visibilitychange', shown); heard(); this.painter = null; this.follower = null; this.loaded.clear(); };
  }
  /** The colours changed. */
  dress() { if (!this.host || !this.painter) return; this.painter.dress(this.host); this.follower?.dress(this.host); this.go(); }
  marks(marks: Record<string, Mark>) { this.pictures = marks; this.painter?.paintMarks(marks); this.go(); }
  flower(kind: Kind) { this.follower?.be(kind); this.go(); }

  // The places of the page.
  private asked = 0; private key = ''; private taken: readonly Hole[] = [];
  /** Which cubes the page needs now: for whatever is painted in the land's stead. */
  places() { return this.taken; }
  /** Something else is painted where the land is. */
  hide(hidden: boolean) { this.host?.classList.toggle('is-hidden', hidden); if (!hidden) this.go(); }
  /** Whoever closed something is on the land again, also with the keyboard. */
  come() { const { activeElement } = document; if (!activeElement || activeElement === document.body) this.host?.focus({ preventScroll: true }); }
  soon() { if (!this.asked) this.asked = requestAnimationFrame(() => { this.asked = 0; this.read(); }); }
  private read() {
    const { painter } = this; const { frame } = this.state; if (!painter || !frame || !this.host) return; const found: Hole[] = [];
    for (const one of document.querySelectorAll<HTMLElement>('[data-hole]')) {
      if (one.closest('[hidden], .is-going')) continue; const said = one.dataset.hole; if (said) { found.push(...readHoles(said)); continue; } const at = one.getBoundingClientRect(); if (!at.width || !at.height) continue; const near = (v: number) => Math.round(v * 20) / 20;
      const [a, b, c, d] = [(at.left - frame.x0) / frame.cell, (at.top - frame.y0) / frame.cell, (at.right - frame.x0) / frame.cell, (at.bottom - frame.y0) / frame.cell].map(near); found.push([Math.floor(a), Math.floor(b), Math.ceil(c) - Math.floor(a), Math.ceil(d) - Math.floor(b)]);
    }
    const all = [...found, ...steps(found.filter((one) => one.every(Number.isInteger)), frame.columns, frame.rows)]; const key = JSON.stringify(all); if (key === this.key && this.held.size === 0) return; this.key = key; this.taken = all; painter.take(all, seconds()); this.touched = seconds(); this.go();
  }

  // What is known of the land.
  from(source: Source | null) { this.source = source; this.loaded.clear(); if (this.painter && this.state.which === 'land') this.painter.put([...this.mine.values()], [], seconds(), { all: true }); this.ask(); }
  /** The pieces that are seen, and one round them. */
  private ask() {
    const { painter, source } = this; if (!painter || !source || this.state.which !== 'land') return; const box = painter.seen(8); const piece = (v: number) => Math.floor(v / PIECE);
    for (let y = piece(box.low); y <= piece(box.high); y++) for (let x = piece(box.left); x <= piece(box.right); x++) {
      const key = `${x} ${y}`; if (this.loaded.has(key)) continue; this.loaded.add(key); const part: Box = { left: x * PIECE, right: x * PIECE + PIECE - 1, low: y * PIECE, high: y * PIECE + PIECE - 1 };
      void source.land(part).then((land) => { if (this.source === source) this.add(land); }, () => { this.loaded.delete(key); });
    }
    if (this.loaded.size > 260) { const wide: Box = { left: box.left - PIECE * 3, right: box.right + PIECE * 3, low: box.low - PIECE * 3, high: box.high + PIECE * 3 }; painter.forget(wide); this.loaded.clear(); this.ask(); }
  }
  private add({ cubes, tiles }: Land) { if (this.painter && this.state.which === 'land') { this.painter.put(cubes, tiles, seconds()); this.go(); } }
  /** Asked for again: somebody took a place, or a while has gone by. */
  again() { this.loaded.clear(); this.ask(); }
  /** One's own wallets stand on the land even where the network does not know them yet. */
  keep(cubes: readonly Cube[]) { this.mine.clear(); for (const cube of cubes) this.mine.set(cube.address, cube); if (this.painter && this.state.which === 'land' && cubes.length) { this.painter.put(cubes, [], seconds()); this.go(); } }
  /** One wallet comes down on its place. */
  drop(cube: Cube) { const t = seconds(); this.painter?.put([cube], [], t); this.painter?.wave(cube, t + 0.14); this.go(); }

  /** From the land to one's own place and back: whoever stands there goes, and the others come, beginning at the key. The ground stays where it is. */
  turn(which: Which, cubes: readonly Cube[] = [], tiles: readonly Tile[] = []) {
    const { painter } = this; this.own = { cubes, tiles }; if (!painter) { this.say({ which }); return; } const t = seconds(); const { camera } = painter; const box = painter.seen(); const key: Place = { x: Math.round(camera.end.x) - 1, y: box.low + 2 };
    if (which === this.state.which) { if (which === 'own') { painter.put(cubes, tiles, t, { all: true }); this.go(); } return; }
    painter.choose(null); if (which === 'own') { this.kept = camera.end; painter.put([], [], t, { all: true, from: key }); this.move(0, 0, 1); this.say({ which, over: null }); painter.look([]); window.setTimeout(() => { if (this.state.which === 'own') { painter.put(this.own.cubes, this.own.tiles, seconds(), { all: true, from: { x: 0, y: -14 } }); this.go(); } }, this.quiet ? 0 : 340); }
    else { painter.put([], [], t, { all: true, from: key }); const back = this.kept ?? { x: 0, v: camera.half, z: 1 }; this.kept = null; this.move(back.x, back.v, back.z); this.say({ which, over: null }); painter.look(EYES); this.loaded.clear(); window.setTimeout(() => { if (this.state.which === 'land') { this.painter?.put([...this.mine.values()], [], seconds()); this.ask(); } }, this.quiet ? 0 : 260); }
    this.tell(); this.go();
  }
  /** Elsewhere at once, without anybody seeing it: the empty ground is the same everywhere, only the cubes that are going have to come along. */
  private move(x: number, v: number, z: number) { const { painter } = this; if (!painter) return; const { camera } = painter; const [a, b] = camera.rest(x, v); painter.shift(a - Math.round(camera.x), b - camera.half - (Math.round(camera.v - camera.half))); camera.set(a, b, z); painter.again(); }

  // Going somewhere.
  /** `side` keeps so many cubes free on the right, where something is open. */
  fly(place: Place, { side = 0, z = 1, down = 0 }: { side?: number; z?: number; down?: number } = {}) { const { painter } = this; if (!painter) return; const [x, v] = Camera.of(place); const t = seconds(); if (this.quiet) painter.camera.set(...painter.camera.rest(x + side / 2, v + down), z); else painter.camera.fly(t, x + side / 2, v + down, z); this.say({ over: null }); this.touched = t; this.ask(); this.go(); }
  home() { const { painter } = this; if (!painter) return; const { half } = painter.camera; if (this.quiet) painter.camera.set(0, half, 1); else painter.camera.fly(seconds(), 0, half, 1); this.say({ over: null }); this.touched = seconds(); this.go(); }
  /** So that all of these are seen. */
  frameAll(places: readonly Place[], { side = 0, room = 5, rows, down = 0 }: { side?: number; room?: number; /** Where only so many rows are free, and how far above the middle they lie. */ rows?: number; down?: number } = {}) { const { frame } = this.state; if (!frame || !places.length) return; const xs = places.map((one) => one.x); const ys = places.map((one) => one.y); const [w, h] = [Math.max(...xs) - Math.min(...xs) + 1 + room * 2, Math.max(...ys) - Math.min(...ys) + 1 + room * 2]; const z = Math.min(1, (frame.columns - side) / w, (rows ?? frame.rows - 6) / h); this.fly({ x: Math.round((Math.max(...xs) + Math.min(...xs)) / 2), y: Math.round((Math.max(...ys) + Math.min(...ys)) / 2) }, { side: side / z, down: down / z, z: Math.round(frame.px * z) / frame.px }); }
  choose(place: Place | null) { this.painter?.choose(place); this.go(); }
  closer(by: number) { const { painter } = this; if (!painter) return; const z = Math.min(2, Math.max(0.34, painter.camera.end.z * by)); const near = Math.abs(z - 1) < 0.12 ? 1 : z; const { x, v } = painter.camera.end; if (this.quiet) painter.camera.set(x, v, near); else painter.camera.fly(seconds(), x, v, near, { long: 0.36 }); this.ask(); this.go(); }
  wave(place: Place) { this.painter?.wave(place, seconds()); this.go(); }
  light(place: Place, wait = 0, hold = 0.3, strong = false) { this.painter?.bloom(place.x, place.y, seconds() + wait, 1, hold, true, strong); this.go(); }
  /** Something was sent, or a block was made. */
  happen({ transfers, producer, turned = [] }: Live) { const { painter } = this; if (!painter || this.state.which !== 'land' || document.visibilityState === 'hidden') return; const t = seconds(); if (producer) painter.spin(producer, t); transfers.forEach(({ from, to }, i) => painter.run(from, to, t + 0.2 + i * 0.35)); this.renew([...turned, ...transfers.flatMap(({ from, to }) => [from, to])]); this.go(); }
  /** Whoever sent or got something may be empty now, or no longer, and some have another flower: asked for once the light has arrived. */
  private renew(all: readonly string[]) { const { source, painter } = this; const who = [...new Set(all)].filter((one) => painter?.placeOf(one)).slice(0, 200); if (!source || !who.length) return; window.setTimeout(() => { source.cubes(who).then((cubes) => { if (this.source !== source || !this.painter || this.state.which !== 'land') return; this.painter.put(cubes, [], seconds()); this.go(); }, () => undefined); }, this.quiet ? 0 : 1500); }
  /** An empty cube is looked at, or none. */
  mark(place: Place | null) { this.painter?.mark(place, seconds()); this.go(); }
  lead(places: readonly Place[] | null, done = 0) { this.painter?.lead(places, done, seconds()); this.go(); }
  cornerOf(place: Place): [number, number] { return this.painter?.cornerOf(place.x, place.y) ?? [0, 0]; }
  /** Everybody steps aside but for these; `null` brings them back. */
  clear(keep: readonly string[] | null) { const asked = this.wish !== undefined; this.wish = keep; if (!asked) queueMicrotask(() => { const wish = this.wish ?? null; this.wish = undefined; this.painter?.clear(wish, seconds()); this.go(); }); }
  /** What was said last counts: one place lets go in the same moment in which the next one asks. */ private wish: readonly string[] | null | undefined;
  cubeAt(place: Place) { return this.painter?.cubeAt(place) ?? null; }
  free(place: Place) { return this.painter ? !this.painter.cubeAt(place) && !this.painter.tileAt(place) : true; }

  // Every picture.
  private go() { if (!this.frame && !this.gone) this.frame = requestAnimationFrame(this.draw); }
  private readonly draw = () => {
    this.frame = 0; const { painter, follower } = this; if (!painter || document.visibilityState === 'hidden') return; const t = seconds(); const walks = follower?.step(t) ?? false; const more = painter.draw(t, this.pointer); follower?.paint(t, walks || painter.camera.moving || this.held.size > 0); this.tell(); this.rests(t);
    const wink = painter.wink - t; if (more || walks || this.held.size) this.go(); else if (!this.quiet && t - this.touched < REST) this.frame = requestAnimationFrame(this.draw); else if (!this.quiet && wink > 0) window.setTimeout(() => this.go(), 1000);
  };
  private readonly said = { x: NaN, y: NaN, z: NaN };
  /** The place in the middle, and how close one is, when either changes. */
  private tell() { const { painter } = this; if (!painter) return; const moves = painter.camera.moving || (this.held.size > 0 && Boolean(this.host?.classList.contains('is-held'))); if (moves !== this.state.moves) this.say({ moves }); const { x, v, z } = painter.camera; const at = { x: Math.round(x), y: -Math.round(v - painter.camera.half) }; const near = Math.round(z * 100) / 100; if (at.x === this.said.x && at.y === this.said.y && near === this.said.z) return; Object.assign(this.said, at, { z: near }); this.say({ at, z: near }); this.ask(); }
  /** Whose cube the pointer rests on. */
  private rests(t: number) {
    const { painter, pointer } = this; if (!painter || this.held.size || painter.camera.moving || !pointer) { if (this.state.over || this.state.point) this.say({ over: null, point: null }); this.keyOver = ''; return; } const place = painter.at(pointer.x, pointer.y); const key = `${place.x} ${place.y}`; const cube = painter.cubeAt(place); const tile = cube ? null : painter.tileAt(place);
    if (key !== this.keyOver) { this.keyOver = key; this.resting = t; const had = this.state.over; this.say({ point: place, over: had && had.place.x === place.x && had.place.y === place.y ? had : null }); return; } if (!this.state.over && (cube || tile) && t - this.resting > 0.09) this.say({ over: { place, cube, tile } });
  }

  // Hands.
  private hear(host: HTMLElement): () => void {
    let from: { x: number; y: number; far: boolean; kind: string } | null = null; let trail: { x: number; y: number; t: number }[] = []; let pinch: { far: number; z: number } | null = null; const land = () => this.painter; const inside = (target: EventTarget | null) => target instanceof Node && host.contains(target);
    const spread = () => { const [a, b] = [...this.held.values()]; return { far: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const down = (event: PointerEvent) => {
      const painter = land(); if (!painter || (event.pointerType === 'mouse' && event.button !== 0)) return; host.setPointerCapture(event.pointerId); this.held.set(event.pointerId, { x: event.clientX, y: event.clientY }); this.touched = seconds(); this.say({ over: null }); const { x, v, z } = painter.camera; painter.camera.set(x, v, z);
      if (this.held.size === 2) { pinch = { far: spread().far, z: painter.camera.z }; from = null; } else { from = { x: event.clientX, y: event.clientY, far: false, kind: event.pointerType }; trail = [{ x: event.clientX, y: event.clientY, t: seconds() }]; } this.go();
    };
    const move = (event: PointerEvent) => {
      const painter = land(); const { frame } = this.state; if (!painter || !frame) return; this.touched = seconds(); const had = this.held.get(event.pointerId);
      if (!had) { if (event.pointerType === 'touch') return; this.pointer = { x: event.clientX, y: event.clientY }; this.follower?.move(event.clientX, event.clientY, seconds()); if (!this.quiet) painter.touch(event.clientX, event.clientY, seconds()); this.go(); return; }
      const [dx, dy] = [event.clientX - had.x, event.clientY - had.y]; had.x = event.clientX; had.y = event.clientY; const u = frame.cell * painter.camera.z;
      if (pinch && this.held.size >= 2) { const now = spread(); painter.camera.zoom((pinch.z * now.far) / Math.max(1, pinch.far), (now.x - frame.cx) / frame.cell, (now.y - frame.cy) / frame.cell); painter.camera.set(painter.camera.x - dx / u / 2, painter.camera.v - dy / u / 2); painter.moved(seconds()); this.go(); return; }
      if (!from) return; if (!from.far) { if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < CLICK[from.kind === 'touch' ? 'touch' : 'mouse']) return; from.far = true; this.hand(); host.classList.add('is-held'); painter.camera.set(painter.camera.x - (event.clientX - from.x) / u, painter.camera.v - (event.clientY - from.y) / u); } else painter.camera.set(painter.camera.x - dx / u, painter.camera.v - dy / u);
      trail.push({ x: event.clientX, y: event.clientY, t: seconds() }); if (trail.length > 12) trail.shift(); if (event.pointerType !== 'touch') this.pointer = { x: event.clientX, y: event.clientY }; painter.moved(seconds()); this.go();
    };
    const up = (event: PointerEvent) => {
      const painter = land(); const { frame } = this.state; if (!this.held.delete(event.pointerId) || !painter || !frame) return; host.classList.remove('is-held'); const t = seconds(); if (pinch) { if (this.held.size < 2) { pinch = null; this.settle(); } return; }
      if (from?.far) { const last = trail.at(-1); const first = trail.find((one) => t - one.t < 0.09) ?? last; const dt = last && first ? last.t - first.t : 0; const u = frame.cell * painter.camera.z; const held = !last || t - last.t > 0.08 || dt < 0.008; const [vx, vy] = held || !last || !first ? [0, 0] : [-(last.x - first.x) / dt / u, -(last.y - first.y) / dt / u]; if (this.quiet) { const [x, v] = painter.camera.z === 1 ? painter.camera.rest(painter.camera.x, painter.camera.v) : [painter.camera.x, painter.camera.v]; painter.camera.set(x, v); painter.moved(t); } else painter.camera.glide(t, vx, vy); from = null; this.go(); return; }
      if (from && event.type === 'pointerup') { from = null; const stroked = this.follower?.press(event.clientX, event.clientY, t); if (event.pointerType === 'touch') this.follower?.move(event.clientX, event.clientY, t); if (stroked) { this.go(); return; } const place = painter.at(event.clientX, event.clientY); if (!this.quiet) painter.wave(place, t); this.press({ place, cube: painter.cubeAt(place), tile: painter.tileAt(place) }); } from = null; this.go();
    };
    const roll = (event: WheelEvent) => {
      const painter = land(); const { frame } = this.state; if (!painter || !frame) return; event.preventDefault(); this.hand(); this.touched = seconds(); const step = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? frame.height : 1; const u = frame.cell * painter.camera.z;
      if (event.ctrlKey || event.metaKey) painter.camera.zoom(painter.camera.z * Math.exp(-event.deltaY * step * 0.0055), (event.clientX - frame.cx) / frame.cell, (event.clientY - frame.cy) / frame.cell); else { const [dx, dy] = event.shiftKey && !event.deltaX ? [event.deltaY, 0] : [event.deltaX, event.deltaY]; painter.camera.set(painter.camera.x + (dx * step) / u, painter.camera.v + (dy * step) / u); }
      painter.moved(seconds()); window.clearTimeout(this.wheel); this.wheel = window.setTimeout(() => this.settle(), 130); this.go();
    };
    const out = (event: PointerEvent) => { if (event.relatedTarget && inside(event.relatedTarget)) return; if (!this.held.size) { this.pointer = null; if (this.state.over || this.state.point) this.say({ over: null, point: null }); land()?.leave(seconds()); this.go(); } };
    const key = (event: KeyboardEvent) => {
      const painter = land(); if (!painter || event.target !== host || event.altKey || event.ctrlKey || event.metaKey) return; const far = event.shiftKey ? 8 : 2; const way = ({ ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, -far], ArrowDown: [0, far] } as Record<string, [number, number]>)[event.key]; const { x, v } = painter.camera.end; this.touched = seconds();
      if (way) { event.preventDefault(); this.hand(); if (this.quiet) { painter.camera.set(...painter.camera.rest(x + way[0], v + way[1])); painter.moved(seconds()); } else painter.camera.fly(seconds(), x + way[0], v + way[1], painter.camera.end.z, { long: 0.22, e: 'o' }); this.go(); } else if (event.key === '+' || event.key === '=') this.closer(1.35); else if (event.key === '-') this.closer(1 / 1.35); else if (event.key === 'Home') this.home();
      else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); const place = { x: Math.round(x), y: -Math.round(v - painter.camera.half) - 1 }; const box = painter.seen(); let best: Place = place; let least = Infinity; for (let y = box.low; y <= box.high; y++) for (let a = box.left; a <= box.right; a++) { const d = Math.hypot(a - place.x, y - place.y); if (d < least && painter.cubeAt({ x: a, y })) { least = d; best = { x: a, y }; } } this.press({ place: best, cube: painter.cubeAt(best), tile: painter.tileAt(best) }); }
    };
    const enter = (event: PointerEvent) => { if (!inside(event.target) && event.pointerType !== 'touch') { this.pointer = null; this.keyOver = ''; if (this.state.over || this.state.point) this.say({ over: null, point: null }); this.follower?.move(event.clientX, event.clientY, seconds()); land()?.leave(seconds()); this.touched = seconds(); this.go(); } };
    host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up); host.addEventListener('pointerleave', out); host.addEventListener('wheel', roll, { passive: false }); host.addEventListener('keydown', key); window.addEventListener('pointermove', enter, { passive: true });
    return () => { host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move); host.removeEventListener('pointerup', up); host.removeEventListener('pointercancel', up); host.removeEventListener('pointerleave', out); host.removeEventListener('wheel', roll); host.removeEventListener('keydown', key); window.removeEventListener('pointermove', enter); window.clearTimeout(this.wheel); this.held.clear(); };
  }
  /** After the hands: back onto the lines, and to whole points where it is closer or further. */
  private settle() {
    const { painter } = this; const { frame } = this.state; if (!painter || !frame) return; const { x, v, z } = painter.camera; const near = Math.abs(z - 1) < 0.08 ? 1 : Math.round(frame.px * z) / frame.px; if (this.quiet) { painter.camera.set(...(near === 1 ? painter.camera.rest(x, v) : [x, v] as [number, number]), near); painter.moved(seconds()); } else painter.camera.fly(seconds(), x, v, near, { long: 0.26, e: 'o' }); this.touched = seconds(); this.go();
  }
}
export const stage = new Stage();
export { keyOf };
