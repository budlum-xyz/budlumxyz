import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyOf, TEAM } from '../../shared/land.ts';
import type { Cube, Place } from '../../shared/types.ts';
import { FALL, FASTER, FOOD, GONE, SHAPES, Snake, SPEED, START, type Reach, type Way, type World } from '../../site/src/world/snake.ts';

const WAYS: readonly Way[] = [[1, 0], [-1, 0], [0, 1], [0, -1]]; const reach = (side: number, up: number, down: number): Reach => ({ left: side, right: side, up, down });
const worldOf = (phone: boolean, wallet: World['wallet'] = () => null): World => (phone ? { wallet, near: reach(5, 7, 11), sees: reach(6, 14, 18) } : { wallet, near: reach(FOOD, 13, 13), sees: reach(31, 18, 18) });
const gone = (snake: Snake, { x, y }: Place) => snake.pits.has(keyOf(x, y));
/** Goes on until the head is in the next cube. */
function on(snake: Snake, clock: { t: number }, world: World) { const { x, y } = snake.body[0]; for (let i = 0; i < 60 && snake.now === 'goes' && snake.body[0].x === x && snake.body[0].y === y; i++) { clock.t += 0.01; snake.step(clock.t, 0.01, world); } }
/** The first step of the shortest way to somebody, past everything that is gone. */
function wayTo(snake: Snake): Way | null {
  const head = snake.body[0]; const seen = new Set([keyOf(head.x, head.y)]); let edge: { at: Place; first: Way | null; last: Way }[] = [{ at: head, first: null, last: snake.way }];
  for (let far = 0; far < 90; far++) { const next: typeof edge = []; for (const { at, first, last } of edge) for (const way of WAYS) { if (way[0] === -last[0] && way[1] === -last[1]) continue; const to = { x: at.x + way[0], y: at.y + way[1] }; const key = keyOf(to.x, to.y); if (seen.has(key) || snake.pits.has(key)) continue; if (snake.foods.has(key)) return first ?? way; seen.add(key); next.push({ at: to, first: first ?? way, last: way }); } edge = next; } return null;
}

test('the four cubes round 0, 0 become a snake whose head lies where the hand goes', () => {
  for (const way of WAYS) { const snake = new Snake(1); assert.deepEqual([...snake.body], START); snake.step(1, 0, worldOf(false)); snake.steer(way); assert.equal(snake.now, 'goes'); const [head, ...rest] = snake.body; assert.deepEqual({ x: head.x - way[0], y: head.y - way[1] }, rest[0]); assert.ok(START.some(({ x, y }) => x === rest[0].x && y === rest[0].y)); snake.body.slice(1).forEach((one, i) => assert.equal(Math.abs(one.x - snake.body[i].x) + Math.abs(one.y - snake.body[i].y), 1)); }
});
test('whoever sees where they go gets to everybody: there is always somebody to eat and always a way there', () => {
  for (const phone of [false, true]) for (let seed = 1; seed <= 6; seed++) {
    const world = worldOf(phone); const snake = new Snake(seed); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer([1, 0]);
    for (let i = 0; i < 700; i++) {
      on(snake, clock, world); const head = snake.body[0]; const said = `${phone ? 'phone' : 'desk'} ${seed}, step ${i}`; assert.equal(snake.now, 'goes', said); assert.equal(snake.body.length, 4);
      const { left, right, up, down } = world.near; assert.ok([...snake.foods.values()].some(({ x, y }) => x >= head.x - left && x <= head.x + right && y >= head.y - down && y <= head.y + up), `nobody to eat: ${said}`); for (const key of snake.foods.keys()) assert.ok(!snake.pits.has(key), said); assert.ok(Math.abs(snake.speed - SPEED * FASTER ** snake.eaten) < 1e-9);
      const way = wayTo(snake); assert.ok(way, `no way: ${said}`); snake.steer(way);
    } assert.ok(snake.eaten > 25, `${snake.eaten}`); assert.ok(snake.pits.size > 20);
  }
});
test('nothing goes from the ground right before the head, and between two gaps something stays', () => {
  for (const cells of SHAPES) assert.equal(new Set(cells.map(String)).size, cells.length); const world = worldOf(false); const snake = new Snake(5); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer([0, 1]); let had = new Set<number>(); const since = new Map<number, number>();
  for (let i = 0; i < 250; i++) { on(snake, clock, world); const head = snake.body[0]; for (const [key, { x, y }] of snake.pits) if (!had.has(key)) assert.ok(Math.max(Math.abs(x - head.x), Math.abs(y - head.y)) >= 6); for (const [key, { from }] of snake.pits) { /** What is gone stays gone. */ if (had.has(key)) assert.equal(from, since.get(key)); since.set(key, from); } had = new Set(snake.pits.keys()); const way = wayTo(snake); if (way) snake.steer(way); }
  // A gap is one shape: none is larger than the largest of them.
  const left = new Set(snake.pits.keys()); const most = Math.max(...SHAPES.map((one) => one.length)); for (const one of snake.pits.values()) { if (!left.delete(keyOf(one.x, one.y))) continue; let many = 1; const edge: Place[] = [one]; for (let at = edge.pop(); at; at = edge.pop()) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (left.delete(keyOf(at.x + dx, at.y + dy))) { many += 1; edge.push({ x: at.x + dx, y: at.y + dy }); } assert.ok(many <= most, `${many}`); }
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
  const world = worldOf(false); const snake = new Snake(7); const clock = { t: 1 }; snake.step(1, 0, world); snake.steer([1, 0]); const share = () => snake.pits.size / ((31 * 2 + 7) * (18 * 2 + 7));
  /** Round and round in one place, past whatever goes there. */ const round = (long: number) => { const until = clock.t + long; for (let i = 0; clock.t < until && snake.now === 'goes'; i++) { const { x, y } = snake.body[0]; const free = WAYS.filter(([dx, dy]) => !(dx === -snake.way[0] && dy === -snake.way[1]) && !snake.pits.has(keyOf(x + dx, y + dy))); free.sort((a, b) => Math.hypot(x + a[0] * 3, y + a[1] * 3) - Math.hypot(x + b[0] * 3, y + b[1] * 3)); snake.steer(free[0]); on(snake, clock, world); } };
  round(6); const first = share(); assert.ok(Math.abs(snake.gaps - GONE.first) < 1e-3 && first < GONE.first + 0.005, `${first}`); round(30); assert.equal(snake.now, 'goes'); const later = share(); assert.ok(later > first * 1.5, `${first} ${later}`); assert.ok(snake.gaps < GONE.most);
  for (let i = 0; i < 140; i++) { const { x, y } = snake.body[0]; const way = ([[1, 0], [0, 1], [0, -1]] as const).find(([dx, dy]) => !(dy && dy === -snake.way[1]) && !snake.pits.has(keyOf(x + dx, y + dy))); if (way) snake.steer(way); on(snake, clock, world); } assert.equal(snake.now, 'goes'); assert.equal(snake.gaps, GONE.first); assert.ok(share() < later, `${share()} ${later}`);
});
