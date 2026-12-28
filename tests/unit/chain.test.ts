import assert from 'node:assert/strict';
import { test } from 'node:test';
import { laidOf, MEASURES, roundOf, type Knot } from '../../site/src/stones/chain.ts';

const ROOMS = { wide: { left: 8, top: 100, right: 1010, bottom: 810 }, phone: { left: 10, top: 110, right: 380, bottom: 540 } } as const; const UNIT = { wide: 0.35, phone: 0.35 } as const;
const line = (many: number): Knot[] => Array.from({ length: many }, (_, i) => ({ from: i - 1 }));
test('the open stone has its place with everybody round it, and nobody of the way lies in there or on another', () => {
  for (const shape of ['wide', 'phone'] as const) for (const first of [0.3, 2.4, -1.4, -2.8, 1.6]) for (const knots of [line(2), line(3), line(5), line(9), line(16), [...line(4), { from: 0 }, { from: 0 }, { from: 5 }], [{ from: -1 }, { from: 0 }, { from: 0 }, { from: 0 }, { from: 0 }]]) for (let open = 0; open < knots.length; open++) {
    const room = ROOMS[shape]; const it = MEASURES[shape]; const { hub, spots, scale, whole } = laidOf(knots, open, first, room, UNIT[shape], shape === 'phone'); const k = scale * UNIT[shape]; const all = [hub, ...spots]; const mid = spots[open]; const said = `${shape} ${first} ${knots.length} ${open}`;
    assert.ok(whole > 0 && whole <= 1, said); assert.ok(mid.x - it.ring * k >= room.left - 1 && mid.x + it.ring * k <= room.right + 1 && mid.y - it.ring * k >= room.top - 1 && mid.y + it.ring * k <= room.bottom + 1, `${said}: the open one is in sight`);
    all.forEach((one, i) => { if (i !== open + 1) assert.ok(Math.hypot(one.x - mid.x, one.y - mid.y) > it.ring * k * 0.98, `${said}: ${i} lies among its own`); for (let j = i + 1; j < all.length; j++) assert.ok(Math.hypot(one.x - all[j].x, one.y - all[j].y) > it.small * k, `${said}: ${i} on ${j}`); });
    if (whole > 0.999) for (const one of all) assert.ok(one.x > room.left && one.x < room.right && one.y > room.top && one.y < room.bottom, `${said}: all of it is in sight`);
  }
  // A way of a few is seen whole on a desk.
  for (let many = 2; many <= 6; many++) assert.ok(laidOf(line(many), many - 1, 0.4, ROOMS.wide, UNIT.wide, false).whole > 0.999, `${many}`);
});
test('round a stone nobody lies on a thread', () => { for (const threads of [[0], [0, 3], [1, 2, 3], [0, 1.5, 3, 4.5]]) for (const many of [1, 4, 6]) { const all = roundOf(many, threads); assert.equal(all.length, many); for (const a of all) for (const b of threads) assert.ok(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) > 0.3, `${threads} ${many}`); } });
