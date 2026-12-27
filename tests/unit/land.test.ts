import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { around, canTake, EYES, FACES, FAR, HOME, inside, keyOf, placeFor, placeOf, TEAM } from '../../shared/land.ts';

const addressOf = (i: number) => createHash('sha256').update(String(i)).digest('hex');
test('a place and its number say the same', () => { for (const [x, y] of [[0, 0], [-1, -1], [FAR, -FAR], [-FAR, FAR], [47, 12]] as const) assert.deepEqual(placeOf(keyOf(x, y)), { x, y }); });
test('the first screen is the team’s: 42 cubes, a face and nine beside it, eight of them with a flower', () => {
  assert.equal(TEAM.length, 42); assert.equal(FACES, 32); assert.equal(TEAM.filter((one) => one.role === 'validator').length, 8); assert.ok(TEAM.every((one) => inside(one, HOME))); assert.equal(new Set(TEAM.map(({ x, y }) => keyOf(x, y))).size, 42);
  const taken = new Set(TEAM.map(({ x, y }) => keyOf(x, y))); for (const eye of EYES) { assert.equal(eye.length, 3); assert.ok(eye.every(({ x, y }) => !taken.has(keyOf(x, y)))); }
});
test('nobody can take a cube on the first screen or beyond the end', () => { assert.equal(canTake({ x: 0, y: 0 }), false); assert.equal(canTake({ x: 32, y: 0 }), true); assert.equal(canTake({ x: 0, y: 18 }), true); assert.equal(canTake({ x: 0, y: -19 }), true); assert.equal(canTake({ x: FAR, y: 0 }), true); assert.equal(canTake({ x: FAR + 1, y: 0 }), false); assert.equal(canTake({ x: 40.5, y: 0 }), false); });
test('five thousand wallets find a cube of their own, the same one every time', () => {
  const settle = () => { const taken = new Set<number>(); return Array.from({ length: 5000 }, (_, i) => { const place = placeFor(addressOf(i), ({ x, y }) => !taken.has(keyOf(x, y))); assert.ok(canTake(place)); const key = keyOf(place.x, place.y); assert.ok(!taken.has(key)); taken.add(key); return key; }); };
  const first = settle(); assert.deepEqual(settle(), first); const near = first.map(placeOf).filter(({ x, y }) => Math.abs(x) < 130 && Math.abs(y) < 90).length; assert.ok(near > 1500, 'most of them live near the beginning');
});
test('going round a place misses nothing', () => { const all = new Set<string>(); for (let ring = 0; ring <= 6; ring++) for (const [x, y] of around(ring)) all.add(`${x} ${y}`); assert.equal(all.size, 13 * 13); });
