/**
 * What lies behind the ground. The stones come out of the depth, each as fast
 * as its weight allows, and float there. Whoever comes near to one wakes only
 * that one: its outline lights up and his drawing becomes the real stone. A
 * press, and it comes to the middle; what it hangs on stays in sight on its
 * other side, a little larger, and leads back. The others leave that way, and
 * whoever the stone dealt with itself comes out round it.
 */
import { calm } from '../own/paint.ts';
import { curve } from '../own/time.ts';
import type { Frame } from '../world/frame.ts';
import { PENCIL_DARK, PENCIL_LIGHT, REAL_DARK, REAL_LIGHT, type Spot } from './stones.ts';
import { SMALL, type Laid } from './arrange.ts';

export type Stone = Laid & { id: string; name: string };
export type Scene = { key: string; /** The sparkle in the middle, and threads to it. */ middle: boolean; /** A token's cube, which breaks into the stones. */ token: string | null; /** A wallet's page is open beside them. */ side: boolean; stones: readonly Stone[] };
/** Somebody the stone one stands before dealt with. */
export type Own = { id: string; name: string; shape: number };
/** What a pointer is over when it is over what they all hang on. */
export const MIDST = 'middle';
type Body = Stone & { heavy: number; wake: number; dx: number; dy: number; phase: number; /** How lively it is: a little, where the pointer is near. */ live: number };
type Shown = { scene: Scene; bodies: Body[]; from: number; /** What is in the middle is there from the beginning: the stone one came through, or whatever stood there while one waited. */ born: boolean; /** The sparkle went off to the wallet's page: only the stones are left. */ taken: boolean; /** When it began to go, and which way: back into the depth, or past the eye. */ goes: number | null; past: boolean };
type View = { x: number; y: number; k: number };
type Paper = { pencil: HTMLImageElement; real: HTMLImageElement; shade: HTMLCanvasElement; pencils: readonly Spot[]; reals: readonly Spot[]; sparkle: HTMLImageElement };

const pictures = new Map<string, Promise<HTMLImageElement>>();
const picture = (name: string) => { let had = pictures.get(name); if (!had) { const image = new Image(); image.src = `/assets/${name}`; had = image.decode().then(() => image); had.catch(() => pictures.delete(name)); pictures.set(name, had); } return had; };
/** A sheet in one colour: what the light round a stone is made of. */
function shade(image: HTMLImageElement, colour: string): HTMLCanvasElement { const made = document.createElement('canvas'); made.width = image.naturalWidth; made.height = image.naturalHeight; const pen = made.getContext('2d'); if (pen) { pen.drawImage(image, 0, 0); pen.globalCompositeOperation = 'source-in'; pen.fillStyle = colour; pen.fillRect(0, 0, made.width, made.height); } return made; }
/** The whole of a paper is 300 units. */
const PAPER = 300; const SPARKLE = 1.47; const RAD = Math.PI / 180;
/** How large a stone is seen when it has come to the middle, how far away from it stands what it hangs on, and how far and how large its own stones are round it: in units of the drawing. */
const CLOSE = { wide: { large: 400, least: 640, most: 980, own: 372, small: 156 }, phone: { large: 236, least: 330, most: 470, own: 212, small: 96 } } as const;
/** What a wallet's page takes away from the ground beside it. */
const SHEET = 1140;
/** Somebody who dealt with nobody yet: where the first ones will be. */
const FIRST: readonly (readonly [number, number])[] = [[430, -400], [-520, -230], [120, 520], [620, 110], [-470, 330], [-90, -520]];
const COMES = 1.25;
/** How large what is in the middle is seen, as wide as it is high: a wallet's sparkle, and a token's cube. */
export const MIDDLE = { sparkle: 336, token: 180 } as const;
/** How long a token takes to the middle, and how long one turn takes while one waits. */
const FLIES = 0.62; const TURN = 1.5; /** When it begins to turn. */ const WAITS = 0.3;
type Stands = { /** A token's picture, or none for the sparkle. */ token: string | null; /** When it is there: before that somebody else brings it. */ from: number; /** Where it comes from, on the page. */ start: { x: number; y: number; s: number } | null; /** Somebody else brings it over the page: it is there all at once. */ brought: boolean; /** The stones it waited for are there. */ over: boolean };
/** All of it on the page: on a low one it is seen from a little further away. */
const baseOf = (frame: Frame, side: boolean) => (frame.phone ? Math.min(1, (frame.rows - 12) / 18) : Math.min(1, (frame.rows - 4) / 31, (frame.columns - (side ? 21 : 6)) / 40));
/** The middle of the ground, or of what a wallet's page leaves of it, and how large the sparkle is seen there. */
export function middleOf(frame: Frame, side: boolean): { x: number; y: number; s: number } { const { phone, unit } = frame; return { x: (frame.width - (side && !phone ? SHEET * unit : 0)) / 2, y: phone ? ((4 + frame.rows - 9) / 2) * frame.cell + frame.y0 : frame.cy + 40 * unit, s: MIDDLE.sparkle * (phone ? SMALL : 1) * baseOf(frame, side) * unit }; }

export class Depth {
  private readonly canvas: HTMLCanvasElement; private readonly brush: CanvasRenderingContext2D | null; private frame: Frame | null = null; private paper: Paper | null = null; private shown: Shown[] = []; private view: View = { x: 0, y: 0, k: 1 }; private move: { from: number; long: number; a: View; b: View } | null = null; private pointer: { x: number; y: number } | null = null; private asked = 0; private before = 0; private gone = false; private tie = '#98ae89'; private ink = '#fbfcfa'; private halo = '#fff';
  /** Which one is awake, and which one is stood before. */ awake: string | null = null; near: string | null = null; /** Whoever the stone one stands before dealt with, and since when they come out of it. */ private own: Body[] = []; private ownFrom = 0; /** 1 when one stands before a stone: then the others are out of the way. */ private close_ = 0; private side = false; /** Where what a stone hangs on stands beside it. */ private aside = { x: 0, y: 0 }; private turn: { id: string; from: number } | null = null; quiet = false; onWake: (id: string | null) => void = () => undefined; private token: HTMLImageElement | null = null;
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.brush = canvas.getContext('2d'); this.quiet = calm(); }
  close() { this.gone = true; cancelAnimationFrame(this.asked); }
  /** The page has another size: one still stands before the same stone, or is on the way to it. */
  size(frame: Frame) { this.frame = frame; if (!this.turn) { const b = this.viewOf(this.near); if (this.move) this.move = { ...this.move, b }; else this.view = b; } this.canvas.width = Math.ceil(frame.width * frame.ratio); this.canvas.height = Math.ceil(frame.height * frame.ratio); this.go(); }
  async dress(place: Element) {
    const turn = ++this.dressed; const dark = document.documentElement.dataset.ground === 'dark'; const tone = dark ? 'dark' : 'light'; const style = getComputedStyle(place); this.tie = style.getPropertyValue('--tie').trim(); this.ink = style.getPropertyValue('--ink').trim(); this.halo = style.getPropertyValue('--halo').trim(); const main = style.getPropertyValue('--spot').trim();
    const [pencil, real, sparkle] = await Promise.all([picture(`stones-pencil-${tone}.webp`), picture(`stones-real-${tone}.webp`), picture('stone-sparkle.webp')]); if (this.gone || turn !== this.dressed) return; this.paper = { pencil, real, sparkle, shade: shade(real, main), pencils: dark ? PENCIL_DARK : PENCIL_LIGHT, reals: dark ? REAL_DARK : REAL_LIGHT }; this.go();
  }
  private dressed = 0;
  private stands: Stands | null = null; /** It turned while one waited, and turns on until one sees its face. */ private spin: { from: number; until: number } | null = null; private back: { token: HTMLImageElement; from: number; to: { x: number; y: number; s: number } } | null = null;
  /** What is in the middle is there before anybody else: it grows there, comes from where it was pressed, or somebody else brings it in `arrives` seconds. As long as one waits for the stones it turns. */
  stand(token: string | null, { arrives = 0, start = null, side = false }: { arrives?: number; start?: Stands['start']; side?: boolean } = {}) { const t = performance.now() / 1000; this.side = side; this.shown = []; this.back = null; this.spin = null; this.near = null; this.move = null; this.view = this.base; this.stands = { token, from: this.quiet ? t - 9 : t + (start ? FLIES : arrives), start, brought: arrives > 0, over: false }; if (token) this.shows(token); this.go(); }
  /** The cube of a token; whoever goes on to another one before it is there, sees only the other one. */
  private shows(token: string) { this.wants = token; void picture(token).then((image) => { if (this.wants !== token) return; this.token = image; this.go(); }, () => undefined); } private wants = '';
  /** Other stones: the ones that were there go back into the depth, or past the eye when one went through one of them. */
  show(scene: Scene, { wait = 0, past = false }: { wait?: number; past?: boolean } = {}) {
    // One is on the way through a stone: whoever turns back before that is through, does not arrive there.
    if (this.next?.key === scene.key) { this.next = scene; return; } this.turn = null; this.next = null; this.after = null; this.later = [];
    const t = performance.now() / 1000; const now = this.shown.find((one) => one.goes === null); if (now?.scene.key === scene.key) { const had = new Map(now.bodies.map((one) => [one.id, one])); now.scene = scene; now.bodies = scene.stones.map((one, i) => Object.assign(had.get(one.id) ?? this.body(one, i), one)); if (!this.move && !this.turn) this.view = this.viewOf(this.near); this.go(); return; }
    this.side = scene.side;
    for (const one of this.shown) if (one.goes === null) { one.goes = t; one.past = past; } const stood = this.stands && !this.stands.over && Boolean(this.stands.token) === Boolean(scene.token) ? this.stands : null; let from = t + wait; if (stood) { stood.over = true; const waited = t - stood.from - WAITS; if (waited > 0 && !this.quiet) { const half = TURN / 2; this.spin = { from: stood.from + WAITS, until: stood.from + WAITS + Math.ceil(waited / half) * half }; } from = Math.max(t, stood.from - 0.1); } else this.stands = null; this.shown.push({ scene, bodies: scene.stones.map((one, i) => this.body(one, i)), from: this.quiet ? -9 : from, born: stood !== null, taken: false, goes: null, past: false }); if (scene.token) this.shows(scene.token); this.awake = null; this.go();
  }
  private body(one: Stone, i: number): Body { const spot = PENCIL_DARK[one.shape]; const heavy = Math.min(1, (Math.sqrt(spot[6] * spot[7]) * one.size) / 300); return { ...one, heavy, wake: 0, dx: 0, dy: 0, phase: (i * 2.399963) % 6.283, live: 0 }; }
  /** One goes back over the ground. `taken`: the sparkle goes to the wallet's page. A token goes back to where it came from, if that is known. */
  hide(taken = false) { this.turn = null; this.next = null; const t = performance.now() / 1000; const start = this.stands?.start ?? null; for (const one of this.shown) if (one.goes === null) { one.goes = t; one.taken = taken; if (one.scene.token && start && this.token && !this.quiet) this.back = { token: this.token, from: t + 0.12, to: start }; } this.stands = null; this.near = null; this.go(); }
  private get base(): View { const { frame } = this; return { x: 0, y: 0, k: frame ? baseOf(frame, this.side) : 1 }; }
  /** How large the sparkle in the middle is. */
  private get star() { return SPARKLE * PAPER * (this.frame?.phone ? SMALL : 1); }
  private get now() { return this.shown.find((one) => one.goes === null) ?? null; }
  private at(view: View) { const { frame } = this; if (!frame) return { x: 0, y: 0, k: 1 }; const u = frame.unit * frame.ratio; const [cx, cy] = this.middle(); return { x: cx - view.x * view.k * u, y: cy - view.y * view.k * u, k: view.k * u }; }
  /** The middle of the arrangement on the screen, in its points. */
  private middle(side = this.side): [number, number] { const { frame } = this; if (!frame) return [0, 0]; const { x, y } = middleOf(frame, side); return [x * frame.ratio, y * frame.ratio]; }
  /** Where a stone stands when one is before it, where what it hangs on stands then, and how much nearer all of it is: in the points of the screen. */
  private stood(one: Body, frame: Frame) {
    const { phone, ratio } = frame; const u = frame.unit * ratio; const c = frame.cell * ratio; const { large, least, most } = CLOSE[phone ? 'phone' : 'wide']; const spot = PENCIL_DARK[one.shape]; const base = this.base.k; const k = Math.min(base * 1.9, Math.max(base * 1.15, large / (Math.max(spot[6], spot[7]) * one.size))); const far = Math.hypot(one.x, one.y); const [ex, ey] = far < 60 ? [-0.8, 0.6] : [one.x / far, one.y / far];
    const wide = phone ? frame.width * ratio : (frame.width - SHEET * frame.unit) * ratio; const [top, bottom] = [(frame.y0 + 4.5 * frame.cell) * ratio, (frame.y0 + (frame.rows - (phone ? 12 : 4)) * frame.cell) * ratio]; const inside = (x: number, y: number, m: number): [number, number] => { const [mx, my] = [Math.min(m, wide / 2), Math.min(m, (bottom - top) / 2)]; return [Math.min(wide - mx, Math.max(mx, x)), Math.min(bottom - my, Math.max(top + my, y))]; };
    const d = Math.min(most, Math.max(least, far * k)) * u * (phone ? 1 : Math.min(1, wide / (2300 * u), (bottom - top) / (1500 * u))); const [sx, sy] = inside(wide / 2 + ex * d * 0.36, (top + bottom) / 2 + ey * d * 0.36, phone ? 3.6 * c : 430 * u); const [ax, ay] = inside(sx - ex * d, sy - ey * d, phone ? 1.9 * c : 200 * u); return { x: sx, y: sy, k, ax, ay };
  }
  private viewOf(id: string | null): View {
    const { frame } = this; const one = id ? this.now?.bodies.find((had) => had.id === id) : null; if (!one || !frame) return this.base; const { x, y, k, ax, ay } = this.stood(one, frame); this.aside = { x: ax, y: ay }; const [cx, cy] = this.middle(); const u = frame.unit * frame.ratio; return { x: one.x - (x - cx) / (k * u), y: one.y - (y - cy) / (k * u), k };
  }
  /** Up to one of them, or back to all. */
  go_(id: string | null, own: readonly Own[] = []) {
    /** One is on the way through a stone: what is wanted last is what one finds behind it. */ if (this.turn) { this.after = id; this.later = own; return; }
    const t = performance.now() / 1000; if (id === this.near && !this.move) { if (own.length) this.owns(own); return; } const other = id !== this.near; this.near = id; if (id) this.left = id; const b = this.viewOf(id); const heavy = this.now?.bodies.find((one) => one.id === id)?.heavy ?? 0.5; if (this.quiet) { this.view = b; this.move = null; } else this.move = { from: t, long: id ? 0.86 + heavy * 0.2 : 0.8, a: { ...this.view }, b }; if (other && id) this.own = []; if (own.length) this.owns(own); this.point(null); this.go();
  }
  /** Whoever the stone one stands before dealt with comes out of it, and floats round it. */
  owns(own: readonly Own[]) { if (this.turn) { this.later = own; return; } if (own.map((one) => one.id).join() === this.own.map((one) => one.id).join()) return; this.ownFrom = performance.now() / 1000 + (this.move ? 0.46 : 0); this.own = own.map((one, i) => { const spot = PENCIL_DARK[one.shape]; return this.body({ ...one, x: 0, y: 0, turn: 0, size: 1 / Math.max(spot[6], spot[7]) }, i + 3); }); this.go(); }
  private next: Scene | null = null; private after: string | null = null; private later: readonly Own[] = []; private left: string | null = null;
  /** The stone one stands before turns over: on its other side is the sparkle, and its own stones come out of it. `after`: one goes on to one of those at once. */
  through(id: string, scene: Scene, after: string | null = null) {
    this.after = after; const one = this.now?.bodies.find((had) => had.id === id); if (!one || this.quiet || !this.frame) { this.near = null; this.own = []; this.shown = []; this.show(scene); this.view = this.base; this.move = null; if (after) this.go_(after); return; } const { frame } = this; const t = performance.now() / 1000; this.turn = { id, from: t }; this.next = scene; const spot = PENCIL_DARK[one.shape]; const k = (this.star * baseOf(frame, scene.side)) / (Math.max(spot[6], spot[7]) * one.size * 1.3); const u = frame.unit * frame.ratio; const [ax, ay] = this.middle(); const [bx, by] = this.middle(scene.side); this.move = { from: t, long: 0.78, a: { ...this.view }, b: { x: one.x - (bx - ax) / (k * u), y: one.y - (by - ay) / (k * u), k } }; this.go();
  }
  /** Which stone is at a point of the page: before one of them it, and whoever is round it. */
  hit(px: number, py: number): string | null {
    const { frame, now, near } = this; if (!frame || !now) return null; const v = this.at(this.view); const [qx, qy] = [px * frame.ratio, py * frame.ratio]; const [x, y] = [(qx - v.x) / v.k, (qy - v.y) / v.k]; let best: string | null = null; let least = Infinity;
    if (near) { const r = CLOSE[frame.phone ? 'phone' : 'wide'].small * 0.62 * frame.unit * frame.ratio + 8 * frame.ratio; for (const one of this.own) { const d = Math.hypot(qx - one.x, qy - one.y) / r; if (d < 1 && d < least) { least = d; best = one.id; } } if (best) return best; }
    for (const one of now.bodies) { if (near && one.id !== near) continue; const spot = PENCIL_DARK[one.shape]; const r = (Math.hypot(spot[6], spot[7]) / 2) * one.size * 0.92 + 14 / this.view.k; const d = Math.hypot(x - one.x - one.dx, y - one.y - one.dy) / r; if (d < 1 && d < least) { least = d; best = one.id; } } return best;
  }
  /** Whether what they all hang on is there. */
  hitMiddle(px: number, py: number): boolean { const { frame, now, near } = this; if (!frame || !now || (!now.scene.middle && !near)) return false; const { x, y } = near ? this.aside : this.at(this.base); return Math.hypot(px * frame.ratio - x, py * frame.ratio - y) < 150 * this.base.k * frame.unit * frame.ratio * (frame.phone ? SMALL : 1); }
  point(at: { x: number; y: number } | null) { this.pointer = at; const id = !at ? null : this.hit(at.x, at.y) ?? (this.hitMiddle(at.x, at.y) ? MIDST : null); if (id !== this.awake) { this.awake = id; this.onWake(id); } this.go(); }
  wake(id: string | null) { if (id === this.awake) return; this.awake = id; this.onWake(id); this.go(); }
  /** The middle of the thread between the stone one stands before and what it hangs on, and a little over it: there stands what went between the two. */
  thread(id: string): { x: number; y: number } | null { const { frame, near } = this; const one = near === id && !this.turn ? this.now?.bodies.find((had) => had.id === near) : null; if (!one || !frame) return null; const { x, y, ax, ay } = this.stood(one, frame); const d = Math.hypot(x - ax, y - ay) || 1; const [ex, ey] = [(x - ax) / d, (y - ay) / d]; const off = (ex >= 0 ? -1 : 1) * (frame.phone ? 46 : 54) * frame.unit * frame.ratio; const at = 0.44; return { x: (ax + (x - ax) * at - ey * off) / frame.ratio, y: (ay + (y - ay) * at + ex * off) / frame.ratio }; }

  private go() { if (!this.asked && !this.gone) this.asked = requestAnimationFrame(this.draw); }
  private readonly draw = () => {
    this.asked = 0; const { frame, brush, paper } = this; if (!frame || !brush || !paper) return; const t = performance.now() / 1000; const dt = Math.min(0.05, t - this.before || 0.016); this.before = t; let more = !this.quiet;
    if (this.turn && this.next && t - this.turn.from > 0.8) { const scene = this.next; this.next = null; this.turn = null; this.move = null; this.near = null; this.own = []; this.shown = []; this.show(scene); this.view = this.base; const now = this.shown[0]; if (now) now.born = true; const { after, later } = this; this.after = null; this.later = []; if (after) this.go_(after, later); }
    if (this.move) { const u = (t - this.move.from) / this.move.long; const p = curve('w', u); const { a, b } = this.move; const k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * p); const s = Math.abs(b.k - a.k) < 1e-3 ? p : (1 / a.k - 1 / k) / (1 / a.k - 1 / b.k); this.view = u >= 1 ? b : { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s, k }; if (u >= 1) this.move = null; else more = true; }
    brush.setTransform(1, 0, 0, 1, 0, 0); brush.clearRect(0, 0, this.canvas.width, this.canvas.height); this.shown = this.shown.filter((one) => one.goes === null || t - one.goes < 0.62); for (const one of this.shown) if (one.goes !== null) { more = true; break; }
    const stands = this.near && !this.turn ? 1 : 0; this.close_ = this.quiet ? stands : this.close_ + (stands - this.close_) * (1 - Math.exp(-dt / 0.16)); for (const one of this.shown) this.stones(brush, paper, one, t, dt); const waits = this.standing(brush, paper, t); if ((more && this.shown.length) || waits) if (document.visibilityState !== 'hidden') this.go();
  };
  /** Whatever stands in the middle by itself: before the stones are there, and a token on its way back. Whether it moves. */
  private standing(brush: CanvasRenderingContext2D, paper: Paper, t: number): boolean {
    const { stands, back, frame } = this; if (!frame) return false; const v = this.at(this.base); const { ratio } = frame; const put = (image: CanvasImageSource, x: number, y: number, s: number, part: number, turn = 0) => { if (part <= 0) return; brush.save(); brush.translate(x, y); brush.scale(Math.max(0.03, Math.abs(Math.cos(turn))), 1); brush.globalAlpha = Math.min(1, part); brush.drawImage(image, -s / 2, -s / 2, s, s); brush.restore(); brush.globalAlpha = 1; }; const cube = MIDDLE.token * v.k;
    if (back) { const age = t - back.from; const u = Math.min(1, age / FLIES); if (age >= FLIES + 0.12) this.back = null; else if (age > 0) { const k = curve('w', u); const { to } = back; put(back.token, v.x + (to.x * ratio - v.x) * k, v.y + (to.y * ratio - v.y) * k, cube + (to.s * ratio - cube) * k, Math.min(1, age / 0.16) * (1 - curve('i', (age - FLIES + 0.1) / 0.2))); } }
    const { now } = this; if (!stands || (now && t >= now.from)) return this.back !== null || (this.spin !== null && t < this.spin.until); const age = t - stands.from; const turn = age > WAITS && !this.quiet ? ((age - WAITS) / TURN) * 2 * Math.PI : 0; const goes_ = !this.quiet;
    if (stands.token) { if (!this.token) return goes_; const u = stands.start ? 1 + age / FLIES : 0; if (stands.start && u < 1) { const k = curve('w', u); const { x, y, s } = stands.start; put(this.token, x * ratio + (v.x - x * ratio) * k, y * ratio + (v.y - y * ratio) * k, s * ratio + (cube - s * ratio) * k, 1); } else { const grown = stands.start ? 1 : curve('b', age / 0.34); put(this.token, v.x, v.y, cube * (0.4 + 0.6 * grown), stands.start ? 1 : age / 0.2, turn); } return goes_; }
    if (age < 0) return true; const grown = this.risen(t, 0.7); put(paper.sparkle, v.x, v.y, this.star * v.k * Math.max(0.03, grown), stands.brought ? 1 : grown * 2, turn); return goes_;
  }
  /** How much of what stood in the middle before the stones has come by now. */
  private risen(t: number, long: number) { const { stands } = this; return this.quiet || !stands || stands.brought || stands.start ? 1 : curve('b', (t - stands.from) / long); }
  private stones(brush: CanvasRenderingContext2D, paper: Paper, { scene, bodies, from, born, taken, goes, past }: Shown, t: number, dt: number) {
    const { near, awake, pointer, frame } = this; if (!frame) return; const v = this.at(goes !== null && past ? this.base : this.view); const away = goes === null ? 0 : Math.min(1, (t - goes) / 0.6); const age = t - from; if (age < 0) return;
    const came = (heavy: number, i: number) => (this.quiet ? 1 : Math.max(0, curve('o', (age - (i % 7) * 0.03) / (COMES * (0.72 + heavy * 0.5))))); const gone = past ? 1 + away * 2.4 : 1 - 0.94 * curve('w', away); const seen = past ? 1 - curve('o', away) : 1 - curve('io', Math.max(0, (away - 0.35) / 0.65)); const p = pointer && !near ? { x: (pointer.x * frame.ratio - v.x) / v.k, y: (pointer.y * frame.ratio - v.y) / v.k } : null;
    /** The cube of the token stands there first, and breaks. */
    const spun = this.spin && t < this.spin.until ? Math.max(0.03, Math.abs(Math.cos(((t - this.spin.from) / TURN) * 2 * Math.PI))) : 1; const { stands } = this; const breaks = born ? Math.max(0.16, 0.42 - (stands && !stands.start ? from - stands.from : 0.42)) : 0.42; if (scene.token && this.token && age < breaks + 0.5) { const a = (born ? 1 : Math.min(1, age / 0.24)) * (1 - curve('o', (age - breaks) / 0.3)); const s = MIDDLE.token * v.k * (0.4 + 0.6 * (born ? this.risen(t, 0.34) : curve('b', age / 0.34))) * (1 + 0.5 * curve('i', (age - breaks) / 0.3)); brush.globalAlpha = Math.max(0, a) * seen; brush.drawImage(this.token, v.x - (s * spun) / 2, v.y - s / 2, s * spun, s); brush.globalAlpha = 1; }
    const wait = scene.token ? breaks : 0; const main = near || this.close_ > 0.004 ? bodies.find((one) => one.id === (near ?? this.left)) : undefined; const [mx, my] = main ? [v.x + main.x * v.k, v.y + main.y * v.k] : [v.x, v.y]; const u = frame.unit * frame.ratio; const small = frame.phone ? SMALL : 1; const shut = this.turn ? Math.max(0, 1 - (t - this.turn.from) * 5) : 1;
    const list = bodies.map((one, i) => {
      const grown = scene.token ? (this.quiet ? 1 : curve('o', (age - wait - (i % 9) * 0.018) / (COMES * (0.7 + one.heavy * 0.5)))) : came(one.heavy, i); const s = Math.max(0.03, grown) * gone; const wants = one.id === awake || one.id === near ? 1 : 0; one.wake = this.quiet ? wants : one.wake + (wants - one.wake) * (1 - Math.exp(-dt / (0.05 + one.heavy * 0.09))); let [ax, ay, live] = [0, 0, 0];
      // They lie calmly. Where the pointer goes they make a little room, and are livelier for as long as it is there.
      if (p) { const [x, y] = [one.x - p.x, one.y - p.y]; const d = Math.hypot(x, y); if (d < 440) { live = (1 - d / 440) ** 2; if (one.id !== awake && d > 1) { const push = live * 24 * (1.2 - one.heavy); ax = (x / d) * push; ay = (y / d) * push; } } }
      if (!this.quiet) { one.live += (live - one.live) * Math.min(1, dt * 4); ay += Math.sin((t * 6.283) / (4.8 + one.heavy * 3.4) + one.phase) * (4 - 2 * one.heavy) * (1 + 1.8 * one.live); one.dx += (ax - one.dx) * Math.min(1, dt * 5); one.dy += (ay - one.dy) * Math.min(1, dt * 5); } const lean = this.quiet ? 0 : Math.sin((t * 6.283) / (8 + one.heavy * 6) + one.phase) * (1.3 - 0.7 * one.heavy) * (1 + 1.8 * one.live);
      let [x, y] = [v.x + (one.x + one.dx) * s * v.k, v.y + (one.y + one.dy) * s * v.k]; const other = one !== main && this.close_ > 0.004; if (other && main) { const d = Math.hypot(x - mx, y - my) || 1; x += ((x - mx) / d) * 240 * u * this.close_; y += ((y - my) / d) * 240 * u * this.close_; } return { one, s, clear: other ? 1 - this.close_ : 1, part: Math.min(1, grown * 2.2) * seen, x, y, turn: (one.turn + lean) * -RAD };
    });
    /** What they hang on: in the middle, and beside the stone one stands before. */ const star = this.at(this.view); const near_ = this.near && !this.turn ? this.aside : null; if (near_) this.stays = near_; const [hx, hy] = this.stays && this.close_ > 0.004 ? [star.x + (this.stays.x - star.x) * this.close_, star.y + (this.stays.y - star.y) * this.close_] : [v.x, v.y]; const hangs = scene.middle || Boolean(scene.token && this.close_ > 0.01);
    if (hangs) { brush.strokeStyle = this.tie; brush.lineCap = 'round'; for (const { one, s, part, x, y, clear } of list) { if (!scene.middle && one !== main) continue; const a = part * shut * clear * (scene.middle ? 1 : this.close_); if (a < 0.01) continue; brush.globalAlpha = a; brush.lineWidth = Math.max(1, 2.5 * v.k * Math.min(s, 1.4)); brush.beginPath(); brush.moveTo(hx, hy); brush.lineTo(x, y); brush.stroke(); } brush.globalAlpha = 1; }
    if (scene.middle && !bodies.length) this.first(brush, hx, hy, v.k * gone * small, seen * shut, t, age);
    if (goes === null) this.round(brush, paper, mx, my, hx, hy, t, dt, shut);
    list.sort((a, b) => a.one.wake - b.one.wake); for (const it of list) { if (it.clear < 0.01 || it.x < -900 * v.k || it.y < -900 * v.k || it.x > this.canvas.width + 900 * v.k || it.y > this.canvas.height + 900 * v.k) continue; this.stone(brush, paper, it.one, it.x, it.y, it.one.size * it.s * v.k * (1 + 0.05 * it.one.wake * (near ? 0 : 1)), it.turn, it.part * (this.turn && this.turn.id !== it.one.id ? shut : 1) * it.clear, t); }
    const k = Math.min(v.k, this.base.k * u * 1.26); if (scene.middle && !this.turn && !taken && !(stands?.brought && t < stands.from)) { const grown = this.quiet ? 1 : born ? this.risen(t, 0.7) : curve('b', age / 0.7); this.over += ((awake === MIDST ? 1 : 0) - this.over) * (1 - Math.exp(-dt / 0.09)); const s = this.star * k * Math.max(0.03, grown) * gone * (1 + 0.05 * this.over); brush.globalAlpha = Math.min(1, grown * 2) * seen; brush.drawImage(paper.sparkle, hx - (s * spun) / 2, hy - s / 2, s * spun, s); brush.globalAlpha = 1; }
    if (scene.token && this.token && this.close_ > 0.01) { const s = MIDDLE.token * 0.9 * this.base.k * u * (0.5 + 0.5 * this.close_); brush.globalAlpha = this.close_ * seen * shut; brush.drawImage(this.token, hx - s / 2, hy - s / 2, s, s); brush.globalAlpha = 1; }
  }
  private stays: { x: number; y: number } | null = null; private over = 0;
  /** Nobody is there yet: where the first ones will be there are only faint crosses, and the threads to them. */
  private first(brush: CanvasRenderingContext2D, x: number, y: number, k: number, part: number, t: number, age: number) {
    brush.strokeStyle = this.tie; brush.lineCap = 'round'; FIRST.forEach(([fx, fy], i) => { const grown = this.quiet ? 1 : curve('o', (age - i * 0.05) / 1.1); if (grown <= 0) return; const float = this.quiet ? 0 : Math.sin((t * 6.283) / (6 + i * 0.5) + i * 1.9) * 5; const [px, py] = [x + fx * k * grown, y + (fy * grown + float) * k]; const d = Math.hypot(px - x, py - y) || 1; const cut = 46 * k; brush.lineWidth = Math.max(1, 2.5 * k); brush.globalAlpha = part * grown * 0.5; brush.beginPath(); brush.moveTo(x, y); brush.lineTo(px - ((px - x) / d) * cut, py - ((py - y) / d) * cut); brush.stroke(); brush.globalAlpha = part * grown; brush.lineWidth = Math.max(1.5, 8 * k); const s = 21 * k; brush.beginPath(); brush.moveTo(px - s, py); brush.lineTo(px + s, py); brush.moveTo(px, py - s); brush.lineTo(px, py + s); brush.stroke(); }); brush.globalAlpha = 1;
  }
  /** Round the stone one stands before is whoever it dealt with, all round it but where its thread goes. */
  private round(brush: CanvasRenderingContext2D, paper: Paper, x: number, y: number, hx: number, hy: number, t: number, dt: number, shut: number) {
    const { frame, own } = this; if (!frame || !own.length || this.close_ < 0.01) return; const { own: far, small } = CLOSE[frame.phone ? 'phone' : 'wide']; const u = frame.unit * frame.ratio * (frame.phone ? 1 : Math.min(1, this.base.k * 1.1)); const free = 0.72; const to = Math.atan2(hy - y, hx - x); const part = this.close_ * shut;
    const all = own.map((one, i) => { const grown = this.quiet ? 1 : Math.max(0, curve('b', (t - this.ownFrom - i * 0.05) / 0.6)); const wants = one.id === this.awake ? 1 : 0; one.wake = this.quiet ? wants : one.wake + (wants - one.wake) * (1 - Math.exp(-dt / 0.08)); const a = to + free + ((i + 0.5) / own.length) * (2 * Math.PI - 2 * free); const r = (far + (i % 2 ? 34 : 0)) * u * grown * (0.6 + 0.4 * this.close_); const float = this.quiet ? 0 : Math.sin((t * 6.283) / (5 + (i % 3)) + one.phase) * 4 * u; one.x = x + Math.cos(a) * r; one.y = y + Math.sin(a) * r + float; return { one, grown }; });
    brush.strokeStyle = this.tie; brush.lineCap = 'round'; brush.lineWidth = Math.max(1, 2 * u); for (const { one, grown } of all) { if (grown <= 0) continue; brush.globalAlpha = part * Math.min(1, grown) * 0.8; brush.beginPath(); brush.moveTo(x, y); brush.lineTo(one.x, one.y); brush.stroke(); } brush.globalAlpha = 1; for (const { one, grown } of all) if (grown > 0) this.stone(brush, paper, one, one.x, one.y, one.size * small * u * Math.max(0.03, grown) * (1 + 0.08 * one.wake), one.turn, part * Math.min(1, grown * 2), t);
  }
  private stone(brush: CanvasRenderingContext2D, paper: Paper, one: Body, x: number, y: number, k: number, turn: number, part: number, t: number) {
    const { frame } = this; if (part < 0.01 || !frame) return; const lay = (image: CanvasImageSource, spot: Spot, dx = 0, dy = 0) => brush.drawImage(image, spot[0], spot[1], spot[2], spot[3], (spot[4] - spot[6] / 2) * k + dx, (spot[5] - spot[7] / 2) * k + dy, spot[6] * k, spot[7] * k); const u = frame.unit * frame.ratio; const turned = this.turn?.id === one.id ? Math.min(1, (t - this.turn.from) / 0.7) : 0; brush.save(); brush.translate(x, y); if (turned > 0) { const a = Math.cos(curve('io', turned) * Math.PI); brush.scale(Math.max(0.02, Math.abs(a)), 1); if (a < 0) { const s = Math.max(PENCIL_DARK[one.shape][6], PENCIL_DARK[one.shape][7]) * k * 1.3; brush.globalAlpha = part * (1 - Math.max(0, turned - 0.8) * 4); brush.drawImage(paper.sparkle, -s / 2, -s / 2, s, s); brush.restore(); return; } } brush.rotate(turn);
    // Its light lies behind it, then his drawing, and over it, as it wakes, the real stone.
    if (one.wake > 0.015) { const spot = paper.reals[one.shape]; const edge = (3 + 3 * this.close_) * u; brush.globalAlpha = part * Math.min(1, one.wake * 1.5); brush.shadowColor = this.halo; brush.shadowBlur = 90 * u; lay(paper.shade, spot); brush.shadowBlur = 0; brush.shadowColor = 'transparent'; for (let i = 0; i < 12; i++) lay(paper.shade, spot, Math.cos(i * 0.5236) * edge, Math.sin(i * 0.5236) * edge); }
    if (one.wake < 0.97) { brush.globalAlpha = part * Math.min(1, (0.97 - one.wake) * 12); lay(paper.pencil, paper.pencils[one.shape]); } if (one.wake > 0.015) { brush.globalAlpha = part * Math.min(1, one.wake * 1.1); lay(paper.real, paper.reals[one.shape]); }
    brush.restore(); if (one.wake > 0.02 && one.id !== this.near) { const spot = PENCIL_DARK[one.shape]; const low = (Math.hypot(spot[6], spot[7]) / 2) * k * 0.86 + 44 * u; const size = Math.max(14 * frame.ratio, 40 * u); brush.globalAlpha = part * Math.max(0, one.wake * 1.6 - 0.6); brush.fillStyle = this.ink; brush.font = `500 ${size}px "Bricolage Grotesque", sans-serif`; brush.textAlign = 'center'; brush.textBaseline = 'middle'; const under = y + low < this.canvas.height - size; brush.fillText(one.name, x, (under ? y + low : y - low) - 8 * u * (1 - one.wake)); } brush.globalAlpha = 1;
  }
}
