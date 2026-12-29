/**
 * The way one went from stone to stone. What it began at stands at one end,
 * every stone one was before stays on its thread, small and closed, and only
 * the one that is open is large and has its own round it. Whoever goes back to
 * one of them and on to another stone from there, has a branch.
 */
/** One stone on the way: which one before it leads to it, or -1 for what all of it hangs on. */
export type Knot = { from: number };
export type Measures = { /** Round the open one: how far its own ones reach. */ ring: number; /** From the open one to the next, and between two that are closed. */ long: number; short: number; /** How large a closed one is, and what it hangs on. */ small: number; hub: number; /** What is written under one. */ said: number };
export const MEASURES: { wide: Measures; phone: Measures } = { wide: { ring: 500, long: 640, short: 268, small: 168, hub: 270, said: 60 }, phone: { ring: 300, long: 392, short: 176, small: 112, hub: 170, said: 48 } };
export type Room = { left: number; top: number; right: number; bottom: number };
export type Spot = { x: number; y: number };
export type Laid = { /** What it hangs on first, then every stone, in the points of the page. */ hub: Spot; spots: Spot[]; /** How large one unit is, and how small one may go to see all of it. */ scale: number; whole: number };

const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)); const keep = (v: number, low: number, up: number) => (low > up ? (low + up) / 2 : Math.min(up, Math.max(low, v)));
/** Which way each thread goes. It stays when others are opened: nobody loses their place. */
export function ways(knots: readonly Knot[], first: number, phone: boolean): number[] {
  const out: number[] = []; const at: Spot[] = []; const along = phone ? (Math.sin(first) < 0 ? -Math.PI / 2 : Math.PI / 2) : Math.cos(first) < 0 ? Math.PI : 0;
  const root = { x: 0, y: 0 }; const free = (spot: Spot) => [root, ...at].reduce((least, had) => Math.min(least, Math.hypot(spot.x - had.x, spot.y - had.y)), Infinity);
  knots.forEach(({ from }, i) => {
    if (i === 0) { out.push(first); at.push({ x: Math.cos(first), y: Math.sin(first) }); return; }
    const start = from < 0 ? root : at[from]; const before = from < 0 ? turned(first + Math.PI) : out[from]; const lean = Math.sin(turned(before - along)) > 0 ? -1 : 1; const back = turned(before + Math.PI);
    /** On in a wave; whoever finds that taken goes aside. */ const wishes = [along + lean * 0.5, along - lean * 0.6, before + 1.25, before - 1.25, before + 1.9, before - 1.9, before + 0.7, before - 0.7];
    let best = wishes[0]; let most = -1; for (const wish of wishes) { if (Math.abs(turned(wish - back)) < 0.9) continue; const room = Math.min(0.94, free({ x: start.x + Math.cos(wish), y: start.y + Math.sin(wish) })); if (room > most + 0.02) { most = room; best = wish; } }
    out.push(turned(best)); at.push({ x: start.x + Math.cos(best), y: start.y + Math.sin(best) });
  }); return out;
}
/** Where each of them stands when `open` is open: all of it in the room, or at least the open one with everybody round it. */
export function laidOf(knots: readonly Knot[], open: number, first: number, room: Room, unit: number, phone: boolean): Laid {
  const it = MEASURES[phone ? 'phone' : 'wide']; const all = ways(knots, first, phone); const at: Spot[] = [{ x: 0, y: 0 }]; knots.forEach(({ from }, i) => { const far = i === open || from === open ? it.long : it.short + (from < 0 ? 40 : 0); const start = at[from + 1]; at.push({ x: start.x + Math.cos(all[i]) * far, y: start.y + Math.sin(all[i]) * far }); });
  // Whoever would lie among the ones round the open stone, or on another one, makes room.
  const mid = at[open + 1]; const least = it.ring + it.small * 0.55; for (let turn = 0; turn < 60; turn++) { let moved = false; at.forEach((one, i) => { if (i === open + 1) return; const d = Math.hypot(one.x - mid.x, one.y - mid.y); if (d < least - 0.5) { const a = d < 1 ? i : Math.atan2(one.y - mid.y, one.x - mid.x); one.x = mid.x + Math.cos(a) * least; one.y = mid.y + Math.sin(a) * least; moved = true; } for (let k = i + 1; k < at.length; k++) { if (k === open + 1) continue; const two = at[k]; const near = it.small * (i ? 1.35 : 1.5); const [dx, dy] = [two.x - one.x, two.y - one.y]; const far = Math.hypot(dx, dy); if (far >= near - 0.5) continue; const a = far < 1 ? k * 2.4 : Math.atan2(dy, dx); const push = (near - far) / 2; one.x -= Math.cos(a) * push; one.y -= Math.sin(a) * push; two.x += Math.cos(a) * push; two.y += Math.sin(a) * push; moved = true; } }); if (!moved) break; }
  const box = at.reduce((had, { x, y }, i) => { const r = i === open + 1 ? it.ring : (i ? it.small : it.hub) / 2; const low = i === open + 1 ? r : r + it.said; return { left: Math.min(had.left, x - r), right: Math.max(had.right, x + r), top: Math.min(had.top, y - r), bottom: Math.max(had.bottom, y + low) }; }, { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });
  const [wide, high] = [room.right - room.left, room.bottom - room.top]; const fits = Math.min(1, wide / ((box.right - box.left) * unit), high / ((box.bottom - box.top) * unit)); const alone = Math.min(1, Math.min(wide, high) / (2 * it.ring * unit)); const scale = Math.max(fits, Math.min(phone ? 0.8 : 0.6, alone)); const k = scale * unit;
  let x = (room.left + room.right) / 2 - ((box.left + box.right) / 2) * k; let y = (room.top + room.bottom) / 2 - ((box.top + box.bottom) / 2) * k; const r = it.ring * k; x = keep(x + mid.x * k, room.left + r, room.right - r) - mid.x * k; y = keep(y + mid.y * k, room.top + r, room.bottom - r) - mid.y * k;
  const [hub, ...spots] = at.map((one) => ({ x: x + one.x * k, y: y + one.y * k })); return { hub, spots, scale, whole: Math.min(1, fits / scale) };
}
/** Where `many` lie round a stone, so that none lies on a thread that leaves it. */
export function roundOf(many: number, threads: readonly number[], free = 0.72): number[] {
  if (!threads.length) return Array.from({ length: many }, (_, i) => ((i + 0.5) / many) * Math.PI * 2); const all = threads.map((a) => (a + Math.PI * 4) % (Math.PI * 2)).sort((a, b) => a - b); const keeps = Math.min(free, (Math.PI * 0.62) / all.length); const gaps = all.map((a, i) => { const next = i + 1 < all.length ? all[i + 1] : all[0] + Math.PI * 2; return { from: a + keeps, long: Math.max(0, next - a - 2 * keeps) }; }); const whole = gaps.reduce((sum, { long }) => sum + long, 0);
  return Array.from({ length: many }, (_, i) => { let left = ((i + 0.5) / many) * whole; for (const { from, long } of gaps) { if (left <= long) return from + left; left -= long; } return gaps[0].from; });
}
/** What is in the way: a stone, as far as it reaches, or something written, each from its middle. */
export type Round = Spot & { r: number }; export type Box = Spot & { w: number; h: number };
/** Where something stands that is written beside the thread from `a` to `b`: at the middle of what is seen of it, over it rather than under it, off everybody and off whatever else is written, and on the page. Where there is no room it goes further away, but not further than it has to. */
export function beside(a: Round, b: Round, { w, h }: { w: number; h: number }, gap: number, rounds: readonly Round[], written: readonly Box[], room: Room): Spot {
  const far = Math.hypot(b.x - a.x, b.y - a.y) || 1; const [ex, ey] = [(b.x - a.x) / far, (b.y - a.y) / far]; const [from, to] = [Math.min(a.r, far), Math.max(far - b.r, 0)]; const up = ex >= 0 ? -1 : 1; let best: Spot = a; let least = Infinity; const lacks = (free: number) => Math.max(0, gap * 0.6 - free);
  for (let step = 0; step < 8; step++) for (const side of [up, -up]) for (const along of [0, -0.18, 0.18, -0.36, 0.36]) {
    const [nx, ny] = [-ey * side, ex * side]; const reach = (Math.abs(nx) * w + Math.abs(ny) * h) / 2; const off = reach + gap * (1 + step * 0.8); const t = (from + to) / 2 + Math.max(0, to - from) * along; const x = keep(a.x + ex * t + nx * off, room.left + w / 2, room.right - w / 2); const y = keep(a.y + ey * t + ny * off, room.top + h / 2, room.bottom - h / 2);
    const covers = lacks(Math.abs((x - a.x) * nx + (y - a.y) * ny) - reach) + [a, b, ...rounds].reduce((sum, had) => sum + lacks(Math.hypot(Math.max(0, Math.abs(x - had.x) - w / 2), Math.max(0, Math.abs(y - had.y) - h / 2)) - had.r), 0) + written.reduce((sum, had) => sum + lacks(Math.max(Math.abs(x - had.x) - (w + had.w) / 2, Math.abs(y - had.y) - (h + had.h) / 2)), 0);
    const costs = covers * 10 + (step + (side === up ? 0 : 0.6) + Math.abs(along)) * gap; if (costs < least) { least = costs; best = { x, y }; }
  } return { x: best.x, y: best.y };
}
