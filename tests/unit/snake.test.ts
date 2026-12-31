import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyOf, TEAM } from '../../shared/land.ts';
import type { Cube, Place } from '../../shared/types.ts';
import { FALL, FASTER, FOOD, Snake, SPEED, START, TAIL, type Reach, type Way, type World } from '../../site/src/world/snake.ts';
import { chance } from '../../shared/chance.ts';
import { GAPS, gapOf, LETTERS, NAME, type Gap, type Kind, type Letter } from '../../site/src/world/gaps.ts';

const WAYS: readonly Way[] = [[1, 0], [-1, 0], [0, 1], [0, -1]]; const reach = (side: number, up: number, down: number): Reach => ({ left: side, right: side, up, down });
const worldOf = (phone: boolean, wallet: World['wallet'] = () => null): World => (phone ? { wallet, near: reach(5, 7, 11), sees: reach(6, 14, 18) } : { wallet, near: reach(FOOD, 13, 13), sees: reach(31, 18, 18) });
const gone = (snake: Snake, { x, y }: Place) => snake.pits.has(keyOf(x, y));
/** Goes on until the head is in the next cube. */
function on(snake: Snake, clock: { t: number }, world: World) { const { x, y } = snake.body[0]; for (let i = 0; i < 60 && snake.now === 'goes' && snake.body[0].x === x && snake.body[0].y === y; i++) { clock.t += 0.01; snake.step(clock.t, 0.01, world); } }
/** The first step of the shortest way to somebody, past everything that is gone, and past itself where there is such a way. */
const wayTo = (snake: Snake): Way | null => wayPast(snake, new Set(snake.body.slice(0, 14).map(({ x, y }) => keyOf(x, y)))) ?? wayPast(snake, new Set());
function wayPast(snake: Snake, past: ReadonlySet<number>): Way | null {
  const head = snake.body[0]; const seen = new Set([keyOf(head.x, head.y)]); let edge: { at: Place; first: Way | null; last: Way }[] = [{ at: head, first: null, last: snake.way }];
  for (let far = 0; far < 90; far++) { const next: typeof edge = []; for (const { at, first, last } of edge) for (const way of WAYS) { if (way[0] === -last[0] && way[1] === -last[1]) continue; const to = { x: at.x + way[0], y: at.y + way[1] }; const key = keyOf(to.x, to.y); if (seen.has(key) || past.has(key) || snake.pits.has(key)) continue; if (snake.foods.has(key)) return first ?? way; seen.add(key); next.push({ at: to, first: first ?? way, last: way }); } edge = next; } return null;
}

test('the four cubes round 0, 0 become a snake whose head lies where the hand goes', () => {
  for (const way of WAYS) { const snake = new Snake(1); assert.deepEqual([...snake.body], START); snake.step(1, 0, worldOf(false)); snake.steer(way); assert.equal(snake.now, 'goes'); const [head, ...rest] = snake.body; assert.deepEqual({ x: head.x - way[0], y: head.y - way[1] }, rest[0]); assert.ok(START.some(({ x, y }) => x === rest[0].x && y === rest[0].y)); snake.body.slice(1).forEach((one, i) => assert.equal(Math.abs(one.x - snake.body[i].x) + Math.abs(one.y - snake.body[i].y), 1)); }
});
test('whoever sees where they go gets to everybody: there is always somebody to eat and always a way there', () => {
  for (const phone of [false, true]) for (let seed = 1; seed <= 6; seed++) {
    const world = worldOf(phone); const snake = new Snake(seed); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer([1, 0]); let ate = 0; let had = 0; snake.told = () => { ate += Math.max(0, snake.eaten - had); had = snake.eaten; };
    for (let i = 0; i < 700; i++) {
      on(snake, clock, world); const head = snake.body[0]; const said = `${phone ? 'phone' : 'desk'} ${seed}, step ${i}`; assert.equal(snake.now, 'goes', said); assert.equal(snake.body.length, 4 + snake.eaten);
      const { left, right, up, down } = world.near; assert.ok([...snake.foods.values()].some(({ x, y }) => x >= head.x - left && x <= head.x + right && y >= head.y - down && y <= head.y + up), `nobody to eat: ${said}`); for (const key of snake.foods.keys()) assert.ok(!snake.pits.has(key), said); assert.ok(Math.abs(snake.speed - SPEED * FASTER ** snake.eaten) < 1e-9);
      /** This is about what the ground does: a tail that was bitten off can lie all round, and is jumped over. */ for (const [key, { tail }] of snake.pits) if (tail) snake.pits.delete(key); const way = wayTo(snake); assert.ok(way, `no way: ${said}`); snake.steer(way);
    } assert.ok(ate > 25, `${ate}`); assert.ok(snake.pits.size > 20);
  }
});
test('nothing goes from the ground right before the head, and between two gaps something stays', () => {
  const world = worldOf(false); const snake = new Snake(5); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer([0, 1]); let had = new Set<number>(); const since = new Map<number, number>();
  for (let i = 0; i < 250; i++) { on(snake, clock, world); const head = snake.body[0]; for (const [key, { x, y }] of snake.pits) if (!had.has(key)) assert.ok(Math.max(Math.abs(x - head.x), Math.abs(y - head.y)) >= 6); for (const [key, { from }] of snake.pits) { /** What is gone stays gone. */ if (had.has(key)) assert.equal(from, since.get(key)); since.set(key, from); } had = new Set(snake.pits.keys()); const way = wayTo(snake); if (way) snake.steer(way); }
});
/** One of each kind, and many of them, for a page and for a phone. */
const gapsOf = (sees: number, besides: number): Gap[] => { const next = chance(3); return Array.from({ length: 400 }, (_, i) => gapOf(next, sees, besides, NAME[i % NAME.length])); };
test('every gap is one cube wide, long, and of a kind of which there are three', () => {
  for (const [sees, besides] of [[62, 36], [36, 62], [12, 32], [32, 12]] as const) { const kinds = new Map<Kind, number>();
    for (const { kind, parts, long } of gapsOf(sees, besides)) { kinds.set(kind, (kinds.get(kind) ?? 0) + 1); const all = new Set(parts.map(String)); assert.equal(all.size, parts.length, kind); assert.ok(parts.length >= 5 && long <= Math.max(sees, 7), `${kind} ${parts.length}`); /** Nowhere two beside two: whoever comes straight at it can jump. */ for (const [a, b] of parts) assert.ok(!(all.has(`${a + 1},${b}`) && all.has(`${a},${b + 1}`) && all.has(`${a + 1},${b + 1}`)), kind); if (kind === 'round') assert.ok(!all.has('0,0') && !all.has(`${long - 1},${long - 1}`)); }
    const many = (kind: Kind) => kinds.get(kind) ?? 0; assert.equal(kinds.size, 3); assert.ok(many('letter') > many('line') && many('line') > many('round'));
  } const longest = Math.max(...gapsOf(62, 36).filter(({ kind }) => kind === 'line').map(({ long }) => long)); assert.equal(longest, GAPS.line.long[1]);
});
test('the letters are those of BUDLUM, six cubes high and six wide, and only the M is longer', () => {
  assert.equal(Object.keys(LETTERS).join(''), 'BUDLM'); const met = new Set<Letter>(); for (const { letter, parts, long, inside = [] } of gapsOf(62, 36)) { if (!letter) { assert.equal(inside.length, 0); continue; } met.add(letter); assert.equal(long, letter === 'M' ? 11 : 6, letter); assert.equal(Math.max(...parts.map(([, up]) => up)), 5); assert.ok(parts.some(([, up]) => up === 0)); assert.equal(inside.length > 0, letter === 'B' || letter === 'D'); } assert.equal(met.size, 5);
  const said = (letter: Letter) => { const { parts } = gapsOf(62, 36).find((one) => one.letter === letter) as Gap; return new Set(parts.map(String)); }; /** Up is up: the L stands on its long side, and the U is open above. */ assert.ok(said('L').has('5,0') && !said('L').has('5,5') && said('L').has('0,5')); assert.ok(said('U').has('3,0') && !said('U').has('3,5') && said('U').has('0,5') && said('U').has('5,5'));
});
test('a letter stands upright on the ground whichever way the snake goes, and nobody to eat is shut in by one', () => {
  for (const phone of [false, true]) for (const way of WAYS) for (let seed = 1; seed <= 4; seed++) {
    const world = worldOf(phone); const snake = new Snake(seed); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer(way); let had = new Set<number>(); let letters = ''; /** As long as the letter is there. */ let shut: { corner: number; inside: number[] }[] = [];
    for (let i = 0; i < 300; i++) {
      on(snake, clock, world); const came = [...snake.pits].filter(([key, { tail }]) => !tail && !had.has(key)).map(([, one]) => one); had = new Set(snake.pits.keys()); if (came.length) {
        const [x0, y0] = [Math.min(...came.map(({ x }) => x)), Math.min(...came.map(({ y }) => y))]; const [w, h] = [Math.max(...came.map(({ x }) => x)) - x0, Math.max(...came.map(({ y }) => y)) - y0]; const lies = new Set(came.map(({ x, y }) => `${x - x0},${y0 + 5 - y}`)); const letter = (Object.keys(LETTERS) as Letter[]).find((one) => LETTERS[one].join('').replace(/[^#]/g, '').length === came.length && LETTERS[one].every((row, down) => [...row].every((sign, n) => (sign === '#') === lies.has(`${n},${down}`))));
        if (letter) { letters += letter; shut.push({ corner: keyOf(x0, y0), inside: LETTERS[letter].flatMap((row, down) => [...row].flatMap((sign, n) => (sign === '.' ? [keyOf(x0 + n, y0 + 5 - down)] : []))) }); } else assert.ok(w === 0 || h === 0 || w === h, `${w} ${h}`);
      } shut = shut.filter(({ corner }) => snake.pits.has(corner)); for (const { inside } of shut) assert.ok(inside.every((key) => !snake.foods.has(key))); const next = wayTo(snake); if (next) snake.steer(next);
    } /** They come in turn, as the name has them. */ assert.ok(letters.length >= 6 && 'BUDLUM'.repeat(20).startsWith(letters), `${letters} ${phone} ${way} ${seed}`);
  }
});
test('wallets of the land are eaten once and are gone, and are back after a fall', () => {
  const row = [8, 9, 10].map((x): Cube => ({ address: `a${x}`, name: null, x, y: 0, role: 'person', empty: x === 9, claimed: true })); const world = worldOf(false, ({ x, y }) => row.find((one) => one.x === x && one.y === y) ?? null); const snake = new Snake(3); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer([1, 0]); while (snake.body[0].x < 10) on(snake, clock, world); assert.equal(snake.eaten, 3); assert.ok(row.every((one) => snake.hides(one)));
  // Straight on until there is a gap: it falls away from whoever looks. It stays over the gap and only gets smaller, and never larger again.
  let before = 0; while (snake.now === 'goes' && before++ < 2000) { if (!gone(snake, snake.body[0])) { const free = WAYS.find(([dx, dy]) => gone(snake, { x: snake.body[0].x + dx, y: snake.body[0].y + dy })); if (free) snake.steer(free); } on(snake, clock, world); } assert.equal(snake.now, 'falls'); const eaten = snake.eaten; const over = snake.body[0]; const fell = clock.t; let size = 1;
  while ((snake.now as string) === 'falls' && clock.t < fell + 9) { const head = snake.seen().at(-1); assert.ok(head?.under && head.size !== undefined && head.size <= size && Math.abs(head.x - over.x) < 0.3 && Math.abs(head.y - over.y) < 0.3); size = head.size; assert.equal(snake.eaten, eaten); clock.t += 0.01; snake.step(clock.t, 0.01, world); }
  // Four seconds after it fell, and not when it is out of sight, it begins anew.
  assert.equal(FALL.long, 4); assert.ok(Math.abs(clock.t - fell - 4) < 0.03, `${clock.t - fell}`); assert.ok(size < 0.1); assert.equal(snake.now, 'waits'); assert.equal(snake.eaten, 0); assert.deepEqual([...snake.body], START); assert.equal(snake.pits.size, 0); assert.ok(row.every((one) => !snake.hides(one)));
});
test('nobody turns round on the spot', () => { const world = worldOf(false); const snake = new Snake(2); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer([1, 0]); snake.steer([-1, 0]); on(snake, clock, world); assert.deepEqual(snake.way, [1, 0]); snake.steer([0, 1]); snake.steer([-1, 0]); on(snake, clock, world); on(snake, clock, world); assert.deepEqual(snake.way, [-1, 0]); });
test('the face of the land is not in the game: nobody sees it, and nobody eats it', () => {
  const face = TEAM.map(({ x, y, role }): Cube => ({ address: '', name: null, x, y, role, empty: false, claimed: true })); const world = worldOf(false, ({ x, y }) => face.find((one) => one.x === x && one.y === y) ?? null); const snake = new Snake(4); const clock = { t: 1 }; snake.step(1, 0, world); assert.ok(face.every((one) => snake.hides(one))); snake.steer([1, 0]); while (snake.body[0].x < 7) on(snake, clock, world); assert.equal(snake.eaten, 0);
});
test('few gaps where the snake is new, more where it stays, and few again once it goes on', () => {
  const world = worldOf(false); const snake = new Snake(7); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer([1, 0]); const share = () => [...snake.pits.values()].filter(({ tail }) => !tail).length / ((31 * 2 + 7) * (18 * 2 + 7));
  /** Round and round in one place, past whatever goes there. */ const round = (long: number) => { const until = clock.t + long; for (let i = 0; clock.t < until && snake.now === 'goes'; i++) { const { x, y } = snake.body[0]; const free = WAYS.filter(([dx, dy]) => !(dx === -snake.way[0] && dy === -snake.way[1]) && !snake.pits.has(keyOf(x + dx, y + dy))); free.sort((a, b) => Math.hypot(x + a[0] * 3, y + a[1] * 3) - Math.hypot(x + b[0] * 3, y + b[1] * 3)); snake.steer(free[0]); on(snake, clock, world); } };
  round(6); const first = share(); assert.ok(Math.abs(snake.gaps - GAPS.share.first) < 1e-3 && first < GAPS.share.first + 0.005, `${first}`); round(30); assert.equal(snake.now, 'goes'); const later = share(); assert.ok(later > first * 1.5, `${first} ${later}`); assert.ok(snake.gaps < GAPS.share.most);
  for (let i = 0; i < 140; i++) { const { x, y } = snake.body[0]; const way = ([[1, 0], [0, 1], [0, -1]] as const).find(([dx, dy]) => !(dy && dy === -snake.way[1]) && !snake.pits.has(keyOf(x + dx, y + dy))); /** Over what is in the way where one can come down beyond it. */ if (snake.way[0] === 1 && !snake.body[0].over && snake.pits.has(keyOf(x + 1, y)) && !snake.pits.has(keyOf(x + 2, y))) snake.jump(); else if (way && !snake.body[0].over) snake.steer(way); on(snake, clock, world); } assert.equal(snake.now, 'goes'); assert.equal(snake.gaps, GAPS.share.first); assert.ok(share() < later, `${share()} ${later}`);
});
/** A land with nothing on it but what is put there. */
function bare(way: Way, gaps: readonly (readonly [number, number])[], foods: readonly (readonly [number, number])[] = []) {
  const none: Reach = { left: 0, right: 0, up: 0, down: 0 }; const world: World = { wallet: () => null, near: none, sees: none }; const snake = new Snake(1); Object.assign(snake, { feeds: () => undefined, opens: () => undefined, forgets: () => undefined }); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer(way);
  for (const [x, y] of gaps) snake.pits.set(keyOf(x, y), { x, y, from: 0 }); for (const [x, y] of foods) snake.foods.set(keyOf(x, y), { x, y, role: 'person', from: 0 }); const to = (x: number, y = 0) => { while (snake.now === 'goes' && (snake.body[0].x !== x || snake.body[0].y !== y)) on(snake, clock, world); }; return { snake, clock, world, to };
}
const line = (x: number, wide = 1) => Array.from({ length: 11 * wide }, (_, i) => [x + (i % wide), Math.floor(i / wide) - 5] as const);
test('it jumps over a line: one cube after the other is up there once, and comes down beyond it', () => {
  const { snake, clock, world, to } = bare([1, 0], line(12)); to(11); snake.jump(); const up = new Map<number, number>();
  for (let i = 0; i < 200 && snake.body.at(-1)?.x !== 14; i++) { clock.t += 0.01; snake.step(clock.t, 0.01, world); assert.equal(snake.now, 'goes'); for (const { x, y, size = 1, name } of snake.seen()) if (y > 0.05) { const at = Math.round(x); up.set(at, Math.max(up.get(at) ?? 0, size)); assert.ok(size > 1 && name !== 'cross' && x > 11 && x < 13, `${x}`); } }
  assert.equal(snake.body.at(-1)?.x, 14); assert.ok((up.get(12) ?? 0) > 1.25); assert.ok(snake.seen().every(({ y }) => Math.abs(y) < 0.01));
});
test('without a jump it falls into the line, and a gap that is two cubes wide is too wide for one', () => {
  for (const [wide, jumps, now, x] of [[1, false, 'falls', 12], [1, true, 'goes', 20], [2, true, 'falls', 13]] as const) { const { snake, to } = bare([1, 0], line(12, wide)); to(11); if (jumps) { snake.jump(); /** Again and again is no more than once. */ snake.jump(); } to(20); assert.equal(snake.now, now); assert.equal(snake.body[0].x, x); }
});
test('whoever is on the way into the line already is still in time, but not when they are half in it', () => {
  for (const [late, now] of [[0.3, 'goes'], [0.7, 'falls']] as const) { const { snake, clock, world, to } = bare([1, 0], line(12)); to(12); let had = 0; clock.t += late / snake.speed; snake.step(clock.t, late / snake.speed, world); const high = () => snake.seen().at(-1)?.y ?? 0; snake.jump(); assert.ok(high() < 0.05); while (snake.now === 'goes' && snake.body[0].x === 12) { clock.t += 0.01; snake.step(clock.t, 0.01, world); if (now === 'goes' && snake.body[0].x === 12) { assert.ok(high() >= had); had = high(); } } to(16); assert.equal(snake.now, now); }
});
test('who jumps one cube too early jumps when they are there, and does not come down in the gap', () => { const { snake, to } = bare([1, 0], line(12)); to(10); snake.jump(); to(12); assert.ok(snake.body[0].over && !snake.body[1].over); to(16); assert.equal(snake.now, 'goes'); });
test('a jump goes straight on, and who turns meanwhile turns when they are down again', () => {
  const { snake, to } = bare([1, 0], line(12)); to(11); snake.jump(); snake.steer([0, 1]); to(13, 1); assert.equal(snake.now, 'goes'); assert.deepEqual(snake.body.slice(0, 4).map(({ x, y, over = false }) => [x, y, over]), [[13, 1, false], [13, 0, false], [12, 0, true], [11, 0, false]]);
  // The other way round it turns first and jumps then.
  const other = bare([1, 0], Array.from({ length: 9 }, (_, i) => [6 + i, 1] as const)); other.to(10); other.snake.steer([0, 1]); other.snake.jump(); other.to(10, 5); assert.equal(other.snake.now, 'goes'); assert.equal(other.snake.body.length, 4);
});
test('with each wallet it is one cube longer, at its end; whoever it jumps over stays', () => {
  const { snake, to } = bare([1, 0], [], [[8, 0], [9, 0], [14, 0]]); to(8); assert.equal(snake.body.length, 5); assert.deepEqual([snake.body[4].x, snake.body[3].x], [4, 5]); to(9); assert.equal(snake.body.length, 6); to(13); snake.jump(); to(16); assert.equal(snake.eaten, 2); assert.equal(snake.body.length, 6); assert.equal(snake.foods.size, 1); snake.body.slice(1).forEach((one, i) => assert.equal(snake.body[i].x - one.x, 1));
});
test('the mouth is the side where it goes: black lies lowest, whoever is eaten on it, and the head over them', () => {
  for (const [way, turn] of [[[1, 0], 0], [[0, 1], -Math.PI / 2], [[-1, 0], -Math.PI], [[0, -1], Math.PI / 2]] as const) {
    const { snake, clock, world, to } = bare(way, [], [[way[0] * 9, way[1] * 9]]); while (!snake.eaten) on(snake, clock, world); clock.t += 0.03; snake.step(clock.t, 0.03, world); const last = snake.seen().slice(-3); assert.deepEqual(last.map(({ name }) => name), ['mouth', 'cube', 'head']); assert.ok(Math.abs((last[2].turn ?? 0) - turn) < 1e-9 && last[0].turn === last[2].turn); assert.ok((last[1].size ?? 1) < 1); to(way[0] * 14, way[1] * 14); assert.equal(snake.seen().length, 5 + 1);
  }
  const waits = new Snake(1); waits.step(2, 0, worldOf(false)); assert.deepEqual(waits.seen().filter(({ stands }) => !stands).map(({ name }) => name), Array(4).fill('cube'));
});
test('however long it is, all of it is gone before it begins anew', () => {
  const { snake, clock, world, to } = bare([1, 0], line(60), Array.from({ length: 40 }, (_, i) => [10 + i, 0] as const)); to(60); on(snake, clock, world); assert.equal(snake.eaten, 40); assert.equal(snake.now, 'falls'); const fell = clock.t; while (clock.t < fell + FALL.long - 0.1) { clock.t += 0.01; snake.step(clock.t, 0.01, world); } assert.equal(snake.now, 'falls'); assert.ok(snake.seen().every(({ under, size = 1 }) => under && size < 0.3));
});
test('long gaps lie across the way it goes, and one gets over them', () => {
  for (const phone of [false, true]) for (const way of WAYS) {
    const world = worldOf(phone); const snake = new Snake(11); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer(way); let over = 0;
    for (let i = 0; i < 400; i++) {
      const { x, y } = snake.body[0]; const next = { x: x + snake.way[0], y: y + snake.way[1] }; if (gone(snake, next) && !snake.body[0].over) { const pit = snake.pits.get(keyOf(next.x, next.y)); const beyond = { x: next.x + snake.way[0], y: next.y + snake.way[1] }; if (pit && !gone(snake, beyond)) { snake.jump(); over += 1; } else { const free = WAYS.find(([dx, dy]) => (dx === 0) !== (snake.way[0] === 0) && !gone(snake, { x: x + dx, y: y + dy })); assert.ok(free); snake.steer(free); } } else if (snake.way !== way && !snake.body[0].over && !gone(snake, { x: x + way[0], y: y + way[1] })) snake.steer(way);
      on(snake, clock, world); assert.equal(snake.now, 'goes', `${phone} ${way} ${i}`);
    } assert.ok(over >= 6, `${over} on ${phone ? 'phone' : 'desk'}, ${way}`);
  }
});
/** A snake of `long` cubes that goes to the right and lies straight. */
function straight(long: number, gaps: readonly (readonly [number, number])[] = []) { const all = bare([1, 0], gaps, Array.from({ length: long - 4 }, (_, i) => [8 + i, 0] as const)); all.to(long + 12); assert.equal(all.snake.body.length, long); assert.equal(all.snake.eaten, long - 4); return all; }
test('whoever gets into their own tail bites it off: it no longer counts, there are gaps where it lay, and the game goes on', () => {
  const { snake, clock, world, to } = straight(14); /** Round, and into itself from above. */ snake.steer([0, 1]); to(26, 2); snake.steer([-1, 0]); to(23, 2); snake.steer([0, -1]); const told: number[] = []; snake.told = () => told.push(snake.eaten); on(snake, clock, world); assert.equal(snake.body.length, 14); on(snake, clock, world);
  // Down at 23, 0 lay the tenth of them, and four were behind it.
  const left = snake.body.length; assert.deepEqual([snake.body[0].x, snake.body[0].y], [23, 0]); assert.equal(snake.eaten, left - 4); assert.deepEqual(told, [left - 4]); assert.ok(left >= 4 && left < 14); const lost = 14 - left; const tail = [...snake.pits.values()].filter((one) => one.tail); assert.equal(tail.length, lost); assert.ok(tail.every(({ x, y }) => y === 0 && x < 23 && x >= 23 - lost)); assert.ok(!gone(snake, snake.body[0]));
  // They fall, one after the other, and are gone; the snake goes on.
  clock.t += 0.1; snake.step(clock.t, 0.1, world); assert.equal(snake.seen().filter(({ under }) => under).length, Math.min(lost, 4)); to(23, -9); assert.equal(snake.now, 'goes'); assert.equal(snake.body.length, left); while (clock.t < 60 && snake.seen().some(({ under }) => under)) { clock.t += 0.05; snake.step(clock.t, 0.05, world); } assert.equal(snake.seen().length, left + 1); assert.equal(TAIL.long, 1.1);
});
test('the more of its tail it bites off the more it loses, and never more than there is', () => {
  const lost = (up: number, back: number) => { const { snake, to } = straight(24); const x = snake.body[0].x; snake.steer([0, 1]); to(x, up); snake.steer([-1, 0]); to(x - back, up); snake.steer([0, -1]); to(x - back, 0); return 20 - snake.eaten; }; const few = lost(2, 8); const many = lost(1, 2); assert.ok(few > 0 && many > few, `${few} ${many}`); assert.ok(many <= 20);
});
test('over itself it can jump, and four cubes that go round do not bite each other', () => {
  const { snake, to } = straight(14); snake.steer([0, 1]); to(26, 2); snake.steer([-1, 0]); to(24, 2); snake.steer([0, -1]); to(24, 1); snake.jump(); to(24, -4); assert.equal(snake.eaten, 10); assert.equal(snake.body.length, 14); assert.equal(snake.pits.size, 0);
  const four = bare([1, 0], []); four.to(5); for (let i = 0; i < 12; i++) { four.snake.steer(([[0, 1], [-1, 0], [0, -1], [1, 0]] as const)[i % 4]); on(four.snake, four.clock, four.world); } assert.equal(four.snake.body.length, 4); assert.equal(four.snake.pits.size, 0); assert.equal(four.snake.now, 'goes');
});
test('nobody falls right away because they bit: before the head the ground stays', () => {
  /** The tail comes towards the head, so that what is bitten off lies straight before it. */ const { snake, clock, world, to } = straight(20); const x = snake.body[0].x; snake.steer([0, 1]); to(x, 1); snake.steer([1, 0]); to(x + 1, 1); snake.steer([0, -1]); to(x + 1, 0); snake.steer([-1, 0]); on(snake, clock, world); assert.ok(snake.eaten < 16); for (let i = 0; i < TAIL.stays; i++) on(snake, clock, world); assert.equal(snake.now, 'goes');
});
