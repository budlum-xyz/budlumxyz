/** How the games come and go: the face becomes what is played, whoever presses something plays at once, and each game keeps its own time. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyOf, TEAM } from '../../shared/land.ts';
import { Arrival, COMES } from '../../site/src/world/arrives.ts';
import type { Seen } from '../../site/src/world/land.ts';
import { Mines } from '../../site/src/world/mines.ts';
import { Snake, START, type World } from '../../site/src/world/snake.ts';
import { PACE, Tetris } from '../../site/src/world/tetris.ts';

const none = { left: 0, right: 0, up: 0, down: 0 }; const world: World = { wallet: () => null, near: none, sees: none }; const HOME = { x: 0, y: 0 }; const STEP = 1 / 60;
const real = (all: readonly Seen[]) => all.every(({ x, y, size = 1, part = 1, turn = 0 }) => [x, y, size, part, turn].every(Number.isFinite) && size >= 0 && part >= 0);
const room = (wide: number, high: number) => { const game = new Tetris(5, wide, high); game.lies = { room: { x: -14, y: 12 }, next: [{ x: 2, y: 10, size: 1 }, { x: 2, y: 6, size: 0.72 }] }; return game; };
const at = ({ x, y }: { x: number; y: number }) => `${Math.round(x * 50)} ${Math.round(y * 50)}`;

test('the face comes one cube after the other, stands, and every cube of it goes where the game needs one', () => {
  const goals = TEAM.map((_, i) => ({ x: 20 + i, y: 9, name: 'tile' as const })); const one = new Arrival(0, goals); assert.equal(one.seen(0).length, 0); const some = one.seen(0.2); assert.ok(some.length > 0 && some.length < TEAM.length);
  /** Its eyes are open from the first moment and look nowhere: no cube of it is ever anywhere but over its own place. */ const places = new Set(TEAM.map(({ x }) => x)); for (let t = 0; t <= COMES.leaves; t += STEP) for (const { x, y } of one.seen(t)) { assert.ok(places.has(x), `${x}`); assert.ok(TEAM.some((cube) => cube.x === x && y >= cube.y - 1e-6 && y <= cube.y + 0.45), `${x} ${y}`); }
  assert.deepEqual(new Set(one.seen(COMES.leaves).map(at)), new Set(TEAM.map(at))); for (let t = 0; t < one.last; t += STEP) assert.ok(real(one.seen(t))); assert.ok(!one.over(one.last - 0.01) && one.over(one.last)); assert.deepEqual(new Set(one.seen(one.last).map(at)), new Set(goals.map(at)));
});
test('whoever presses something is not made to wait: what is on its way is gone at once', () => { const one = new Arrival(0, [{ x: 0, y: 0, name: 'cube' }]); one.hurries(1.2); assert.ok(one.seen(1.21).length && !one.over(1.21)); assert.ok(one.over(1.2 + COMES.off + 0.01)); assert.equal(one.seen(1.2 + COMES.off + 0.01).length, 0); });
test('in Tetris the face fills the lowest rows, they go, and the first stone is there', () => {
  for (const [wide, high] of [[12, 26], [10, 22]] as const) {
    const game = room(wide, high); game.step(0, 0); game.arrives(HOME, false); let t = 0; let full = 0; let stone = false; const first = game.stone.kind; for (; t < 4; t += STEP) { game.step(t, STEP); const all = game.seen(); assert.ok(real(all)); full = Math.max(full, new Set(all.filter(({ y, name, size = 1, part = 1 }) => name.startsWith('tile') && size > 0.99 && part > 0.99 && y <= 12 - high + 2).map(at)).size);
      /** Once the first stone is there it does not go again. */ const here = all.filter(({ name, y, part = 1 }) => name === `tile${first}` && y > 9 && part > 0.5).length >= 4; if (stone) assert.ok(here); stone ||= here && t > 2; } assert.ok(full >= wide * 2, `${full}`); assert.ok(stone); assert.ok(game.rests()); assert.deepEqual([game.now, game.points, game.rows], ['waits', 0, 0]);
  }
});
test('a key while the face still falls begins the game, and it is as slow as always', () => { const game = room(12, 26); game.step(0, 0); game.arrives(HOME, true); game.step(0.5, STEP); game.step_(-1); assert.equal(game.now, 'goes'); assert.equal(game.pace, PACE.first); for (let t = 0.5; t < 1; t += STEP) game.step(t, STEP); assert.equal(game.seen().filter(({ name }) => name === 'cube' || name === 'flower').length, 0); });
test('whoever is let fall and fills a row does not hang in the air while it goes', () => {
  const game = room(12, 26); game.step(1, 0.01); game.turns(); const SQUARE = 3; for (const [kind, x] of [[0, 0], [0, 4], [SQUARE, 8], [SQUARE, 10]] as const) { game.stone = { kind, side: 0, x, y: kind ? 0 : -1 }; game.drops(); } assert.equal(game.rows, 1); game.step(1.05, 0.05);
  /** The upper half of the last one is left, and lies on the row that goes. */ const left = game.seen().filter(({ name, x, y }) => name === `tile${SQUARE}` && x >= -4 && x <= -3 && y < 8); assert.equal(left.length, 4); assert.ok(left.every(({ y }) => 12 - y >= 23.9), JSON.stringify(left));
});
test('the snake is what the face becomes, one cube after the other', () => {
  const snake = new Snake(1); snake.step(0, 0, world); snake.arrives(HOME, false); let most = 0; for (let t = 0; t < 2.5; t += STEP) { snake.step(t, STEP, world); const all = snake.seen(); assert.ok(real(all)); most = Math.max(most, all.length); } assert.ok(most >= TEAM.length); assert.deepEqual(new Set(snake.seen().map(at)), new Set(START.map(at))); assert.equal(snake.now, 'waits');
  const soon = new Snake(1); soon.step(0, 0, world); soon.arrives(HOME, false); soon.step(0.6, 0.1, world); soon.steer([1, 0]); assert.equal(soon.now, 'goes');
});
test('the minefield is found as it was left, and is seen: its time goes on', () => {
  const game = new Mines(3); let t = 1; game.step(t); game.press({ x: 0, y: 0 }); for (; t < 40; t += 0.5) game.step(t); game.free.looks({ left: -20, right: 20, low: -12, high: 12 }); const tiles = () => game.seen().filter(({ name }) => name === 'tile').length; const had = tiles(); assert.ok(had > 8); assert.equal(game.resumes, t - 0.5);
  t = game.resumes; game.arrives(HOME, false); for (const end = t + 5; t < end; t += STEP) { game.step(t); assert.ok(real(game.seen())); } assert.equal(tiles(), had); assert.ok(game.rests());
});
test('something that moves is painted however long the page is open: a game rests by its own time', () => { const game = new Mines(3); for (let t = 0; t < 9; t += 0.5) game.step(t); assert.ok(game.rests()); game.press({ x: 0, y: 0 }); assert.ok(!game.rests()); for (let t = 9; t < 14; t += 0.1) game.step(t); assert.ok(game.rests()); assert.ok(game.opened.has(keyOf(0, 0))); });
