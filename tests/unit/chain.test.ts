import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chance } from '../../shared/chance.ts';
import { beside, laidOf, MEASURES, roundOf, type Box, type Knot, type Round } from '../../site/src/stones/chain.ts';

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
/** How far a box is from a stone, from a thread and from something else that is written. */
const off = { stone: (box: Box, one: Round) => Math.hypot(Math.max(0, Math.abs(box.x - one.x) - box.w / 2), Math.max(0, Math.abs(box.y - one.y) - box.h / 2)) - one.r, words: (box: Box, one: Box) => Math.max(Math.abs(box.x - one.x) - (box.w + one.w) / 2, Math.abs(box.y - one.y) - (box.h + one.h) / 2), thread: (box: Box, a: Round, b: Round) => { const far = Math.hypot(b.x - a.x, b.y - a.y); const [nx, ny] = [-(b.y - a.y) / far, (b.x - a.x) / far]; return Math.abs((box.x - a.x) * nx + (box.y - a.y) * ny) - (Math.abs(nx) * box.w + Math.abs(ny) * box.h) / 2; } };
test('what went is written beside its thread, and covers neither a stone nor a name nor the thread', () => {
  for (const shape of ['wide', 'phone'] as const) for (const first of [0.3, 1.2, 2.4, -1.4, -2.8, 1.6]) for (const many of [1, 2, 3, 5]) for (const w of [40, 90]) {
    const knots = line(many); const it = MEASURES[shape]; const { hub, spots, scale } = laidOf(knots, many - 1, first, ROOMS[shape], UNIT[shape], shape === 'phone'); const k = scale * UNIT[shape]; const all: Round[] = [{ ...hub, r: (it.hub / 2) * k }, ...spots.map((spot, i) => ({ ...spot, r: (i === many - 1 ? it.ring * 0.4 : it.small / 2) * k }))]; const [a, b] = [all.at(-2)!, all.at(-1)!]; const names = all.slice(0, -1).map((one): Box => ({ x: one.x, y: one.y + one.r + 14, w: 46, h: 14 }));
    const at: Box = { ...beside(a, b, { w, h: 16 }, 9, all.slice(0, -2), names, ROOMS[shape]), w, h: 16 }; const said = `${shape} ${first} ${many} ${w}`; const room = ROOMS[shape]; assert.ok(at.x - w / 2 >= room.left && at.x + w / 2 <= room.right && at.y - 8 >= room.top && at.y + 8 <= room.bottom, `${said}: it leaves the page`);
    for (const one of all) assert.ok(off.stone(at, one) > 0, `${said}: on a stone`); for (const one of names) assert.ok(off.words(at, one) > 0, `${said}: on a name`); assert.ok(off.thread(at, a, b) > 0, `${said}: on the thread`);
  }
});
test('wherever the stones lie, what is written beside them stays on the page', () => {
  for (let seed = 1; seed <= 1500; seed++) {
    const next = chance(seed); const room = { left: 10 + next() * 40, top: 80 + next() * 60, right: 330 + next() * 900, bottom: 420 + next() * 500 }; const spot = (r: number): Round => ({ x: room.left - 60 + next() * (room.right - room.left + 120), y: room.top - 60 + next() * (room.bottom - room.top + 120), r }); const [a, b] = [spot(20 + next() * 40), next() < 0.05 ? { x: room.left + 50, y: room.top + 50, r: 40 } : spot(20 + next() * 60)]; const size = { w: 30 + next() * 120, h: 12 + next() * 10 };
    const at = beside(a, seed % 40 ? b : a, size, 8, Array.from({ length: Math.floor(next() * 8) }, () => spot(24)), Array.from({ length: Math.floor(next() * 8) }, () => ({ ...spot(0), w: 60, h: 14 })), room); assert.ok(at.x - size.w / 2 >= room.left - 0.01 && at.x + size.w / 2 <= room.right + 0.01 && at.y - size.h / 2 >= room.top - 0.01 && at.y + size.h / 2 <= room.bottom + 0.01, `${seed}: ${JSON.stringify(at)}`);
  }
});
test('round a stone nobody lies on a thread', () => { for (const threads of [[0], [0, 3], [1, 2, 3], [0, 1.5, 3, 4.5]]) for (const many of [1, 4, 6]) { const all = roundOf(many, threads); assert.equal(all.length, many); for (const a of all) for (const b of threads) assert.ok(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) > 0.3, `${threads} ${many}`); } });
