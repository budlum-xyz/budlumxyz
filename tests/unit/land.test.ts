import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { around, canTake, FAR, heardOf, HOME, inside, keyOf, placeFor, placeOf, saidOf, TEAM } from '../../shared/land.ts';

const addressOf = (i: number) => createHash('sha256').update(String(i)).digest('hex');
test('a place and its number say the same', () => { for (const [x, y] of [[0, 0], [-1, -1], [FAR, -FAR], [-FAR, FAR], [47, 12]] as const) assert.deepEqual(placeOf(keyOf(x, y)), { x, y }); });
test('the first screen is the team’s: a face of 32 cubes, three of them with a flower', () => {
  assert.equal(TEAM.length, 32); assert.equal(TEAM.filter((one) => one.role === 'validator').length, 3); assert.equal(TEAM.filter((one) => one.role === 'developer').length, 0, 'there is no developer yet'); assert.ok(TEAM.every((one) => inside(one, HOME))); assert.equal(new Set(TEAM.map(({ x, y }) => keyOf(x, y))).size, 32);
  assert.deepEqual(TEAM[21], { x: 5, y: 2, role: 'validator' }, 'the one with a name stands at x 5, y 2');
});
test('nobody can take a cube on the first screen or beyond the end', () => { assert.equal(canTake({ x: 0, y: 0 }), false); assert.equal(canTake({ x: 32, y: 0 }), true); assert.equal(canTake({ x: 0, y: 18 }), true); assert.equal(canTake({ x: 0, y: -19 }), true); assert.equal(canTake({ x: FAR, y: 0 }), true); assert.equal(canTake({ x: FAR + 1, y: 0 }), false); assert.equal(canTake({ x: 40.5, y: 0 }), false); });
test('five thousand wallets find a cube of their own, the same one every time', () => {
  const settle = () => { const taken = new Set<number>(); return Array.from({ length: 5000 }, (_, i) => { const place = placeFor(addressOf(i), ({ x, y }) => !taken.has(keyOf(x, y))); assert.ok(canTake(place)); const key = keyOf(place.x, place.y); assert.ok(!taken.has(key)); taken.add(key); return key; }); };
  const first = settle(); assert.deepEqual(settle(), first); const near = first.map(placeOf).filter(({ x, y }) => Math.abs(x) < 130 && Math.abs(y) < 90).length; assert.ok(near > 1500, 'most of them live near the beginning');
});
test('going round a place misses nothing', () => { const all = new Set<string>(); for (let ring = 0; ring <= 6; ring++) for (const [x, y] of around(ring)) all.add(`${x} ${y}`); assert.equal(all.size, 13 * 13); });
test('0, 0 is the point where four cubes meet, and no cube is called 0', () => { assert.deepEqual([-2, -1, 0, 1].map(saidOf), [-2, -1, 1, 2]); assert.equal(heardOf(0), null); for (let n = -40; n <= 40; n++) assert.equal(heardOf(saidOf(n)), n); /** The first screen is as wide on one side as on the other. */ assert.deepEqual([HOME.left, HOME.right, HOME.low, HOME.high].map(saidOf), [-32, 32, -18, 18]); });
