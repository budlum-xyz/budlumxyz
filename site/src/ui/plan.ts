/** Where everything stands on the page, in its cubes: as in the drawings on a page of 64 by 36, and with the same distances from the edges on any other. */
import type { Hole } from '../own/ground.ts';
import type { Frame } from '../world/frame.ts';

export type Plan = { mid: number; logo: Hole; search: Hole; /** Under the search, for what was found. */ found: Hole; sparkle: Hole; cubes: Hole; ring: Hole; /** The four words where there is no room for them on the page itself. */ inner: Hole; more: Hole; words: readonly [column: number, row: number]; key: Hole; turned: Hole; /** What stands open on the right, as large as it can be. */ panel: Hole; /** How many cubes it takes from the land beside it. */ side: number; /** A page that stands upright and is no phone: beside a panel there is no room, so what is large lies above and the panel under it, from this row on. */ under: number; /** The clearing for stones, NFTs and lists. */ clearing: Hole; /** What is said to whoever is here for the first time. */ hint: Hole; /** Where the name of a full place begins, and the first row under it. */ title: readonly [column: number, row: number]; first: number; foot: readonly [column: number, row: number] };
export function planOf({ columns, rows, cell, phone, low }: Frame, menu = false): Plan {
  const mid = columns / 2; const logo: Hole = [mid - 4, 1, 8, 1];
  if (phone) {
    const top = menu ? 17 : 6; return { mid, logo: [1, 1, 8, 1], search: [1, 3, 16, 2], found: [1, 6, 16, rows - 10], sparkle: [columns - 4, 0, 3, 3], cubes: [columns - 7, 6, 6, 2], ring: [columns - 7, 8, 6, 6], inner: [1, 6, 9, 8], more: [1, 14, 16, 2], words: [1, 6], key: [mid - 2, rows - 3, 4, 1], turned: [mid - 1, rows - 4, 2, 3], panel: [1, top, 16, rows - top - 4], side: 0, under: 0, clearing: [1, 6, 16, rows - 10], title: [1, 5], first: 8, hint: [1, rows - 7, 16, 2], foot: [1, rows - 1] };
  }
  if (low) {
    // The name and the search beside each other, so that the height is left for what one came for.
    const wide = Math.min(16, Math.floor(columns - mid - 3)); const start = columns - 1 - wide; const top = menu ? 8 : 3; return { mid, logo: [1, 1, 8, 1], search: [10, 1, columns - 18, 1], found: [10, 3, columns - 18, rows - 5], sparkle: [columns - 4, 0, 3, 3], cubes: [columns - 7, 1, 3, 1], ring: [columns - 6, 3, 5, 5], inner: [0, 0, 0, 0], more: [columns - 11, 4, 5, 3], words: [1, rows - 5], key: [mid - 2, rows - 2, 4, 1], turned: [mid - 1, rows - 3, 2, 3], panel: [start, top, wide, rows - top - 2], side: wide + 1, under: 0, clearing: [1, 3, columns - 2, rows - 6], title: [1, 3], first: 5, hint: [mid - 9, rows - 4, 18, 1], foot: [columns - 1, rows - 1] };
  }
  const wide = Math.min(20, Math.max(14, Math.round(452 / cell))); const field = Math.min(24, columns - 12); const top = menu ? 8 : 4; const start = columns - 3 - wide;
  return {
    mid, logo, search: [mid - field / 2, 3, field, 1], found: [mid - field / 2, 5, field, rows - 10], sparkle: [columns - 4, 0, 3, 3], cubes: [columns - 7, 1, 3, 1], ring: [columns - 8, 2, 5, 5], inner: [0, 0, 0, 0], more: [columns - 13, columns < 50 ? 5 : 3, 5, 3], words: [3, rows - 7], key: [mid - 2, rows - 3, 4, 1], turned: [mid - 1, rows - 4, 2, 3],
    panel: [start, top, wide, rows - top - 4], side: wide + 3, under: columns - wide - 6 < 20 ? 6 + Math.floor((rows - 11) / 2) : 0, clearing: [2, 5, columns - 4, rows - 13], title: [3, 5], first: 7, hint: [mid - 12, Math.floor(rows / 2) + 8, 24, 1], foot: [columns - 3, rows - 2],
  };
}
