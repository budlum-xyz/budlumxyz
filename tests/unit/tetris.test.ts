import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AHEAD, OVER, PACE, STONES, Tetris, WORTH } from '../../site/src/world/tetris.ts';

const [WIDE, HIGH] = [12, 26]; const LONG = 0; const SQUARE = 3;
/** A game that goes already, and time for it. */
function begun(seed = 1, wide = WIDE, high = HIGH) { const game = new Tetris(seed, wide, high); const clock = { t: 1 }; const wait = (long: number) => { for (let left = long; left > 1e-9; left -= 0.01) { clock.t += Math.min(0.01, left); game.step(clock.t, Math.min(0.01, left)); } }; wait(1); game.turns(); assert.equal(game.now, 'goes'); return { game, wait, clock }; }
const many = (game: Tetris) => { let all = 0; for (let y = 0; y < game.high; y++) for (let x = 0; x < game.wide; x++) if (game.at(x, y) !== null) all += 1; return all; };
/** Puts a stone that is asked for at the top, as if it had come. */
const gives = (game: Tetris, kind: number) => { game.stone = { kind, side: 0, x: 3, y: kind === LONG ? -1 : 0 }; };

test('each of the seven stones comes once before any comes again, and two of them are seen before they come', () => {
  for (let seed = 1; seed <= 20; seed++) { const { game } = begun(seed, WIDE, 400); const came: number[] = []; for (let i = 0; i < 21; i++) { came.push(game.stone.kind); const ahead = game.next.slice(0, AHEAD); assert.equal(ahead.length, 2); game.drops(); assert.equal(game.stone.kind, ahead[0]); assert.equal(game.next[0], ahead[1]); } for (let i = 0; i < 21; i += 7) assert.equal(new Set(came.slice(i, i + 7)).size, 7); }
  assert.ok(STONES.every(({ cubes }) => cubes.length === 4));
});
test('the first key only begins it, and nothing goes before', () => {
  const game = new Tetris(3, WIDE, HIGH); game.step(1, 0.01); const { x, y } = game.stone; for (let t = 1; t < 6; t += 0.1) game.step(t, 0.1); assert.deepEqual([game.now, game.stone.x, game.stone.y], ['waits', x, y]); game.drops(); assert.equal(game.now, 'goes'); assert.equal(many(game), 0);
});
test('a stone goes down by itself, lies still for a moment, and stays', () => {
  const { game, wait } = begun(); gives(game, SQUARE); wait(PACE.first + 0.05); assert.equal(game.stone.y, 1); wait(PACE.first * (HIGH - 3)); assert.equal(many(game), 0); wait(0.9); assert.equal(many(game), 4); assert.ok([24, 25].every((y) => [3, 4].every((x) => game.at(x, y) === SQUARE)));
});
test('at a wall it stops, and a key that is held takes it there', () => {
  const { game, wait } = begun(); for (const side of [-1, 1] as const) { gives(game, SQUARE); game.holds(side); assert.equal(game.stone.x, 3 + side); wait(1); game.holds(0); assert.equal(game.stone.x, side < 0 ? 0 : WIDE - 2); }
});
test('it goes round and comes back to where it was, and gives way at a wall', () => {
  const { game } = begun(); STONES.forEach((_, kind) => { for (const way of [1, -1] as const) { gives(game, kind); game.stone.y = 8; const had = JSON.stringify(game.cubes()); const sides = new Set([had]); for (let i = 0; i < 4; i++) { game.turns(way); sides.add(JSON.stringify(game.cubes())); } assert.equal(JSON.stringify(game.cubes()), had); assert.equal(sides.size, kind === SQUARE ? 1 : 4); } });
  gives(game, LONG); game.stone.y = 8; game.turns(); while (game.step_(-1)); assert.deepEqual(new Set(game.cubes().map(([x]) => x)), new Set([0])); game.turns(); assert.deepEqual(game.cubes().map(([x]) => x).sort(), [0, 1, 2, 3]);
});
test('a full row goes, everything over it comes down, it counts, and it is faster from then on', () => {
  const { game } = begun(); const before = game.pace; for (const x of [0, 4, 8]) { gives(game, LONG); game.stone.x = x; game.drops(); } assert.deepEqual([game.rows, game.points, many(game)], [1, WORTH[1], 0]); assert.ok(game.pace < before);
  /** Two at once count more than twice one. */ for (const x of [0, 2, 4, 6, 8]) { gives(game, SQUARE); game.stone.x = x; game.drops(); } gives(game, LONG); game.stone.x = 0; game.drops(); gives(game, SQUARE); game.stone.x = 10; game.drops(); assert.deepEqual([game.rows, game.points], [3, WORTH[1] + WORTH[2]]); assert.equal(many(game), 4); assert.deepEqual([0, 1, 2, 3].map((x) => game.at(x, HIGH - 1)), [LONG, LONG, LONG, LONG]);
  let last = game.pace; for (let i = 0; i < 200; i++) { game.rows += 1; assert.ok(game.pace <= last && game.pace >= PACE.least); last = game.pace; } assert.equal(last, PACE.least); assert.ok(WORTH.every((one, i) => i < 2 || one > i));
});
test('each stone that stays makes it a hundredth faster, and a new game is as slow as the first', () => {
  const { game, wait } = begun(); for (let i = 1; i <= 5; i++) { const before = game.pace; game.drops(); assert.ok(Math.abs(game.pace / before - 0.99) < 1e-9); } while (game.now === 'goes') game.drops(); wait(OVER.long + 0.1); assert.equal(game.now, 'waits'); assert.equal(game.pace, PACE.first);
});
test('when there is no room for the next one it is over, falls, and begins again with nothing', () => {
  const { game, wait } = begun(); let told = 0; game.told = () => { told += 1; }; for (let i = 0; i < 40 && game.now === 'goes'; i++) game.drops(); assert.equal(game.now, 'falls'); assert.ok(many(game) > 20); const had = many(game); game.drops(); game.turns(); assert.equal(many(game), had); wait(OVER.long + 0.1); assert.deepEqual([game.now, game.points, game.rows, many(game)], ['waits', 0, 0, 0]); assert.equal(told, 2);
});
test('whatever is pressed, nobody leaves the room and nobody lies on anybody', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { game, wait } = begun(seed, seed % 2 ? 12 : 10, 20); let s = seed; const any = (n: number) => { s = (s * 48271) % 2147483647; return s % n; }; for (let i = 0; i < 900; i++) { [() => game.turns(), () => game.turns(-1), () => game.step_(1), () => game.step_(-1), () => game.lowers(), () => game.holds(1), () => game.holds(-1), () => game.lets(), () => game.sinks(true), () => any(3) || game.drops()][any(10)](); wait(any(8) / 100);
      if (game.now === 'goes') for (const [x, y] of game.cubes()) assert.ok(x >= 0 && x < game.wide && y < game.high && (y < 0 || game.at(x, y) === null)); for (let y = 0; y < game.high; y++) assert.ok(Array.from({ length: game.wide }, (_, x) => game.at(x, y)).some((one) => one === null)); }
    for (const { x, y, size = 1, part = 1 } of game.seen()) assert.ok([x, y, size, part].every(Number.isFinite));
  }
});
test('a page that gets higher or lower takes nothing away: the game goes on, and what there was no room for comes back', () => {
  const { game, wait } = begun(5); const lies = () => { const out: string[] = []; for (let y = 0; y < game.high; y++) for (let x = 0; x < game.wide; x++) { const kind = game.at(x, y); if (kind !== null) out.push(`${x} ${game.high - y} ${kind}`); } return out.sort().join(); };
  for (let i = 0; i < 6; i++) { gives(game, SQUARE); game.drops(); } wait(0.1); const had = lies(); const { points, laid, next } = game; const ahead = [...next]; assert.equal(many(game), 24);
  for (const high of [18, 20, 15, HIGH]) { game.sizes(high); assert.equal(game.high, high); assert.equal(game.now, 'goes'); assert.equal(lies(), had); assert.deepEqual([game.points, game.laid, [...game.next]], [points, laid, ahead]); assert.ok(game.cubes().every(([, y]) => y < high && y >= -1)); }
  /** Lower than what lies there: the rest waits above, and the stone is never in it. */ game.sizes(8); assert.equal(many(game), 16); assert.ok(game.cubes().every(([x, y]) => y < 0 || game.at(x, y) === null)); game.sizes(HIGH); assert.equal(lies(), had); wait(0.5); assert.equal(game.now, 'goes');
});
test('rows that go make room for those that waited above', () => {
  const { game } = begun(9); for (let i = 0; i < 4; i++) { gives(game, SQUARE); game.stone.x = 0; game.drops(); } game.sizes(7); const before = many(game); for (const x of [2, 6]) { gives(game, LONG); game.stone.x = x; game.stone.y = 5; game.drops(); } gives(game, SQUARE); game.stone.x = 10; game.stone.y = 4; game.drops(); assert.equal(game.rows, 1); game.sizes(HIGH); assert.equal(many(game), 4 * 4 + 12 - 12); assert.ok(before < 16);
});
test('a game that takes the place of another comes without the face', () => { const game = new Tetris(2, WIDE, HIGH); game.plain = true; game.arrives({ x: 0, y: 0 }, true); game.step(0.5, 0.01); assert.ok(game.seen().every(({ name }) => name !== 'cube')); });
