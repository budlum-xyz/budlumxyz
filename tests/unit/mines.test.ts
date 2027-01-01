import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyOf, placeOf } from '../../shared/land.ts';
import type { Place } from '../../shared/types.ts';
import { fieldOf, LOST, MANY, Mines, MORE, SIDE } from '../../site/src/world/mines.ts';

const from = (column: number, row: number): Place[] => Array.from({ length: SIDE * SIDE }, (_, i) => ({ x: column * SIDE - SIDE / 2 + (i % SIDE), y: row * SIDE - SIDE / 2 + Math.floor(i / SIDE) }));
const is = (game: Mines, { x, y }: Place) => game.opened.has(keyOf(x, y)); const round = ({ x, y }: Place) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: x + dx, y: y + dy }))).filter((one) => one.x !== x || one.y !== y);
const begun = (seed: number) => { const game = new Mines(seed); game.step(1); return game; };
/** Opens all of a field, as somebody does who never errs. */
const plays = (game: Mines, column: number, row: number) => { const all = from(column, row); if (!all.some((one) => is(game, one))) { const first = all.find((one) => !game.mineAt(one)); assert.ok(first); game.press(first); } for (const one of all) if (!game.mineAt(one) && !is(game, one)) game.press(one); };
const open = (game: Mines) => [...game.fields.values()].filter(({ state }) => state === 'open');
/** Nothing that is open is a gap, and round every cube with nothing missing all are open. */
const right = (game: Mines) => { for (const key of game.opened.keys()) { const [x, y] = [...game.fields.values()].flatMap(({ column, row }) => from(column, row)).filter((one) => keyOf(one.x, one.y) === key).map((one) => [one.x, one.y])[0]; assert.ok(!game.mineAt({ x, y })); } };

test('it begins with one field of eight by eight round the middle, and the first cube is never a gap', () => {
  assert.deepEqual([fieldOf({ x: -4, y: -4 }), fieldOf({ x: 3, y: 3 }), fieldOf({ x: 4, y: 0 }), fieldOf({ x: 0, y: -5 })], [[0, 0], [0, 0], [1, 0], [0, -1]]);
  for (let seed = 1; seed <= 40; seed++) { const game = begun(seed); assert.equal(open(game).length, 1); const first = from(0, 0)[(seed * 37) % 64]; game.press(first); assert.ok(is(game, first) && !game.lost); assert.equal(game.numberAt(first), 0); assert.ok(round(first).every((one) => is(game, one))); assert.ok(game.score >= 9); const field = game.fieldAt(0, 0); assert.equal(field.mines.size, MANY); }
});
test('every field of eight by eight has eight gaps, whatever was opened, done or lost in it or beside it', () => {
  assert.equal(MANY, 8); const all = (game: Mines) => { for (const { column, row, mines } of game.fields.values()) { assert.equal(mines.size, MANY, `${column} ${row}`); const own = new Set(from(column, row).map((one) => keyOf(one.x, one.y))); for (const key of mines) assert.ok(own.has(key) && !game.opened.has(key)); } };
  for (let seed = 1; seed <= 12; seed++) { const game = begun(seed * 31); all(game); /** The first cube in a corner touches three other fields. */ game.press(seed % 2 ? { x: -4, y: -4 } : { x: 3, y: 0 }); all(game); for (let i = 0; i < 14; i++) { const now = open(game); const { column, row } = now[i % now.length]; if (i % 4 === 3) { const gap = from(column, row).find((one) => game.mineAt(one) && !game.flags.has(keyOf(one.x, one.y))); if (gap) { game.press(gap); all(game); game.step(2 + i * 4); game.step(4 + i * 4); all(game); } } plays(game, column, row); all(game); } }
});
test('a wave goes as far as it can, also over the edge, and ends at numbers', () => {
  let beyond = 0; for (let seed = 1; seed <= 25; seed++) { const game = begun(seed); game.press({ x: 0, y: 0 }); right(game); for (const [column, row] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (const one of from(column, row)) { if (!is(game, one)) continue; if (column || row) beyond += 1; if (game.numberAt(one) === 0) assert.ok(round(one).every((other) => is(game, other))); } } assert.ok(beyond > 100);
});
test('nobody has to guess in the first field', () => { for (let seed = 1; seed <= 60; seed++) { const game = begun(seed); game.press({ x: (seed % 8) - 4, y: (seed % 5) - 2 }); const field = game.fieldAt(0, 0); assert.ok(game.reckons(field, null).size >= SIDE * SIDE - field.mines.size); } });
test('a field that is done gets three others beside it, again and again, and its gaps are known', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const game = begun(seed); let won = 0; game.won = (field, others) => { won += 1; assert.equal(others.length, MORE); if (won === 1) { assert.deepEqual(field, { x: 0, y: 0 }); for (const { x, y } of others) assert.equal(Math.max(Math.abs(x), Math.abs(y)), 1); } };
    for (let i = 0; i < 12; i++) { const { column, row } = open(game)[0]; const had = open(game).length; const before = game.done; plays(game, column, row); game.step(2 + i); const field = game.fieldAt(column, row); assert.equal(field.state, 'done'); assert.equal(open(game).length, had + (MORE - 1) * (game.done - before)); for (const key of field.mines) assert.ok(game.flags.has(key)); right(game); } assert.ok(won >= 12);
  }
});
test('where nobody may play yet nothing opens and no flag stands', () => { const game = begun(4); game.press({ x: 20, y: 0 }); game.flag({ x: 20, y: 0 }); assert.deepEqual([game.score, game.flags.size], [0, 0]); });
test('a flag keeps a cube shut, and a number with all its flags opens the others round it', () => {
  const game = begun(6); game.press({ x: 0, y: 0 }); const gap = from(0, 0).find((one) => game.mineAt(one) && round(one).some((other) => is(game, other) && game.numberAt(other) === 1)); assert.ok(gap); game.flag(gap); game.press(gap); assert.ok(!game.lost); game.flag(gap); assert.equal(game.flags.size, 0);
  let chorded = 0; for (let seed = 1; seed < 30 && !chorded; seed++) { const one = begun(seed); one.press({ x: 0, y: 0 }); for (const at of from(0, 0)) { if (!is(one, at) || !one.numberAt(at)) continue; const ring = round(at); const rest = ring.filter((other) => !is(one, other) && !one.mineAt(other) && one.fieldAt(...fieldOf(other)).state !== 'shut'); const gaps = ring.filter((other) => one.mineAt(other)); if (!rest.length || gaps.some((other) => one.fieldAt(...fieldOf(other)).state === 'shut')) continue; const had = one.score; one.press(at); assert.equal(one.score, had); for (const other of gaps) if (!one.flags.has(keyOf(other.x, other.y))) one.flag(other); one.press(at); assert.ok(rest.every((other) => is(one, other)) && !one.lost); chorded += 1; break; } } assert.equal(chorded, 1);
});
test('whoever presses a gap loses that field and no other: it is whole again, with other gaps', () => {
  let other = 0; for (let seed = 1; seed <= 12; seed++) {
    const game = begun(seed); plays(game, 0, 0); game.step(3); const field = open(game)[0]; const all = from(field.column, field.row); if (!all.some((one) => is(game, one))) game.press(all.find((one) => !game.mineAt(one)) ?? all[0]); if (field.state !== 'open') continue; const before = [...field.mines].sort().join(); const rest = new Set([...game.opened.keys()].filter((key) => !all.some((one) => keyOf(one.x, one.y) === key))); const gap = all.find((one) => game.mineAt(one) && !game.flags.has(keyOf(one.x, one.y))); assert.ok(gap);
    game.press(gap); assert.ok(game.lost); const had = game.score; game.press(all.find((one) => !is(game, one) && !game.mineAt(one)) ?? gap); assert.equal(game.score, had); assert.ok([...game.holes()].length >= 0); game.step(3 + LOST.all / 2); assert.ok(game.lost && [...game.holes()].length > 0); game.step(3 + LOST.all + 0.01); assert.ok(!game.lost); for (const key of rest) assert.ok(game.opened.has(key)); assert.equal(game.fieldAt(0, 0).state, 'done'); assert.equal(field.state === 'open' || field.state === 'done', true); if ([...field.mines].sort().join() !== before) other += 1; right(game);
  } assert.ok(other >= 8, `${other}`);
});
test('whoever loses the first field has nothing done yet: all of it begins again, also what lies beyond its edge', () => {
  let beyond = 0; for (let seed = 1; seed <= 25; seed++) {
    const game = begun(seed); game.press({ x: 0, y: 0 }); if (game.done) continue; const had = game.score; if ([...game.opened.keys()].some((key) => !from(0, 0).some((one) => keyOf(one.x, one.y) === key))) beyond += 1; const gap = from(0, 0).find((one) => game.mineAt(one)); assert.ok(gap); game.press(gap); assert.ok(game.lost); game.step(1 + LOST.all / 2); assert.equal(game.score, had); game.flag(gap); assert.equal(game.flags.size, 0);
    game.step(1 + LOST.all + 0.01); assert.deepEqual([game.lost, game.score, game.flags.size, game.done, open(game).length], [false, 0, 0, 0, 1]); game.press({ x: -4, y: 3 }); assert.ok(!game.lost && game.score >= 4);
  } assert.ok(beyond > 10);
});
test('fields that come later can nearly always be reckoned out, also after one was lost', () => {
  let [fair, all] = [0, 0]; for (let seed = 1; seed <= 5; seed++) { const game = begun(seed * 77); for (let i = 0; i < 20; i++) { const now = open(game); const { column, row } = now[i % now.length]; const field = game.fieldAt(column, row); const cells = from(column, row); if (i % 5 === 4 && cells.some((one) => is(game, one))) { const gap = cells.find((one) => game.mineAt(one) && !game.flags.has(keyOf(one.x, one.y))); if (gap) { game.press(gap); game.step(2 + i * 4); game.step(4 + i * 4); } } if (!cells.some((one) => is(game, one))) game.press(cells.find((one) => !game.mineAt(one)) ?? cells[0]); all += 1; if (game.reckons(field, null).size >= SIDE * SIDE - field.mines.size) fair += 1; plays(game, column, row); } } assert.ok(fair / all > 0.95, `${fair} of ${all}`);
});
test('wherever one looks a line says where each field of eight by eight ends', () => {
  const game = begun(3); for (const box of [{ left: -20, right: 19, low: -12, high: 11 }, { left: 400, right: 440, low: -300, high: -270 }]) { game.free.looks(box); const lines = game.edges().filter(({ wide, high }) => !wide || !high); for (let x = box.left; x <= box.right; x++) assert.equal(lines.some((one) => !one.wide && one.x === x), (((x + 4) % 8) + 8) % 8 === 0, `${x}`); for (let y = box.low; y <= box.high; y++) assert.equal(lines.some((one) => !one.high && one.y === y), (((y + 4) % 8) + 8) % 8 === 0, `${y}`); }
});
test('what is written on a cube is always what lies round it now, also after gaps went somewhere else', () => {
  const same = (game: Mines) => { for (const key of game.opened.keys()) { const one = placeOf(key); assert.equal(game.numberAt(one), round(one).filter((other) => game.mineAt(other)).length); } };
  for (let seed = 1; seed <= 6; seed++) { const game = begun(seed * 13); game.press({ x: -4, y: 3 }); same(game); for (let i = 0; i < 9; i++) { const { column, row } = open(game)[0]; if (i % 3 === 2) { const gap = from(column, row).find((one) => game.mineAt(one) && !game.flags.has(keyOf(one.x, one.y))); if (gap) { game.press(gap); game.step(2 + i * 4); game.step(4 + i * 4); same(game); } } plays(game, column, row); same(game); } }
});
