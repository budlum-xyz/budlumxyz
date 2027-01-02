import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Place } from '../../shared/types.ts';
import { chance } from '../../shared/chance.ts';
import { round, spread, type Laid } from '../../site/src/stones/arrange.ts';
import { PENCIL_DARK } from '../../site/src/stones/stones.ts';
import { Camera } from '../../site/src/world/camera.ts';
import { cellsOf, frameOf, holesOf, spotKey } from '../../site/src/world/frame.ts';
import { between, hops, near, nearest, wayTo } from '../../site/src/world/walk.ts';

test('the flower gets where it wants without setting its foot on anybody', () => {
  const next = chance(7); for (let round_ = 0; round_ < 40; round_++) {
    const taken = new Set<string>(); for (let i = 0; i < 260; i++) taken.add(`${Math.floor(next() * 40) - 20} ${Math.floor(next() * 40) - 20}`); taken.delete('0 0'); const free = ({ x, y }: Place) => !taken.has(`${x} ${y}`); const to = nearest({ x: Math.floor(next() * 36) - 18, y: Math.floor(next() * 36) - 18 }, free); if (!to) continue; const way = wayTo({ x: 0, y: 0 }, to, free); if (!way) continue; assert.ok(way.every(free));
    let at: Place = { x: 0, y: 0 }; for (const hop of hops(at, way, free)) { assert.ok(between(at, hop).every(free)); at = hop; } assert.deepEqual(at, to); const beside = near(to, at, free, () => true); if (beside) { assert.ok(free(beside)); assert.ok(Math.hypot(beside.x - to.x, beside.y - to.y) > 2); }
  } assert.equal(wayTo({ x: 0, y: 0 }, { x: 5, y: 0 }, ({ x }) => x !== 3 || false, 4), null);
});
test('the grid begins at the upper edge with whole cubes, and where it can be it ends whole at both sides', () => {
  for (const [w, h] of WINDOWS) for (const ratio of [1, 1.25, 1.5, 2, 3]) { const frame = frameOf(w, h, ratio); assert.equal(frame.y0, 0, `${w}x${h} at ${ratio}`); assert.ok(Math.abs(w - 2 * frame.x0 - frame.columns * frame.cell) < 1.01, `${w}x${h} at ${ratio}`); if (!frame.phone) assert.ok(Math.abs(frame.cy - h / 2) <= frame.cell / 2 + 1e-6, `${w}x${h} at ${ratio}: ${frame.cy}`); }
  for (const [w, h, ratio] of [[1440, 900, 1], [1440, 900, 2], [1536, 864, 1], [1536, 864, 1.25], [1920, 1080, 1], [1600, 900, 1], [1680, 1050, 1], [1728, 1117, 2], [1512, 982, 2], [2560, 1440, 1]] as const) assert.equal(frameOf(w, h, ratio).x0, 0, `${w}x${h} at ${ratio}`);
});
const WINDOWS = [[360, 640], [390, 844], [430, 932], [768, 1024], [820, 1180], [844, 390], [932, 430], [1024, 768], [1280, 720], [1366, 657], [1440, 900], [1920, 1080], [2560, 1440], [3440, 1440]] as const;
test('every window is divided into whole cubes on whole points, and the land begins on their lines', () => {
  for (const [w, h] of WINDOWS) for (const ratio of [1, 1.5, 2, 3]) {
    const frame = frameOf(w, h, ratio); const size = `${w}x${h} at ${ratio}`; assert.ok(Math.abs(frame.cell * frame.ratio - Math.round(frame.cell * frame.ratio)) < 1e-6, size); assert.ok(frame.columns * frame.cell <= w + 0.5, size); assert.ok(frame.rows * frame.cell <= h + 0.5, size); assert.equal(frame.columns % 2, 0); assert.ok(frame.cell >= 14, size); assert.ok(Math.abs((frame.cx - frame.x0) / frame.cell - frame.columns / 2) < 1e-6); assert.ok(Math.abs((frame.cy - frame.y0) / frame.cell - frame.mid) < 1e-6); if (frame.phone) assert.ok(frame.columns >= 14, size);
  }
});
test('a page that is made small in the browser is painted with the points the screen has, and no more', () => {
  for (const zoom of [0.25, 0.33, 0.5, 0.67, 0.8]) { const frame = frameOf(1440 / zoom, 900 / zoom, zoom); const points = frame.width * frame.ratio * frame.height * frame.ratio; assert.ok(points <= 1440 * 900 * 1.02, `${zoom}: ${points}`); assert.ok(Math.abs(frame.cell * frame.ratio - Math.round(frame.cell * frame.ratio)) < 1e-6); } const huge = frameOf(7680, 4320, 2); assert.ok(huge.width * huge.height * huge.ratio ** 2 <= 24_000_001);
});
test('what stands on every screen stays on the page and off each other, whatever the window', () => {
  const wide = [['tc', [[21, 1, 22, 1]]], ['tc', [[26, 3, 12, 1]]], ['tr', [[61, 1, 2, 2]]], ['bl', [[3, 29, 7, 4]]], ['bc', [[30, 32, 4, 4]]]] as const; const phone = [['tc', [[4, 2, 8, 1]]], ['tr', [[13, 2, 2, 2]]], ['bl', [[1, 23, 14, 3]]], ['bl', [[1, 27, 14, 1]]], ['bc', [[5, 28, 6, 4]]]] as const;
  for (const [w, h] of WINDOWS) { const frame = frameOf(w, h, 2); const taken = new Set<number>(); for (const [hold, holes] of frame.phone ? phone : wide) for (const [c, r] of cellsOf(holesOf(frame, hold, holes))) { assert.ok(c >= 0 && r >= 0 && c < frame.columns && r < frame.rows, `${hold} at ${w}x${h}: ${c} ${r} of ${frame.columns} ${frame.rows}`); assert.ok(!taken.has(spotKey(c, r)), `${hold} lies over something at ${w}x${h}`); taken.add(spotKey(c, r)); } }
});
test('the camera comes to rest on the lines and ends where it was sent', () => { const camera = new Camera(); camera.half = 0.5; camera.fly(0, 120.4, -60.2); for (let t = 0; t < 4; t += 0.016) camera.step(t); assert.equal(camera.moving, false); assert.deepEqual([camera.x, camera.v, camera.z], [120, -59.5, 1].map((v, i) => (i === 1 ? camera.end.v : v))); assert.equal(Number.isInteger(camera.v - 0.5), true); camera.zoom(2, 5, 0); assert.equal(camera.z, 2); camera.zoom(99, 0, 0); assert.ok(camera.z <= 2.4); });
test('stones never lie on each other, and whoever is heavier gets the larger one', () => {
  const reach = ({ shape }: Laid) => PENCIL_DARK[shape]; const size = (one: Laid) => Math.sqrt(reach(one)[6] * reach(one)[7]) * one.size; const inner = (one: Laid) => (Math.min(reach(one)[6], reach(one)[7]) / 2) * one.size;
  for (const phone of [false, true]) for (const [name, lay, many] of [['round', round, [1, 2, 7, 11, 26]], ['spread', spread, [1, 3, 30, 98]]] as const) for (const n of many) {
    const laid = lay(n, phone); assert.ok(laid.length > 0 && laid.length <= n, `${name} ${n}`); laid.slice(1).forEach((one, i) => assert.ok(size(one) <= size(laid[i]) + 1e-6)); laid.forEach((a, i) => laid.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > (inner(a) + inner(b)) * 0.9, `${name} ${n}${phone ? ' on a phone' : ''}: ${Math.round(a.x)} ${Math.round(a.y)} and ${Math.round(b.x)} ${Math.round(b.y)}`)));
  }
});
