/**
 * The ground folds and is a room. Where the page has its middle line, the land
 * goes back into a corner; its left and its right half are the walls, with the
 * same cubes on the same lines, and what lay below is taken away until there
 * is nothing but a plain floor. Upright strips of a flat picture of each wall
 * are enough for it: on one of them everything is equally far away.
 */
import { CUBE, PETALS, type Hole } from '../own/ground.ts';
import { clamp, mix } from '../own/shapes.ts';
import { curve } from '../own/time.ts';
import { colourOf } from '../own/colour.ts';
import { chance } from '../../../shared/chance.ts';
import type { Frame } from './frame.ts';

type Lit = { from: number; hold: number; part: number };
type Side = 0 | 1;
export class Room {
  private readonly canvas: HTMLCanvasElement; private readonly pen: CanvasRenderingContext2D; private readonly walls: [HTMLCanvasElement, HTMLCanvasElement]; private frame: Frame | null = null; private skin = { grid: '', opened: '', ground: '', shade: '' }; private readonly petals = new Path2D(PETALS);
  private columns = 0; private above = 0; private floor = 0; private dense = 1; private noise: number[] = []; private gone = new Set<number>(); private readonly lit = new Map<number, Lit>(); private readonly dirty = new Set<number>(); private whole = true; private tile: HTMLCanvasElement | null = null; private leaf: HTMLCanvasElement | null = null; private under = -1; private from = 0; private way: 1 | 0 = 1; private long = 0.95; private start = 0; private holes: readonly Hole[] = []; private last = -1; quiet = false;
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; const pen = canvas.getContext('2d'); if (!pen) throw new Error('no canvas'); this.pen = pen; this.walls = [document.createElement('canvas'), document.createElement('canvas')]; }
  size(frame: Frame) {
    this.frame = frame; this.canvas.width = Math.round(frame.width * frame.ratio); this.canvas.height = Math.round(frame.height * frame.ratio); this.dense = Math.min(1.5, frame.ratio); const { depth, eye } = this.shape(1); const k = this.far / (this.far + depth); this.columns = Math.ceil(Math.hypot(frame.width / 2, depth) / frame.cell) + 2; this.above = Math.ceil((eye / k - eye) / frame.cell) + 2; this.floor = Math.round(frame.rows * (frame.phone ? 0.7 : 0.72));
    for (const wall of this.walls) { wall.width = Math.ceil(this.columns * frame.cell * this.dense); wall.height = Math.ceil((this.above + frame.rows + 1) * frame.cell * this.dense); } const next = chance(77); this.noise = Array.from({ length: (this.columns + 1) * (this.above + frame.rows + 2) * 2 }, next); this.tile = null; this.leaf = null; this.whole = true; this.gone.clear(); this.last = -1;
  }
  dress(place: Element) { this.skin = { grid: colourOf('grid', place), opened: colourOf('opened', place), ground: colourOf('ground', place), shade: colourOf('shade', place) }; this.tile = null; this.leaf = null; this.whole = true; }
  /** It opens, or the land lies flat again. */
  turn(open: boolean, t: number) { const now = this.at(t); this.start = now; this.way = open ? 1 : 0; this.from = t; this.long = this.quiet ? 0.001 : Math.max(0.3, 0.95 * Math.abs(this.way - now)); }
  at(t: number) { return mix(this.start, this.way, curve('d', clamp((t - this.from) / this.long))); }
  /** How far away one looks at it from, in the measure of the page. */
  private get far() { return (this.frame?.width ?? 1) * (this.frame?.phone ? 2 : 1.12); }
  private shape(p: number) { const { width, height, phone } = this.frame ?? { width: 1, height: 1, phone: false }; return { depth: width * (phone ? 1.7 : 0.86) * p, eye: height * 0.4 }; }
  /** For a place `x` beside the middle line: how far along the wall it is, and how large things are there. */
  private along(x: number, depth: number): [along: number, size: number] { const half = (this.frame?.width ?? 2) / 2; const long = Math.hypot(half, depth); const [a, b] = [half / long, depth / long]; const s = (x * (this.far + depth)) / (a * this.far + x * b); return [s, this.far / (this.far + depth - s * b)]; }
  /** Where the floor begins at the middle, on the page. */
  corner(t = Infinity): number { const { frame } = this; if (!frame) return 0; const { depth, eye } = this.shape(t === Infinity ? 1 : this.at(t)); const [, k] = this.along(0, depth); return eye + (frame.y0 + this.floor * frame.cell - eye) * k; }

  private index(side: Side, column: number, row: number) { return ((row + this.above) * this.columns + column) * 2 + side; }
  private read(index: number): [Side, number, number] { const side = (index % 2) as Side; const n = (index - side) / 2; return [side, n % this.columns, Math.floor(n / this.columns) - this.above]; }
  /** The cube on a wall that a place of the page belongs to. */
  private cubeAt(px: number, py: number, t: number): [Side, number, number] | null { const { frame } = this; if (!frame) return null; const { depth, eye } = this.shape(this.at(t)); const side: Side = px < frame.cx ? 0 : 1; const [s, k] = this.along(Math.abs(px - frame.cx), depth); const row = Math.floor(((py - eye) / k + eye - frame.y0) / frame.cell); const column = Math.floor(s / frame.cell); return row >= this.floor || column >= this.columns || row < -this.above ? null : [side, column, row]; }
  touch(px: number, py: number, t: number) { const at = this.cubeAt(px, py, t); const index = at ? this.index(...at) : -1; if (index === this.under) return; const old = this.lit.get(this.under); if (old) old.hold = Math.max(0.1, t - old.from - 0.3); this.under = index; if (index >= 0) this.lit.set(index, { from: t, hold: Infinity, part: 1 }); }
  wave(px: number, py: number, t: number) { const at = this.cubeAt(px, py, t); if (!at) return; const [side, column, row] = at; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = Math.hypot(i, j); if (d > 6.4) continue; let [on, c]: [Side, number] = [side, column + i]; if (c < 0) { on = side ? 0 : 1; c = -c - 1; } const r = row + j; if (c >= this.columns || r >= this.floor || r < -this.above) continue; this.lit.set(this.index(on, c, r), { from: t + d * 0.055, hold: 0, part: 1 - d / 7.4 }); } }

  /** Whole cubes are missing on the walls wherever something of the page stands. */
  private cover(p: number, t: number) {
    const { frame } = this; if (!frame) return; const { depth, eye } = this.shape(p); const next = new Set<number>(); const falls = this.quiet ? Infinity : Math.max(0, t - this.from) / 0.018; const sinks = this.way ? falls : Infinity; const boxes = this.holes.map(([c, r, w, h]) => [frame.x0 + c * frame.cell, frame.y0 + r * frame.cell, frame.x0 + (c + w) * frame.cell, frame.y0 + (r + h) * frame.cell]); const half = frame.width / 2; const long = Math.hypot(half, depth); const [a, b] = [half / long, depth / long]; const edge = (s: number): [number, number] => { const k = this.far / (this.far + depth - s * b); return [s * a * k, k]; };
    for (let column = 0; column < this.columns; column++) { const [x1, k1] = edge(column * frame.cell); const [x2, k2] = edge((column + 1) * frame.cell); if (x1 > half + 2) break; const k = Math.max(k1, k2); for (let row = -this.above; row <= frame.rows; row++) {
      if (row >= this.floor && (this.way ? frame.rows - row < sinks : p > (frame.rows - row) / (frame.rows - this.floor + 1) * 0.8)) { next.add(this.index(0, column, row)); next.add(this.index(1, column, row)); continue; }
      const [y1, y2] = [eye + (frame.y0 + row * frame.cell - eye) * k, eye + (frame.y0 + (row + 1) * frame.cell - eye) * k]; for (const [left, top, right, low] of boxes) { if (y2 - 1 <= top || y1 + 1 >= low) continue; if (frame.cx + x1 + 1 < right && frame.cx + x2 - 1 > left) next.add(this.index(1, column, row)); if (frame.cx - x2 + 1 < right && frame.cx - x1 - 1 > left) next.add(this.index(0, column, row)); }
    } }
    for (const one of next) if (!this.gone.has(one)) this.dirty.add(one); for (const one of this.gone) if (!next.has(one)) this.dirty.add(one); this.gone = next;
  }
  private pieces() {
    const { frame, dense, skin } = this; if (!frame) return; const size = frame.cell * dense; const make = (draw: (pen: CanvasRenderingContext2D, px: number) => void) => { const made = document.createElement('canvas'); const px = Math.max(8, Math.round(size)); made.width = made.height = px; const pen = made.getContext('2d'); if (pen) draw(pen, px); return made; };
    this.tile ??= make((pen, px) => { const half = Math.max(1, Math.round(dense / 2)); pen.fillStyle = skin.grid; pen.fillRect(0, 0, px, half); pen.fillRect(0, half, half, px - half); if (dense >= 1.5) { pen.fillRect(px - half, half, half, px - half); pen.fillRect(half, px - half, px - 2 * half, half); } pen.scale(px / CUBE, px / CUBE); pen.clip(this.petals); pen.strokeStyle = skin.grid; pen.lineWidth = (1.5 * dense * CUBE) / px; pen.stroke(this.petals); });
    this.leaf ??= make((pen, px) => { pen.scale(px / CUBE, px / CUBE); pen.fillStyle = skin.opened; pen.fill(this.petals); });
  }
  private paintCube(index: number, t: number) {
    const { frame, dense, tile, leaf } = this; if (!frame || !tile || !leaf) return; const [side, column, row] = this.read(index); const pen = this.walls[side].getContext('2d'); if (!pen) return; const size = frame.cell * dense; const [x, y] = [column * size, (row + this.above) * size]; pen.clearRect(x, y, size, size); if (this.gone.has(index)) return; pen.drawImage(tile, x, y, size, size);
    const c = side ? frame.columns / 2 + column : frame.columns / 2 - 1 - column; const { columns, rows } = frame; const [cc, rr] = [clamp(c, 0, columns - 1), clamp(row, 0, rows - 1)]; const edge = Math.max(0, 1 - Math.min(cc, columns - 1 - cc, rr) / 3.2) * 0.5; const q = Math.max(1 - Math.hypot((columns - 1 - cc) / (columns * 0.32), rr / (rows * 0.46)), 0.75 - Math.hypot(cc / (columns * 0.26), rr / (rows * 0.3)) * 0.75, 0); const n = this.noise; const near = (n[index] + (n[index + 2] ?? 0) + (n[index + this.columns * 2] ?? 0)) / 3; const s = q + edge * 0.8; const rest = near < (q * 0.62 + edge * 0.5) * 0.82 ? (s > 0.72 ? 1 : s > 0.42 ? 0.62 : 0.32) : 0; if (rest) { pen.globalAlpha = rest; pen.drawImage(leaf, x, y, size, size); }
    const lit = this.lit.get(index); if (lit && t >= lit.from) { const u = t - lit.from; const over = clamp((u - 0.36 - lit.hold) / 0.7); const alpha = lit.part * (1 - curve('s', over)) - rest; const w = size * (0.2 + 0.8 * curve('b', clamp(u / 0.36))) * (1 - 0.6 * over); if (alpha > 0.01) { pen.globalAlpha = alpha; pen.drawImage(leaf, x + (size - w) / 2, y + (size - w) / 2, w, w); } } pen.globalAlpha = 1;
  }
  /** One picture; whether there will be another right after it. */
  draw(t: number, holes: readonly Hole[]): boolean {
    const { frame, pen } = this; if (!frame) return false; const p = this.at(t); const moves = t < this.from + Math.max(this.long, 0.5); this.pieces(); if (moves || holes !== this.holes || this.last !== p || this.whole) { this.holes = holes; this.cover(p, t); }
    if (this.whole) { for (let i = 0; i < this.columns * (this.above + frame.rows + 1) * 2; i++) this.dirty.add(i); this.whole = false; } let acts = false; for (const [index, lit] of this.lit) { if (t > lit.from + 1.2 + lit.hold) this.lit.delete(index); else if (lit.hold !== Infinity || t < lit.from + 0.5) acts = true; if (t >= lit.from) this.dirty.add(index); }
    if (!this.dirty.size && this.last === p && !moves) return acts; for (const index of this.dirty) this.paintCube(index, t); this.dirty.clear(); this.last = p;
    const { ratio, width, height } = frame; const { depth, eye } = this.shape(p); pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, width, height); pen.imageSmoothingQuality = 'medium'; const step = 1; const top = frame.y0 - this.above * frame.cell; const tall = this.walls[0].height / this.dense; const reach = Math.max(frame.cx, width - frame.cx);
    for (let x = 0; x < reach; x += step) { const [s, k] = this.along(x + step / 2, depth); const [s1] = this.along(x, depth); const [s2] = this.along(x + step, depth); const wide = Math.max(1, (s2 - s1) * this.dense); const [y, h] = [eye + (top - eye) * k, tall * k]; const sx = Math.min(this.walls[0].width - wide, s1 * this.dense); void s; pen.drawImage(this.walls[1], sx, 0, wide, this.walls[1].height, frame.cx + x, y, step + 0.4, h); pen.drawImage(this.walls[0], sx, 0, wide, this.walls[0].height, frame.cx - x - step, y, step + 0.4, h); }
    if (p > 0.01) {
      // It is a little darker where the walls meet, and the floor is as plain as the ground is.
      const dim = pen.createLinearGradient(0, 0, width, 0); const at = (share: number) => this.skin.shade.replace(/[\d.]+\)$/, (had) => `${(Number.parseFloat(had) * share * p).toFixed(3)})`); for (const [where, share] of [[0, 0], [0.34, 0.06], [0.5, 0.55], [0.66, 0.06], [1, 0]] as const) dim.addColorStop(where, at(share)); pen.fillStyle = dim; pen.fillRect(0, 0, width, height);
      const line = (x: number) => eye + (frame.y0 + this.floor * frame.cell - eye) * this.along(Math.abs(x - frame.cx), depth)[1]; pen.globalAlpha = clamp(p * 1.6 - 0.3); pen.fillStyle = this.skin.ground; pen.beginPath(); pen.moveTo(0, line(0)); for (let x = 0; x <= width; x += width / 48) pen.lineTo(x, line(x)); pen.lineTo(width, height); pen.lineTo(0, height); pen.closePath(); pen.fill(); pen.globalAlpha = 1;
    }
    return moves || acts;
  }
}
