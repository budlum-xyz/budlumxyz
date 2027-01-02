/**
 * How the page is divided. The design is drawn on 64 by 36 cubes, and on 14
 * by 32 for a phone; here it is told how large a cube is and where it stands
 * on this screen. A cube is a whole number of the screen's points wide, which
 * keeps every line sharp, and the page and the land stand on the same lines:
 * a place for something is made by taking cubes away.
 */
export type Edges = { top: number; right: number; bottom: number; left: number };
export type Frame = {
  width: number; height: number; /** Points of the screen to one of the page. */ ratio: number;
  /** A cube in the page's measure, and one unit of the drawing: a cube is 60 of them, on a phone 72. */ cell: number; unit: number;
  /** Whole cubes beside and above each other, and where the first of them begins. */ columns: number; rows: number; x0: number; y0: number;
  /** The row whose upper line is the 0 of the land, and that point on the page. */ mid: number; cx: number; cy: number;
  phone: boolean;
};
export const DRAWN = { wide: { columns: 64, rows: 36, unit: 60, mid: 18 }, phone: { columns: 14, rows: 32, unit: 72, mid: 14 } } as const;
const between = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** A cube never gets larger than it does in Garden: a larger window sees more of the land, not larger signs. */
const LARGEST = 34;
/** So many points are painted at most, and never more than the screen has: a page that is made small in the browser is a very large one, and would need many times the room of what is seen of it. */
const MOST = 24_000_000;
const NONE: Edges = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * How many points of the screen a cube is wide. As many as it would like, or a
 * few more or less, so that whole cubes fill the page from one side to the
 * other: what would be left over at the sides is what one sees as a grid that
 * lies a little off.
 */
function sized(wish: number, wide: number, high: number, most: number): number {
  const own = Math.max(1, Math.floor(wish + 0.02)); let best = own; let least = Infinity; for (let n = Math.ceil(wish * 0.915); n <= Math.min(most, Math.max(own, Math.min(Math.floor(high / 35.5), Math.floor(wish * 1.07)))); n++) { const rest = wide - 2 * Math.floor(wide / n / 2 + 0.001) * n; const cost = rest / n + Math.abs(n / wish - 1) * 4; if (cost <= least) { least = cost; best = n; } } return best;
}
export function frameOf(width: number, height: number, dense: number, edges: Edges = NONE): Frame {
  const ratio = Math.min(2, Math.max(0.25, dense || 1), Math.sqrt(MOST / Math.max(1, width * height))); const wide = width - edges.left - edges.right; const high = height - edges.top - edges.bottom;
  const phone = (wide < 900 && high >= wide * 0.9) || (wide < 640 && high >= 480);
  const wish = phone ? between(Math.min(wide / 15, high / 32), 15, LARGEST) : between(Math.min(wide / 66, high / 37), Math.max(14, Math.min(22.5, high / 26, wide / 54)), LARGEST);
  const cell = (phone ? Math.max(1, Math.floor(wish * ratio + 0.02)) : sized(wish * ratio, Math.round(wide * ratio), high * ratio, LARGEST * ratio)) / ratio; const columns = 2 * Math.floor(wide / cell / 2 + 0.01); const rows = Math.max(12, Math.floor(high / cell + 0.02));
  const snap = (v: number) => Math.round(v * ratio) / ratio; const x0 = edges.left + snap((wide - columns * cell) / 2); /** The first line of cubes is whole: the grid begins at the upper edge. */ const y0 = edges.top;
  /** The line that is nearest to the middle of the page. */ const mid = phone ? Math.ceil((4 + rows - 9) / 2) : Math.round(high / 2 / cell);
  return { width, height, ratio, cell, unit: cell / (phone ? DRAWN.phone.unit : DRAWN.wide.unit), columns, rows, x0, y0, mid, cx: x0 + (columns / 2) * cell, cy: y0 + mid * cell, phone };
}
/** Written on the root, for everything of the page that stands on the cubes. */
export function sayFrame({ cell, unit, x0, y0, cx, cy, phone }: Frame) {
  const root = document.documentElement; for (const [name, value] of [['--c', cell], ['--u', unit], ['--x0', x0], ['--y0', y0], ['--cx', cx], ['--cy', cy]] as const) root.style.setProperty(name, `${value}px`); root.dataset.shape = phone ? 'phone' : 'wide';
}

/** Which edge something keeps to when the page is larger or smaller than the drawing: across `l c r`, and down `t m b`. */
export type Hold = `${'t' | 'm' | 'b'}${'l' | 'c' | 'r'}`;
/** How many cubes the drawing is moved on this page. */
export function moved(frame: Frame, hold: Hold): [columns: number, rows: number] {
  const drawn = frame.phone ? DRAWN.phone : DRAWN.wide; const across = frame.columns - drawn.columns;
  return [frame.phone ? across / 2 : hold[1] === 'l' ? 0 : hold[1] === 'r' ? across : across / 2, hold[0] === 't' ? 0 : hold[0] === 'b' ? frame.rows - drawn.rows : frame.mid - drawn.mid];
}
/** A point of the drawing on the page. */
export function pointOf(frame: Frame, hold: Hold, x: number, y: number): [x: number, y: number] {
  const [a, b] = moved(frame, hold); const start = frame.phone ? 0.5 : 0; const unit = frame.phone ? 72 : 60; return [frame.x0 + (x / unit - start + a) * frame.cell, frame.y0 + (y / unit + b) * frame.cell];
}
/** Cubes of the page: first column and row, how many columns and rows. */
export type Hole = readonly [column: number, row: number, columns?: number, rows?: number];
/** Cubes of the drawing as cubes of the page. A phone's drawing counts from one, for half a cube stands before the first. */
export const holesOf = (frame: Frame, hold: Hold, holes: readonly Hole[]): Hole[] => { const [a, b] = moved(frame, hold); const start = frame.phone ? 1 : 0; return holes.map(([c, r, w = 1, h = 1]) => [c - start + a, r + b, w, h]); };
/** One number for a cube of the page. */
export const spotKey = (column: number, row: number) => (row + 512) * 4096 + (column + 512);
export function cellsOf(holes: readonly Hole[]): [number, number][] { const seen = new Set<number>(); const out: [number, number][] = []; for (const [c, r, w = 1, h = 1] of holes) for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) { const key = spotKey(x, y); if (!seen.has(key)) { seen.add(key); out.push([x, y]); } } return out; }
