/**
 * Where the stones of a map lie, in cubes from its middle, `y` down. Round a
 * wallet the first thirteen lie as he laid them in his drawing; whoever comes
 * after finds the nearest free place further out.
 */
import { chance, numberOf } from '../../../shared/chance.ts';

export type Laid = { x: number; y: number; /** The side of a square as large as the stone. */ size: number; shape: number };
/** His stones round the sparkle: which shape, and where its middle is. */
const HIS: readonly (readonly [shape: number, x: number, y: number])[] = [[3, 4.71, 2.63], [6, -4.34, -4], [2, 2.5, -5.46], [10, -4.32, 4.27], [4, 7.22, 0.97], [9, -7.64, 1.2], [1, -0.22, 4.45], [0, 7.74, -3.26], [11, 2.82, 5.41], [7, -7.77, 3.87], [5, 6.44, -6.09], [12, -5, 7.51], [8, -7.95, 6.79]];
const free = (all: readonly Laid[], x: number, y: number, r: number, gap: number) => all.every((one) => Math.hypot(one.x - x, one.y - y) > one.size / 2 + r + gap);
/** The nearest free place to `x`, `y`, further from the middle first. */
function settle(all: readonly Laid[], x: number, y: number, r: number, gap: number, turn: number): [number, number] { for (let i = 0; i < 900; i++) { const far = 0.34 * Math.sqrt(i); const a = turn + i * 2.399963; const [px, py] = [x + Math.cos(a) * far * 1.6, y + Math.sin(a) * far]; if (free(all, px, py, r, gap)) return [px, py]; } return [x, y]; }

/** Everybody one wallet had to do with; `weight` says how large each stone is, from 0 to 1. */
export function round(weights: readonly number[], middle = 2.7): Laid[] {
  const out: Laid[] = [{ x: 0, y: 0, size: middle, shape: -1 }];
  weights.forEach((weight, i) => { const size = 1.25 + 1.15 * Math.sqrt(Math.max(0, Math.min(1, weight))); const his = HIS[i]; if (his) { out.push({ x: his[1], y: his[2], size, shape: his[0] }); return; } const next = chance(i * 77 + 5); const turn = i * 2.399963; const far = 9 + (i - HIS.length) * 0.16; const [x, y] = settle(out, Math.cos(turn) * far * 1.35, Math.sin(turn) * far * 0.82, size / 2, 0.55, next() * 6); out.push({ x, y, size, shape: Math.floor(next() * 13) }); });
  return out.slice(1);
}
/** Those a stone had to do with, beyond it: they fan out away from the middle. */
export function branch(all: readonly Laid[], from: Laid, count: number): Laid[] {
  const out: Laid[] = []; const base = Math.atan2(from.y, from.x); const lying = [...all];
  for (let i = 0; i < count; i++) { const a = base + (count === 1 ? 0 : (i / (count - 1) - 0.5) * 1.9); const [x, y] = settle(lying, from.x + Math.cos(a) * 4.4, from.y + Math.sin(a) * 4, 0.7, 0.35, a); const one = { x, y, size: 1.35, shape: (i * 5 + 3) % 13 }; out.push(one); lying.push(one); } return out;
}
/** Everybody who holds a token: as large as the share, those who sent it to each other side by side. The largest of each heap is a sparkle, and so is whoever lies alone. */
export function heaps(shares: readonly number[], ties: readonly (readonly [from: number, to: number, times: number])[]): Laid[] {
  const near: Set<number>[] = shares.map(() => new Set()); for (const [a, b] of ties) if (shares[a] !== undefined && shares[b] !== undefined) { near[a].add(b); near[b].add(a); } const most = Math.sqrt(shares[0] || 1); const sizes = shares.map((share) => 0.62 + 3.1 * (Math.sqrt(share) / most)); const out: (Laid | null)[] = shares.map(() => null); const lying: Laid[] = [];
  const lay = (i: number, x: number, y: number, head: boolean) => { const next = chance(i * 131 + 17); const [px, py] = settle(lying, x, y, sizes[i] / 2, head ? 0.7 : 0.42, next() * 6.28); const one: Laid = { x: px, y: py, size: sizes[i], shape: head ? -1 : (i * 5 + 2) % 13 }; out[i] = one; lying.push(one); };
  shares.forEach((_, i) => { if (out[i]) return; const next = chance(i * 53 + 9); const far = lying.length ? 2 + Math.sqrt(lying.length) * 1.5 : 0; const a = i * 2.399963 + next() * 0.6; lay(i, Math.cos(a) * far * 1.35, Math.sin(a) * far * 0.74, true); const heap = [i]; while (heap.length) { const at = heap.shift() as number; const own = out[at]; if (!own) continue; for (const other of [...near[at]].sort((p, q) => p - q)) if (!out[other]) { const b = numberOf(`${at} ${other}`) % 628 / 100; lay(other, own.x + Math.cos(b) * (own.size / 2 + sizes[other] / 2 + 0.6) * 1.5, own.y + Math.sin(b) * (own.size / 2 + sizes[other] / 2 + 0.6), false); heap.push(other); } } });
  return out.map((one) => one ?? { x: 0, y: 0, size: 0.6, shape: -1 });
}
export type Bounds = { left: number; right: number; top: number; low: number };
export const boundsOf = (all: readonly Laid[]): Bounds => all.reduce((had, { x, y, size }) => ({ left: Math.min(had.left, x - size * 0.75), right: Math.max(had.right, x + size * 0.75), top: Math.min(had.top, y - size * 0.75), low: Math.max(had.low, y + size * 0.75) }), { left: -1, right: 1, top: -1, low: 1 });
