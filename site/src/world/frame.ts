/**
 * How the page is divided. The cubes of the page and those of the land are the
 * same size where the land lies still, and stand on the same lines, so that a
 * place for something can be made by taking cubes of the land away. A cube is
 * a whole number of the screen's points wide: that keeps every line sharp.
 */
import { cells } from '../own/cells.ts';

export type Frame = {
  width: number; height: number; /** Points of the screen to one of the page. */ ratio: number;
  /** A cube in points of the screen, and in the page's measure. */ px: number; cell: number;
  /** Whole cubes beside and above each other, and where the first of them begins. */ columns: number; rows: number; x0: number; y0: number;
  /** The middle, on a line between two cubes. */ cx: number; cy: number; /** Half a cube down where the rows are odd. */ half: number;
  phone: boolean; /** Wide and with little height, as a phone that lies on its side. */ low: boolean;
};
/** What is pressed is one cube high, so with a pointer a cube is at least this large. */
const PRESS = 24;
/** What a phone keeps for itself at its edges: a notch, the bar one swipes home with. */
export type Edges = { top: number; right: number; bottom: number; left: number };
export function frameOf(width: number, height: number, dense: number, { top, right, bottom, left }: Edges = { top: 0, right: 0, bottom: 0, left: 0 }): Frame {
  const ratio = Math.min(2, Math.max(1, dense || 1)); const { columns: many, phone } = cells(width, height); const [wide, high] = [width - left - right, height - top - bottom]; const columns = phone ? many : Math.min(many, 2 * Math.floor(wide / PRESS / 2)); const px = Math.max(8, Math.floor((wide * ratio) / columns + 0.02)); const cell = px / ratio; const rows = Math.max(12, Math.floor(high / cell + 0.02));
  const start = (all: number, many: number) => Math.round(((all - many * cell) / 2) * ratio) / ratio; const [x0, y0] = [left + start(wide, columns), top + start(high, rows)];
  return { width, height, ratio, px, cell, columns, rows, x0, y0, cx: x0 + (columns / 2) * cell, cy: y0 + (rows / 2) * cell, half: rows % 2 ? 0.5 : 0, phone, low: !phone && rows < 23 };
}
/** Written on the root, for everything of the page that stands on the cubes. */
export function sayFrame({ cell, columns, rows, x0, y0 }: Frame) {
  const { style } = document.documentElement; for (const [name, value] of [['--c', `${cell}px`], ['--r', `${cell}px`], ['--x0', `${x0}px`], ['--y0', `${y0}px`], ['--columns', columns], ['--rows', rows]] as const) style.setProperty(name, String(value));
}
