import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Place } from '../../shared/types.ts';
import { chance } from '../../shared/chance.ts';
import { boundsOf, branch, heaps, round } from '../../site/src/stones/layout.ts';
import { planOf } from '../../site/src/ui/plan.ts';
import { Camera } from '../../site/src/world/camera.ts';
import { frameOf } from '../../site/src/world/frame.ts';
import { between, hops, near, nearest, wayTo } from '../../site/src/world/walk.ts';

test('the flower gets where it wants without setting its foot on anybody', () => {
  const next = chance(7); for (let round_ = 0; round_ < 40; round_++) {
    const taken = new Set<string>(); for (let i = 0; i < 260; i++) taken.add(`${Math.floor(next() * 40) - 20} ${Math.floor(next() * 40) - 20}`); taken.delete('0 0'); const free = ({ x, y }: Place) => !taken.has(`${x} ${y}`); const to = nearest({ x: Math.floor(next() * 36) - 18, y: Math.floor(next() * 36) - 18 }, free); if (!to) continue; const way = wayTo({ x: 0, y: 0 }, to, free); if (!way) continue; assert.ok(way.every(free));
    let at: Place = { x: 0, y: 0 }; for (const hop of hops(at, way, free)) { assert.ok(between(at, hop).every(free)); at = hop; } assert.deepEqual(at, to); const beside = near(to, at, free, () => true); if (beside) { assert.ok(free(beside)); assert.ok(Math.hypot(beside.x - to.x, beside.y - to.y) > 2); }
  } assert.equal(wayTo({ x: 0, y: 0 }, { x: 5, y: 0 }, ({ x }) => x !== 3 || false, 4), null);
});
test('every window is divided into whole cubes, and what stands on them stays inside and apart', () => {
  for (const [w, h] of [[360, 640], [390, 844], [430, 932], [768, 1024], [844, 390], [932, 430], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440], [3440, 1440]] as const) for (const ratio of [1, 1.5, 2, 3]) {
    const frame = frameOf(w, h, ratio); assert.ok(Number.isInteger(frame.px)); assert.ok(frame.columns * frame.cell <= w + 0.5); assert.ok(frame.rows * frame.cell <= h + 0.5); if (!frame.phone) assert.ok(frame.cell >= 24, `${w} ${frame.cell}`); assert.equal(frame.columns % 2, 0);
    const plan = planOf(frame); const cells = (hole: readonly [number, number, number, number]) => { const out: string[] = []; for (let c = Math.floor(hole[0]); c < Math.ceil(hole[0] + hole[2]); c++) for (let r = Math.floor(hole[1]); r < Math.ceil(hole[1] + hole[3]); r++) out.push(`${c} ${r}`); return out; }; const said = new Set<string>(); for (const name of ['logo', 'search', ...(frame.phone ? [] : ['cubes'] as const), 'key', 'panel'] as const) { const hole = plan[name]; assert.ok(hole[0] >= 0 && hole[1] >= 0 && hole[0] + hole[2] <= frame.columns && hole[1] + hole[3] <= frame.rows, `${name} at ${w}x${h}`); for (const cell of cells(hole)) { assert.ok(!said.has(cell), `${name} lies over something at ${w}x${h}`); said.add(cell); } }
  }
});
test('the camera comes to rest on the lines and ends where it was sent', () => { const camera = new Camera(); camera.half = 0.5; camera.fly(0, 120.4, -60.2); for (let t = 0; t < 4; t += 0.016) camera.step(t); assert.equal(camera.moving, false); assert.deepEqual([camera.x, camera.v, camera.z], [120, -59.5, 1].map((v, i) => (i === 1 ? camera.end.v : v))); assert.equal(Number.isInteger(camera.v - 0.5), true); camera.zoom(2, 5, 0); assert.equal(camera.z, 2); camera.zoom(99, 0, 0); assert.ok(camera.z <= 2.4); });
test('stones never lie on each other', () => {
  const apart = (all: readonly { x: number; y: number; size: number }[], part: number) => all.every((a, i) => all.slice(i + 1).every((b) => Math.hypot(a.x - b.x, a.y - b.y) > (a.size + b.size) * part));
  const next = chance(3); for (const many of [1, 2, 7, 26]) { const laid = round(Array.from({ length: many }, () => next())); assert.equal(laid.length, many); assert.ok(apart(laid, 0.32), `${many} round one`); const box = boundsOf([{ x: 0, y: 0, size: 2.9, shape: -1 }, ...laid]); assert.ok(Number.isFinite(box.left) && box.right > box.left); }
  for (const many of [1, 3, 30, 72]) { const shares = Array.from({ length: many }, () => next() ** 3 * 0.1).sort((a, b) => b - a); const ties = Array.from({ length: many }, (_, i): [number, number, number] => [i, Math.floor(next() * many), 1]).filter(([a, b]) => a !== b); const laid = heaps(shares, ties); assert.equal(laid.length, many); assert.ok(laid.every((one) => Number.isFinite(one.x) && one.size > 0)); assert.ok(apart(laid, 0.3), `${many} in heaps`); }
  assert.equal(branch([{ x: 0, y: 0, size: 2 }] as never, { x: 5, y: 0, size: 1 } as never, 4).length, 4);
});
