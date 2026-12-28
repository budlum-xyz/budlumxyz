/**
 * What lies behind the ground. The stones come out of the depth, each as fast
 * as its weight allows, and float there. Whoever comes near to one wakes only
 * that one: its outline lights up and his drawing becomes the real stone. A
 * press goes up to it in one movement.
 */
import { calm } from '../own/paint.ts';
import { curve } from '../own/time.ts';
import type { Frame } from '../world/frame.ts';
import { PENCIL_DARK, PENCIL_LIGHT, REAL_DARK, REAL_LIGHT, type Spot } from './stones.ts';
import { SMALL, type Laid } from './arrange.ts';

export type Stone = Laid & { id: string; name: string };
export type Scene = { key: string; /** The sparkle in the middle, and threads to it. */ middle: boolean; /** A token's cube, which breaks into the stones. */ token: string | null; stones: readonly Stone[] };
type Body = Stone & { heavy: number; wake: number; dx: number; dy: number; phase: number };
type Shown = { scene: Scene; bodies: Body[]; from: number; /** Its sparkle is there from the beginning: it is the stone one came through. */ born: boolean; /** When it began to go, and which way: back into the depth, or past the eye. */ goes: number | null; past: boolean };
type View = { x: number; y: number; k: number };
type Paper = { pencil: HTMLImageElement; real: HTMLImageElement; shade: HTMLCanvasElement; pencils: readonly Spot[]; reals: readonly Spot[]; sparkle: HTMLImageElement };

const pictures = new Map<string, Promise<HTMLImageElement>>();
const picture = (name: string) => { let had = pictures.get(name); if (!had) { const image = new Image(); image.src = `/assets/${name}`; had = image.decode().then(() => image); had.catch(() => pictures.delete(name)); pictures.set(name, had); } return had; };
/** A sheet in one colour: what the light round a stone is made of. */
function shade(image: HTMLImageElement, colour: string): HTMLCanvasElement { const made = document.createElement('canvas'); made.width = image.naturalWidth; made.height = image.naturalHeight; const pen = made.getContext('2d'); if (pen) { pen.drawImage(image, 0, 0); pen.globalCompositeOperation = 'source-in'; pen.fillStyle = colour; pen.fillRect(0, 0, made.width, made.height); } return made; }
/** The same colour, but nothing of it. */
const bare = (colour: string) => (colour.startsWith('#') ? `${colour.slice(0, 7)}00` : colour.includes('/') ? colour.replace(/\/[^)]*\)/, '/ 0)') : colour.replace(')', ' / 0)'));
/** The whole of a paper is 300 units. */
const PAPER = 300; const SPARKLE = 1.47; const RAD = Math.PI / 180;
/** How far one comes for a stone, and where it stands then: x, y, and how large it is seen. */
export const NEAR = { wide: [1420, 1120, 980], phone: [540, 800, 720] } as const;
const COMES = 1.25;

export class Depth {
  private readonly canvas: HTMLCanvasElement; private readonly brush: CanvasRenderingContext2D | null; private frame: Frame | null = null; private paper: Paper | null = null; private shown: Shown[] = []; private view: View = { x: 0, y: 0, k: 1 }; private move: { from: number; long: number; a: View; b: View } | null = null; private pointer: { x: number; y: number } | null = null; private asked = 0; private before = 0; private gone = false; private tie = '#98ae89'; private ink = '#fbfcfa'; private halo = '#fff';
  /** Which one is awake, and which one is stood before. */ awake: string | null = null; near: string | null = null; private far: readonly number[] = []; private farFrom = 0; /** 1 when one stands before a stone: then the others keep out of the way. */ private close_ = 0; private turn: { id: string; from: number } | null = null; quiet = false; onWake: (id: string | null) => void = () => undefined; private token: HTMLImageElement | null = null;
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.brush = canvas.getContext('2d'); this.quiet = calm(); }
  close() { this.gone = true; cancelAnimationFrame(this.asked); }
  /** The page has another size: one still stands before the same stone, or is on the way to it. */
  size(frame: Frame) { this.frame = frame; if (!this.turn) { const b = this.viewOf(this.near); if (this.move) this.move = { ...this.move, b }; else this.view = b; } this.canvas.width = Math.ceil(frame.width * frame.ratio); this.canvas.height = Math.ceil(frame.height * frame.ratio); this.go(); }
  async dress(place: Element) {
    const turn = ++this.dressed; const dark = document.documentElement.dataset.ground === 'dark'; const tone = dark ? 'dark' : 'light'; const style = getComputedStyle(place); this.tie = style.getPropertyValue('--tie').trim(); this.ink = style.getPropertyValue('--ink').trim(); this.halo = style.getPropertyValue('--halo').trim(); const main = style.getPropertyValue('--spot').trim();
    const [pencil, real, sparkle] = await Promise.all([picture(`stones-pencil-${tone}.webp`), picture(`stones-real-${tone}.webp`), picture('stone-sparkle.webp')]); if (this.gone || turn !== this.dressed) return; this.paper = { pencil, real, sparkle, shade: shade(real, main), pencils: dark ? PENCIL_DARK : PENCIL_LIGHT, reals: dark ? REAL_DARK : REAL_LIGHT }; this.go();
  }
  private dressed = 0;
  /** Other stones: the ones that were there go back into the depth, or past the eye when one went through one of them. */
  show(scene: Scene, { wait = 0, past = false }: { wait?: number; past?: boolean } = {}) {
    // One is on the way through a stone: whoever turns back before that is through, does not arrive there.
    if (this.next?.key === scene.key) { this.next = scene; return; } this.turn = null; this.next = null;
    const t = performance.now() / 1000; const now = this.shown.find((one) => one.goes === null); if (now?.scene.key === scene.key) { const had = new Map(now.bodies.map((one) => [one.id, one])); now.scene = scene; now.bodies = scene.stones.map((one, i) => Object.assign(had.get(one.id) ?? this.body(one, i), one)); this.go(); return; }
    for (const one of this.shown) if (one.goes === null) { one.goes = t; one.past = past; } this.shown.push({ scene, bodies: scene.stones.map((one, i) => this.body(one, i)), from: this.quiet ? -9 : t + wait, born: false, goes: null, past: false }); if (scene.token) void picture(scene.token).then((image) => { this.token = image; this.go(); }); this.awake = null; this.go();
  }
  private body(one: Stone, i: number): Body { const spot = PENCIL_DARK[one.shape]; const heavy = Math.min(1, (Math.sqrt(spot[6] * spot[7]) * one.size) / 300); return { ...one, heavy, wake: 0, dx: 0, dy: 0, phase: (i * 2.399963) % 6.283 }; }
  hide() { this.turn = null; this.next = null; const t = performance.now() / 1000; for (const one of this.shown) if (one.goes === null) one.goes = t; this.near = null; this.go(); }
  /** All of it on the page: on a low one it is seen from a little further away. */
  private get base(): View { const { frame } = this; if (!frame) return { x: 0, y: 0, k: 1 }; return { x: 0, y: 0, k: frame.phone ? Math.min(1, (frame.rows - 12) / 18) : Math.min(1, (frame.rows - 4) / 31, (frame.columns - 6) / 40) }; }
  /** How large the sparkle in the middle is. */
  private get star() { return SPARKLE * PAPER * (this.frame?.phone ? SMALL : 1); }
  private get now() { return this.shown.find((one) => one.goes === null) ?? null; }
  private at(view: View) { const { frame } = this; if (!frame) return { x: 0, y: 0, k: 1 }; const u = frame.unit * frame.ratio; const [cx, cy] = this.middle(); return { x: cx - view.x * view.k * u, y: cy - view.y * view.k * u, k: view.k * u }; }
  /** The middle of the arrangement on the screen, in its points. */
  private middle(): [number, number] { const { frame } = this; if (!frame) return [0, 0]; const { ratio, unit, phone } = frame; const y = phone ? ((4 + frame.rows - 9) / 2) * frame.cell + frame.y0 : frame.cy + 40 * unit; return [(frame.width / 2) * ratio, y * ratio]; }
  private viewOf(id: string | null): View {
    const { frame } = this; const one = id ? this.now?.bodies.find((had) => had.id === id) : null; if (!one || !frame) return this.base; const [sx, sy, large] = frame.phone ? NEAR.phone : NEAR.wide; const spot = PENCIL_DARK[one.shape]; const k = large / (Math.max(spot[6], spot[7]) * one.size); const [cx, cy] = this.middle(); const u = frame.unit * frame.ratio;
    const px = frame.phone ? cx : cx + (sx - 1920) * u; const py = frame.phone ? (frame.y0 + (sy / 72 + Math.min(0, frame.rows - 32) * 0.45) * frame.cell) * frame.ratio : frame.cy * frame.ratio + (sy - 1080) * u; return { x: one.x - (px - cx) / (k * u), y: one.y - (py - cy) / (k * u), k };
  }
  /** Up to one of them, or back to all. */
  go_(id: string | null, far: readonly number[] = []) {
    const t = performance.now() / 1000; this.far = far; if (id === this.near && !this.move) return; if (id !== this.near) this.farFrom = t; this.near = id; const b = this.viewOf(id); const heavy = this.now?.bodies.find((one) => one.id === id)?.heavy ?? 0.5; if (this.quiet) { this.view = b; this.move = null; } else this.move = { from: t, long: id ? 1.05 + heavy * 0.4 : 1.05, a: { ...this.view }, b }; this.go();
  }
  farther(far: readonly number[]) { this.far = far; this.farFrom = performance.now() / 1000; this.go(); }
  private next: Scene | null = null;
  /** The stone one stands before turns over: on its other side is the sparkle, and its own stones come out of it. */
  through(id: string, scene: Scene) {
    const one = this.now?.bodies.find((had) => had.id === id); if (!one || this.quiet) { this.near = null; this.view = this.base; this.move = null; this.shown = []; this.show(scene); return; } const t = performance.now() / 1000; this.turn = { id, from: t }; this.next = scene; const spot = PENCIL_DARK[one.shape]; const k = this.star / (Math.max(spot[6], spot[7]) * one.size * 1.3); this.move = { from: t, long: 0.78, a: { ...this.view }, b: { x: one.x, y: one.y, k } }; this.go();
  }
  /** Which stone is at a point of the page. */
  hit(px: number, py: number): string | null {
    const { frame, now } = this; if (!frame || !now) return null; const v = this.at(this.view); const [x, y] = [(px * frame.ratio - v.x) / v.k, (py * frame.ratio - v.y) / v.k]; let best: string | null = null; let least = Infinity;
    for (const one of now.bodies) { const spot = PENCIL_DARK[one.shape]; const r = (Math.hypot(spot[6], spot[7]) / 2) * one.size * 0.92 + 14 / this.view.k; const d = Math.hypot(x - one.x - one.dx, y - one.y - one.dy) / r; if (d < 1 && d < least) { least = d; best = one.id; } } return best;
  }
  /** Whether the sparkle in the middle is there. */
  hitMiddle(px: number, py: number): boolean { const { frame, now } = this; if (!frame || !now?.scene.middle) return false; const v = this.at(this.view); return Math.hypot(px * frame.ratio - v.x, py * frame.ratio - v.y) < 130 * v.k * (frame.phone ? SMALL : 1); }
  point(at: { x: number; y: number } | null) { this.pointer = at; const id = at && !this.near ? this.hit(at.x, at.y) : null; if (id !== this.awake) { this.awake = id; this.onWake(id); } this.go(); }
  wake(id: string | null) { if (id === this.awake) return; this.awake = id; this.onWake(id); this.go(); }
  /** Where the thread of the stone one stands before leaves the page's middle: for what was sent on it. */
  thread(): { x: number; y: number; dx: number; dy: number } | null { const { frame, near } = this; const one = near ? this.now?.bodies.find((had) => had.id === near) : null; if (!one || !frame) return null; const b = this.viewOf(near); const v = this.at(b); const d = Math.hypot(one.x, one.y) || 1; return { x: (v.x + one.x * v.k) / frame.ratio, y: (v.y + one.y * v.k) / frame.ratio, dx: -one.x / d, dy: -one.y / d }; }

  private go() { if (!this.asked && !this.gone) this.asked = requestAnimationFrame(this.draw); }
  private readonly draw = () => {
    this.asked = 0; const { frame, brush, paper } = this; if (!frame || !brush || !paper) return; const t = performance.now() / 1000; const dt = Math.min(0.05, t - this.before || 0.016); this.before = t; let more = !this.quiet;
    if (this.turn && this.next && t - this.turn.from > 0.8) { const scene = this.next; this.next = null; this.turn = null; this.move = null; this.near = null; this.view = this.base; this.shown = []; this.show(scene); const now = this.shown[0]; if (now) now.born = true; }
    if (this.move) { const u = (t - this.move.from) / this.move.long; const p = curve('w', u); const { a, b } = this.move; const k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * p); const s = Math.abs(b.k - a.k) < 1e-3 ? p : (1 / a.k - 1 / k) / (1 / a.k - 1 / b.k); this.view = u >= 1 ? b : { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s, k }; if (u >= 1) this.move = null; else more = true; }
    brush.setTransform(1, 0, 0, 1, 0, 0); brush.clearRect(0, 0, this.canvas.width, this.canvas.height); this.shown = this.shown.filter((one) => one.goes === null || t - one.goes < 0.62); for (const one of this.shown) if (one.goes !== null) { more = true; break; }
    const stands = this.near && !this.turn ? 1 : 0; this.close_ = this.quiet ? stands : this.close_ + (stands - this.close_) * (1 - Math.exp(-dt / 0.2)); if (this.near) this.distant(brush, paper, t); for (const one of this.shown) this.stones(brush, paper, one, t, dt); if (more && this.shown.length && document.visibilityState !== 'hidden') this.go();
  };
  private stones(brush: CanvasRenderingContext2D, paper: Paper, { scene, bodies, from, born, goes, past }: Shown, t: number, dt: number) {
    const { near, awake, pointer, frame } = this; if (!frame) return; const v = this.at(goes !== null && past ? this.base : this.view); const away = goes === null ? 0 : Math.min(1, (t - goes) / 0.6); const age = t - from; if (age < 0) return;
    const came = (heavy: number, i: number) => (this.quiet ? 1 : Math.max(0, curve('o', (age - (i % 7) * 0.03) / (COMES * (0.72 + heavy * 0.5))))); const gone = past ? 1 + away * 2.4 : 1 - 0.94 * curve('w', away); const seen = past ? 1 - curve('o', away) : 1 - curve('io', Math.max(0, (away - 0.35) / 0.65)); const p = pointer && !near ? { x: (pointer.x * frame.ratio - v.x) / v.k, y: (pointer.y * frame.ratio - v.y) / v.k } : null;
    /** The cube of the token stands there first, and breaks. */
    if (scene.token && this.token && age < 0.9) { const a = Math.min(1, age / 0.24) * (1 - curve('o', (age - 0.42) / 0.3)); const s = 180 * v.k * (0.4 + 0.6 * curve('b', age / 0.34)) * (1 + 0.5 * curve('i', (age - 0.42) / 0.3)); brush.globalAlpha = Math.max(0, a) * seen; brush.drawImage(this.token, v.x - s / 2, v.y - s / 2, s, s); brush.globalAlpha = 1; }
    const wait = scene.token ? 0.42 : 0; const list = bodies.map((one, i) => {
      const grown = scene.token ? (this.quiet ? 1 : curve('o', (age - wait - (i % 9) * 0.018) / (COMES * (0.7 + one.heavy * 0.5)))) : came(one.heavy, i); const s = Math.max(0.03, grown) * gone; const wants = one.id === awake || one.id === near ? 1 : 0; const rate = 1 - Math.exp(-dt / (0.05 + one.heavy * 0.09)); one.wake = this.quiet ? wants : one.wake + (wants - one.wake) * rate; let [ax, ay] = [0, 0];
      if (p && one.id !== awake) { const [x, y] = [one.x - p.x, one.y - p.y]; const d = Math.hypot(x, y); if (d < 420 && d > 1) { const push = (1 - d / 420) ** 2 * 26 * (1.2 - one.heavy); ax = (x / d) * push; ay = (y / d) * push; } } if (!this.quiet) { const float = 12 - 7 * one.heavy; const pace = 6.283 / (2.6 + one.heavy * 2.6); ay += Math.sin(t * pace + one.phase) * float * (near ? 0.25 : 1); one.dx += (ax - one.dx) * Math.min(1, dt * 5); one.dy += (ay - one.dy) * Math.min(1, dt * 5); }
      const lean = this.quiet ? 0 : Math.sin(t * (6.283 / (5.2 + one.heavy * 5)) + one.phase) * (3.2 - 2 * one.heavy) * (near ? 0.3 : 1); return { one, s, part: Math.min(1, grown * 2.2) * seen, x: v.x + (one.x + one.dx) * s * v.k, y: v.y + (one.y + one.dy) * s * v.k, turn: (one.turn + lean) * -RAD };
    });
    if (scene.middle) { brush.strokeStyle = this.tie; brush.lineCap = 'round'; for (const { one, s, part, x, y } of list) { const d = Math.hypot(x - v.x, y - v.y); if (d < 2) continue; const [a, b] = [(x - v.x) / d, (y - v.y) / d]; const start = 105 * s * v.k * (frame.phone ? SMALL : 1); const end = Math.max(start, d - 30 * s * v.k); brush.globalAlpha = part * (this.turn ? Math.max(0, 1 - (t - this.turn.from) * 5) : 1) * (one.id === near ? 1 : 1 - (frame.phone ? 1 : 0.86) * this.close_); brush.lineWidth = Math.max(1, 2.5 * v.k * Math.min(s, 1.4)); if (frame.phone && one.id === near && this.close_ > 0.02) { const long = 520 * frame.unit * frame.ratio; const fades = brush.createLinearGradient(x, y, x - a * long, y - b * long); fades.addColorStop(0.55, this.tie); fades.addColorStop(1, bare(this.tie)); brush.strokeStyle = fades; } else brush.strokeStyle = this.tie; brush.beginPath(); brush.moveTo(v.x + a * start, v.y + b * start); brush.lineTo(v.x + a * end, v.y + b * end); brush.stroke(); } brush.globalAlpha = 1; }
    list.sort((a, b) => a.one.wake - b.one.wake); for (const it of list) { if (it.x < -900 * v.k || it.y < -900 * v.k || it.x > this.canvas.width + 900 * v.k || it.y > this.canvas.height + 900 * v.k) continue; this.stone(brush, paper, it.one, it.x, it.y, it.one.size * it.s * v.k * (1 + 0.07 * it.one.wake * (near ? 0 : 1)), it.turn, it.part * (this.turn && this.turn.id !== it.one.id ? Math.max(0, 1 - (t - this.turn.from) * 5) : 1) * (it.one.id === near ? 1 : 1 - this.close_ * (1 - this.beside(it.x, it.y, it.one.size * it.s * v.k * 90))), t); }
    if (scene.middle && !this.turn) { const grown = this.quiet || born ? 1 : curve('b', age / 0.7); const s = this.star * v.k * Math.max(0.03, grown) * gone; brush.globalAlpha = Math.min(1, grown * 2) * seen * (frame.phone ? 1 - this.close_ : 1 - 0.8 * this.close_ * this.overWords(v.x, v.y, 130 * v.k)); brush.drawImage(paper.sparkle, v.x - s / 2, v.y - s / 2, s, s); brush.globalAlpha = 1; }
  }
  private stone(brush: CanvasRenderingContext2D, paper: Paper, one: Body, x: number, y: number, k: number, turn: number, part: number, t: number) {
    const { frame } = this; if (part < 0.01 || !frame) return; const lay = (image: CanvasImageSource, spot: Spot, dx = 0, dy = 0) => brush.drawImage(image, spot[0], spot[1], spot[2], spot[3], (spot[4] - spot[6] / 2) * k + dx, (spot[5] - spot[7] / 2) * k + dy, spot[6] * k, spot[7] * k); const u = frame.unit * frame.ratio; const turned = this.turn?.id === one.id ? Math.min(1, (t - this.turn.from) / 0.7) : 0; brush.save(); brush.translate(x, y); if (turned > 0) { const a = Math.cos(curve('io', turned) * Math.PI); brush.scale(Math.max(0.02, Math.abs(a)), 1); if (a < 0) { const s = Math.max(PENCIL_DARK[one.shape][6], PENCIL_DARK[one.shape][7]) * k * 1.3; brush.globalAlpha = part * (1 - Math.max(0, turned - 0.8) * 4); brush.drawImage(paper.sparkle, -s / 2, -s / 2, s, s); brush.restore(); return; } } brush.rotate(turn);
    // Its light lies behind it, then his drawing, and over it, as it wakes, the real stone.
    if (one.wake > 0.015) { const spot = paper.reals[one.shape]; const edge = (3 + 3 * this.close_) * u; brush.globalAlpha = part * Math.min(1, one.wake * 1.5); brush.shadowColor = this.halo; brush.shadowBlur = 90 * u; lay(paper.shade, spot); brush.shadowBlur = 0; brush.shadowColor = 'transparent'; for (let i = 0; i < 12; i++) lay(paper.shade, spot, Math.cos(i * 0.5236) * edge, Math.sin(i * 0.5236) * edge); }
    if (one.wake < 0.97) { brush.globalAlpha = part * Math.min(1, (0.97 - one.wake) * 12); lay(paper.pencil, paper.pencils[one.shape]); } if (one.wake > 0.015) { brush.globalAlpha = part * Math.min(1, one.wake * 1.1); lay(paper.real, paper.reals[one.shape]); }
    brush.restore(); if (one.wake > 0.02 && !this.near) { const spot = PENCIL_DARK[one.shape]; const low = (Math.hypot(spot[6], spot[7]) / 2) * k * 0.86 + 44 * u; const size = Math.max(14 * frame.ratio, 40 * u); brush.globalAlpha = part * Math.max(0, one.wake * 1.6 - 0.6); brush.fillStyle = this.ink; brush.font = `500 ${size}px "Bricolage Grotesque", sans-serif`; brush.textAlign = 'center'; brush.textBaseline = 'middle'; const under = y + low < this.canvas.height - size; brush.fillText(one.name, x, (under ? y + low : y - low) - 8 * u * (1 - one.wake)); } brush.globalAlpha = 1;
  }
  /** How much of another stone is seen while one stands before one: nothing where something is written, a little elsewhere. */
  private beside(x: number, y: number, r: number): number { const { frame } = this; if (!frame || frame.phone) return 0; const u = frame.unit * frame.ratio; const [cx] = this.middle(); const cy = frame.cy * frame.ratio; const dx = Math.max(0, cx + 180 * u - (x + r), x - r - (cx + 1700 * u)); const dy = Math.max(0, cy - 760 * u - (y + r), y - r - (cy + 560 * u)); return 0.6 * Math.min(1, Math.hypot(dx, dy) / (160 * u)); }
  /** Whether something reaches over the four words. */
  private overWords(x: number, y: number, r: number): number { const { frame } = this; if (!frame) return 0; const c = frame.cell * frame.ratio; return x - r < frame.x0 * frame.ratio + 11 * c && y + r > (frame.y0 + (frame.rows - 8) * frame.cell) * frame.ratio ? 1 : 0; }
  /** Whom the stone one stands before had to do with: small, and far behind it. */
  private distant(brush: CanvasRenderingContext2D, paper: Paper, t: number) {
    const { frame, far } = this; if (!frame || !far.length) return; const part = this.quiet ? 1 : curve('io', (t - this.farFrom - 0.7) / 0.8); if (part <= 0) return; const u = frame.unit * frame.ratio; const wide: readonly (readonly [number, number, number, number, number])[] = frame.phone ? [[930, 560, 0.62, 0.5, 20], [170, 1130, 0.7, 0.5, -30], [900, 1080, 0.55, 0.45, 70]] : [[560, 430, 0.9, 0.6, 0], [330, 1500, 1.05, 0.55, -159], [960, 1890, 0.85, 0.5, -21], [2560, 330, 0.8, 0.5, 0], [3420, 620, 0.7, 0.42, 40]]; const [cx] = this.middle();
    far.slice(0, wide.length).forEach((shape, i) => { const [x, y, size, a, turn] = wide[i]; const spot = paper.pencils[shape]; const k = size * u * (0.4 + 0.6 * part); brush.save(); brush.translate(frame.phone ? x * u + frame.x0 * frame.ratio : cx + (x - 1920) * u, frame.phone ? (frame.y0 + (y / 72) * frame.cell) * frame.ratio : frame.cy * frame.ratio + (y - 1080) * u + Math.sin(t * 0.9 + i * 2) * 5 * u); brush.rotate(turn * -RAD); brush.globalAlpha = a * part; brush.drawImage(paper.pencil, spot[0], spot[1], spot[2], spot[3], (-spot[6] / 2) * k, (-spot[7] / 2) * k, spot[6] * k, spot[7] * k); brush.restore(); });
  }
}
