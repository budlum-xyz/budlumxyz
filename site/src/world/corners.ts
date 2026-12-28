/**
 * The petals that stand open where the light comes from, as on every page of
 * Garden 1.2 (budlum.com, src/own/ground.ts): they gather in the corners,
 * above on the right and below on the left, and there are fewer of them the
 * further in they are. There the page lies still; here the land goes on under
 * it. So each cube asks again how near it is to a corner, and opens or closes
 * on its way.
 */
import { clamp } from '../own/shapes.ts';

/** Some number between 0 and 1 for each cube of the land, always the same. */
const noted = (x: number, y: number) => { let h = Math.imul(x | 0, 374_761_393) + Math.imul(y | 0, 668_265_263); h = Math.imul(h ^ (h >>> 13), 1_274_126_177); return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296; };
const soft = (u: number) => { const k = clamp(u); return k * k * (3 - 2 * k); };
/** How far a cube of the land is open, when it lies at `c`, `r` on a page of so many cubes. */
export function openAt(x: number, y: number, c: number, r: number, columns: number, rows: number): number {
  const right = columns - 1 - c; const low = rows - 1 - r; const edge = Math.max(0, 1 - Math.min(c, right, r, low) / 3.2) * 0.5;
  const tr = Math.hypot(right / (columns * 0.3), r / (rows * 0.42)); const bl = Math.hypot(c / (columns * 0.3), low / (rows * 0.42)); const tl = Math.hypot(c / (columns * 0.2), r / (rows * 0.22)); const br = Math.hypot(right / (columns * 0.24), low / (rows * 0.26));
  const q = Math.max(1 - tr, 1 - bl, 0.55 - tl * 0.55, 0.8 - br * 0.8, 0); if (q <= 0 && edge <= 0) return 0; const near = (noted(x + 1, y) + noted(x, y + 1) + noted(x, y)) / 3; const over = (q * 0.62 + edge * 0.5) * 0.82 - near; if (over <= 0) return 0;
  const s = q + edge * 0.8; return soft(over / 0.05) * (0.32 + 0.3 * soft((s - 0.34) / 0.16) + 0.38 * soft((s - 0.62) / 0.2));
}
/** Which columns and rows of a page can have one at all: the middle of it is never asked. */
export const mayOpen = (c: number, r: number, columns: number, rows: number) => c < 3.4 || r < 3.4 || c > columns - 4.4 || r > rows - 4.4 || (c > columns * 0.69 && r < rows * 0.43) || (c < columns * 0.31 && r > rows * 0.57) || (c < columns * 0.21 && r < rows * 0.23) || (c > columns * 0.75 && r > rows * 0.73);
