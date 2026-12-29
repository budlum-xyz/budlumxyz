/**
 * What nobody would do on purpose, many times over: addresses of anything,
 * things that were kept by somebody else, steps back in the middle of steps,
 * and a land on which everything happens at once. Every story comes from a
 * number, and that is said when one of them ends badly:
 * `CHAOS_SEED=… CHAOS_STORIES=1 npm test` tells it again.
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readAsked } from '../../shared/asked.ts';
import { chance } from '../../shared/chance.ts';
import { Example } from '../../shared/example/network.ts';
import { FAR, onLand } from '../../shared/land.ts';
import type { Cube, Place } from '../../shared/types.ts';

/** As much of a browser as these need: a canvas that takes everything, a history that takes its time, and whatever was kept. */
const pen = new Proxy({}, { get: (_, name) => (name === 'createRadialGradient' || name === 'createLinearGradient' ? () => ({ addColorStop: () => undefined }) : name === 'createPattern' ? () => ({ setTransform: () => undefined }) : name === 'measureText' ? () => ({ width: 40 }) : () => undefined), set: () => true });
const paper = () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) as unknown as HTMLCanvasElement;
const ears = new Map<string, ((event: unknown) => void)[]>(); const all: { hash: string; state: unknown }[] = [{ hash: '', state: null }]; let at = 0; let left = false; let kept: string | null = null; const hashOf = (url: string) => (url.includes('#') ? url.slice(url.indexOf('#')) : '');
const window_ = {
  matchMedia: () => ({ matches: false }), addEventListener: (name: string, ear: (event: unknown) => void) => { ears.set(name, [...(ears.get(name) ?? []), ear]); }, setTimeout, clearTimeout, localStorage: { getItem: () => kept, setItem: (_: string, value: string) => { kept = value; } }, location: { search: '', pathname: '/', get hash() { return all[at]!.hash; } },
  history: { get state() { return all[at]!.state; }, pushState: (state: unknown, _: string, url: string) => { all.splice(at + 1); all.push({ hash: hashOf(url), state }); at += 1; }, replaceState: (state: unknown, _: string, url: string) => { all[at] = { hash: hashOf(url), state }; }, back: () => { setTimeout(() => { if (at === 0) { left = true; return; } at -= 1; for (const ear of ears.get('popstate') ?? []) ear({}); }, 1); } },
};
Object.assign(globalThis, { document: { createElement: paper, documentElement: { style: {}, dataset: {} }, visibilityState: 'visible' }, window: window_, requestAnimationFrame: () => 1, cancelAnimationFrame: () => undefined, DOMMatrix: class {} });
const store = await import('../../site/src/store.ts'); const { wayOf } = await import('../../site/src/world/walk.ts'); const { LandPainter } = await import('../../site/src/world/land.ts'); const { frameOf, spotKey } = await import('../../site/src/world/frame.ts'); const { Depth } = await import('../../site/src/stones/depth.ts');

const SEED = Number(process.env.CHAOS_SEED ?? 20_261_229); const STORIES = Number(process.env.CHAOS_STORIES ?? 40);
/** Tells so many stories, and says which one it was that ended badly. */
async function tells(many: number, tell: (next: () => number, seed: number) => void | Promise<void>) { for (let i = 0; i < Math.max(1, Math.round((many * STORIES) / 40)); i++) { const seed = SEED + i; try { await tell(chance(seed), seed); } catch (error) { if (error instanceof Error) error.message = `${error.message}\nCHAOS_SEED=${seed}`; throw error; } } }
const one = <T>(next: () => number, from: readonly T[]): T => from[Math.floor(next() * from.length)]!; const whole = (next: () => number, most: number) => Math.floor(next() * most);
/** A window somebody may have. */
const windowOf = (next: () => number) => { const [wide, high] = one<readonly [number, number]>(next, [[1440, 900], [390, 844], [844, 390], [2560, 1300]]); return frameOf(wide, high, one(next, [1, 2, 3])); };

describe('chaos on the page', () => {
  test('whatever stands in an address leads somewhere, and that has an address of its own', async () => {
    const parts = ['wallet', 'map', 'token', 'at', 'open', 'known', 'go', 'market', 'price', 'search', 'transfer', 'own', 'nft', 'nfts', 'tokens', '/', '/', '/', ',', '#', '@1', '@99', '2:', '0:', '-', '%', '%E0', '%2F', ' ', '0', '1', '-1', '47,12', '9999999,1', '1000000,1', '999999,-999999', 'beyza.bud', 'BUD', '__proto__', 'constructor', '\u0000', '🌸', 'ğ', 'a'.repeat(500)];
    await tells(4000, (next) => {
      const said = `#${Array.from({ length: 1 + whole(next, 9) }, () => one(next, parts)).join('')}`; const view = store.readAddress(said); assert.deepEqual(store.readAddress(`#${store.addressOf(view)}`), view, JSON.stringify(said)); if ('x' in view && view.x !== null && view.y !== null) assert.ok(onLand({ x: view.x, y: view.y }), said);
      let out = view; for (let i = 0; out.at !== 'land'; i++) { assert.ok(i < 210, said); out = store.outOf(out); }
    });
  });
  test('whatever is written into the search is read at once', async () => {
    const parts = [' ', '\t', ' '.repeat(4000), 'x', 'y', ':', '=', ',', ';', '-', '−', '+', '0', '7', '123', '99999999', '#', '0x', 'ab'.repeat(32), '.bud', 'a-b', 'İ', 'ı', '🌸', '\u202e', '(', '\\', '%', '_'];
    await tells(4000, (next) => { const said = Array.from({ length: 1 + whole(next, 8) }, () => one(next, parts)).join(''); const from = performance.now(); const { place, block, address } = readAsked(said); assert.ok(performance.now() - from < 60, `${Math.round(performance.now() - from)} ms for ${JSON.stringify(said.slice(0, 60))}`); if (place) assert.ok(onLand(place)); if (block !== null) assert.ok(Number.isSafeInteger(block)); if (address) assert.match(address, /^[0-9a-f]{64}$/); });
  });
  test('whatever was kept is read as far as it can be', async () => {
    const good = (n: number) => ({ address: n.toString(16).padStart(64, '0'), name: null, x: 40 + n, y: 9, role: 'person', mine: true }); const odd = [null, 7, 'x', [], {}, { address: 5 }, { ...good(900), x: '40' }, { ...good(901), y: 1e9 }, { ...good(902), address: 'zz' }, undefined];
    await tells(400, (next) => {
      const wallets = Array.from({ length: whole(next, 9) }, (_, i) => (next() < 0.5 ? good(i + 1) : one(next, odd))); const whom = wallets.filter((had) => had !== null && typeof had === 'object' && 'mine' in had && typeof had.x === 'number' && onLand({ x: had.x, y: had.y }) && /^[0-9a-f]{64}$/.test(had.address)).map((had) => (had as { address: string }).address);
      kept = one(next, [JSON.stringify({ wallets, first: one(next, odd), apps: one(next, [['garden'], ['garden', 7], 'garden', null, {}]), dock: one(next, odd) }), JSON.stringify({ wallets }), JSON.stringify(one(next, odd)) ?? '', '{', '']); const could = kept.includes('"wallets"'); for (const ear of ears.get('storage') ?? []) ear({ key: 'budlum.kept' });
      const now = store.kept(); if (could) assert.deepEqual(now.wallets.map(({ address }) => address), whom); else assert.deepEqual(now.wallets, []); assert.ok(now.first === null || typeof now.first === 'string'); for (const had of [...now.apps, ...now.dock]) assert.equal(typeof had, 'string'); assert.ok(Array.isArray(store.mineOf(now)));
      // And whoever comes along after that is kept with them.
      store.keepWallet({ ...good(77), role: 'person' }); assert.ok(store.kept().wallets.some(({ address }) => address === good(77).address)); assert.equal(store.kept().wallets.length, new Set(store.kept().wallets.map(({ address }) => address)).size);
    });
  });
  test('steps on and back, as fast as they come, never lead out of the page and end where the address says', async () => {
    const rests = () => new Promise((go) => { setTimeout(go, 4); }); const places = ['', '#own', '#market', '#go', '#wallet/a', '#wallet/a/tokens', '#wallet/b', '#map/a', '#map/a/b', '#at/40,9', '#open/40,9'].map(store.readAddress);
    await tells(60, async (next) => {
      for (let i = 0; i < 40; i++) { const what = next(); if (what < 0.45) store.go(one(next, places), { instead: next() < 0.2 }); else if (what < 0.8) store.back(); else await rests(); } await rests(); await rests();
      assert.equal(left, false, 'the page was left'); assert.equal(store.addressOf(store.readAddress(all[at]!.hash)), store.addressOf(store.now())); for (let i = 0; store.now().at !== 'land'; i++) { assert.ok(i < 400, 'it goes round in circles'); store.back(); await rests(); } assert.equal(left, false);
    });
  });
  test('a way is the same whether one goes it or reckons it, and a far one takes no longer', async () => {
    const goes = (from: Place, to: Place) => { const way = [from]; let { x, y } = from; const corner = Math.abs(to.x - x) > 3 ? Math.round((x + to.x) / 2) : x; for (const [a, b] of [[corner, y], [corner, to.y], [to.x, to.y]] as const) while (x !== a || y !== b) { if (x !== a) x += Math.sign(a - x); else y += Math.sign(b - y); way.push({ x, y }); } return way; };
    await tells(2000, (next) => { const spot = () => ({ x: whole(next, 61) - 30, y: whole(next, 61) - 30 }); const [from, to] = [spot(), next() < 0.1 ? spot() : { x: whole(next, 9) - 4, y: whole(next, 9) - 4 }]; const { long, at: nth } = wayOf(from, to); const said = ({ x, y }: Place) => `${x} ${y}`; assert.deepEqual(Array.from({ length: long }, (_, i) => said(nth(i))), goes(from, to).map(said)); });
    const land = painter(); const from = performance.now(); land.send({ x: -FAR, y: -FAR }, { x: FAR, y: FAR }, 1, null); assert.ok(performance.now() - from < 50, 'from one end of the land to the other'); assert.equal(wayOf({ x: -FAR, y: -FAR }, { x: FAR, y: FAR }).long, FAR * 4 + 1);
  });
  test('whatever happens on the land, and all at once, it comes to rest and everybody stands where they belong', async () => {
    await tells(120, (next) => {
      const land = painter(); let t = 1; const spot = () => ({ x: whole(next, 70) - 35, y: whole(next, 50) - 25 }); const known: Cube[] = []; const free = () => { let place = spot(); while (known.some(({ x, y }) => x === place.x && y === place.y)) place = spot(); return place; }; for (let i = 0; i < 24; i++) known.push(({ address: (i + 1).toString(16).padStart(64, '0'), name: null, ...free(), role: one(next, ['person', 'validator'] as const), empty: next() < 0.3, claimed: true })); const own = known.slice(0, 2); land.own = new Set(own.map(({ address }) => address)); land.put(known.map((had) => ({ ...had })), t);
      const cells = () => new Map(Array.from({ length: whole(next, 40) }, () => { const [c, r] = [whole(next, 60), whole(next, 30)]; return [spotKey(c, r), [c, r, one(next, ['a', 'b'])] as const] as const; }));
      const does: readonly (() => void)[] = [() => land.touch(whole(next, 1440), whole(next, 900), t), () => land.leave(t), () => land.stand(next() < 0.8 ? spot() : null, t + next() * 0.5), () => land.wave(spot(), t), () => { land.send(spot(), spot(), t, one(next, known).address); }, () => { land.trail(spot(), spot(), t); }, () => land.trailOff(t), () => land.take(cells(), t, next() < 0.5 ? [30, 15] : null, next() < 0.3 ? () => next() * 2 : undefined), () => land.leaves(one(next, ['gather', 'sweep', null] as const), [[700, 400]], t), () => land.lift(one(next, known), t), () => land.lay(one(next, known), t), () => land.only(next() < 0.5 ? new Set([known[3]!.address]) : null, t), () => land.mood(one(next, ['sad', 'calm'] as const), t), () => land.mark(next() < 0.5 ? spot() : null, t), () => land.bare(next() < 0.5, t), () => land.light(one(next, ['a', 'b', 'c']), next() < 0.7 ? { on: one(next, ['land', 'page'] as const), x: whole(next, 20), y: whole(next, 20), rx: 1 + whole(next, 40), ry: 1 + whole(next, 30), lines: next(), glow: next() * 0.2 } : null, t, next()), () => { const who = one(next, known); Object.assign(who, free(), { empty: next() < 0.3 }); land.put([{ ...who }], t); }, () => { const [a, b] = [one(next, known), one(next, known)]; const was = { x: a.x, y: a.y }; Object.assign(a, { x: b.x, y: b.y }); Object.assign(b, was); land.put([{ ...a }, { ...b }], t); }, () => land.forget({ left: -20, right: 20, low: -12, high: 12 }), () => land.camera.fly(t, whole(next, 60) - 30, whole(next, 40) - 20, one(next, [1, 0.5, 1.6])), () => land.camera.set(next() * 40 - 20, next() * 40 - 20), () => land.wakes(t), () => land.winks(t), () => land.size(windowOf(next)), () => land.turn(one(next, known).address, t)];
      for (let i = 0; i < 160; i++) { one(next, does)(); if (next() < 0.8) { land.draw(t, next() < 0.4 ? { x: whole(next, 1440), y: whole(next, 900) } : null, next() < 0.3); t += next() ** 3 * 0.9; } }
      // Nobody does anything any more: whatever was still going on comes to an end.
      land.leaves(null, [], t); land.take(new Map(), t, null); land.trailOff(t); land.leave(t); land.stand(null, t); let still = 0; for (let i = 0; i < 1400 && still < 12; i++) { t += 0.02; still = land.draw(t, null) ? 0 : still + 1; } assert.ok(still >= 12, 'it does not come to rest');
      for (const who of own) assert.ok(land.find(who.address), 'one’s own wallet was forgotten'); const places = new Set<string>(); for (const { address } of known) { const cube = land.find(address); if (!cube) continue; assert.equal(cube.address, address); assert.equal(land.cubeAt(cube)?.address, address); places.add(`${cube.x} ${cube.y}`); } assert.equal(places.size, known.filter(({ address }) => land.find(address)).length, 'two of them stand on one cube');
    });
  });
  test('behind the ground nobody gets lost, whatever is pressed and however the page is turned', async () => {
    const real = performance.now.bind(performance); let t = 1000; const frames: (() => void)[] = []; Object.assign(globalThis, { requestAnimationFrame: (draw: () => void) => frames.push(draw) }); performance.now = () => t;
    try {
      await tells(60, (next) => {
        const depth = new Depth(paper()); frames.length = 0; Object.assign(depth, { paper: { pencil: paper(), real: paper(), shade: paper(), sparkle: paper(), pencils: spots, reals: spots } }); const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g']; const stones = () => ids.slice(0, 1 + whole(next, 6)).map((id, i) => ({ id, name: id, shape: i % 5, x: Math.cos(i * 2.4) * (200 + i * 60), y: Math.sin(i * 2.4) * (200 + i * 60), size: 1, turn: 0 })); const scene = () => ({ key: one(next, ['one', 'two', 'three']), middle: next() < 0.8, token: null, side: next() < 0.5, stones: stones() }); const round = () => ids.slice(whole(next, 3), 3 + whole(next, 4)).map((id, i) => ({ id, name: id, shape: i % 5 })); const way = () => { const list = [...ids].sort(() => next() - 0.5).slice(0, whole(next, 6)); return list.map((id, i) => ({ id, name: id, shape: i % 5, from: i === 0 ? -1 : whole(next, i) })); };
        const size = () => depth.size(windowOf(next)); size(); depth.quiet = next() < 0.2; const links = () => { const list = way(); return [list, whole(next, Math.max(1, list.length))] as const; };
        const does: readonly (() => void)[] = [size, () => depth.show(scene(), { past: next() < 0.3, wait: next() }), () => depth.hide(next() < 0.5), () => depth.go_(next() < 0.7 ? one(next, ids) : null, round()), () => depth.owns(round()), () => depth.through(one(next, ids), scene(), next() < 0.3 ? one(next, ids) : null), () => { const [list, open] = links(); depth.walk(list, open, round(), { title: 'x' }); }, () => depth.zoom(0.5 + next(), whole(next, 1440), whole(next, 900)), () => depth.shift(whole(next, 400) - 200, whole(next, 400) - 200), () => depth.point(next() < 0.8 ? { x: whole(next, 1440), y: whole(next, 900) } : null), () => depth.wake(one(next, [...ids, null])), () => depth.again(), () => { depth.hit(whole(next, 1440), whole(next, 900)); depth.hitMiddle(whole(next, 1440), whole(next, 900)); const mark = depth.thread(one(next, ids), '1.200 BUD', 13, 20); if (mark) assert.ok(Number.isFinite(mark.x) && Number.isFinite(mark.y)); }, () => depth.stand(null, { side: next() < 0.5 })];
        const runs = (many: number) => { for (let i = 0; i < many; i++) { t += 16; for (const draw of frames.splice(0)) draw(); } }; for (let i = 0; i < 120; i++) { one(next, does)(); if (next() < 0.7) runs(whole(next, 30)); } runs(400);
        const { view, eye, shown, ghosts, turn, move } = depth as unknown as { view: { x: number; y: number; k: number }; eye: { x: number; y: number; z: number }; shown: { goes: number | null }[]; ghosts: unknown[]; turn: unknown; move: unknown }; for (const n of [view.x, view.y, view.k, eye.x, eye.y, eye.z]) assert.ok(Number.isFinite(n), 'one looks at nothing'); assert.ok(view.k > 0 && eye.z > 0); assert.ok(shown.filter((had) => had.goes === null).length <= 1, 'two scenes at once'); assert.equal(ghosts.length, 0); assert.equal(turn, null); if (shown.length) assert.equal(move, null); assert.ok(frames.length <= 1, `${frames.length} pictures asked for at once`);
      });
    } finally { performance.now = real; }
  });
  test('an example that slept has the same books as one that was awake', async () => {
    await tells(6, async (next) => {
      let now = Date.UTC(2026, 11, 29, 10, 0, 20) + whole(next, 1000) * 3000; const awake = new Example(() => now); const slept = new Example(() => now); const ticks = (it: Example) => { (it as unknown as { tick: () => void }).tick(); }; let told = 0; (slept as unknown as { watchers: Set<() => void> }).watchers.add(() => { told += 1; });
      for (let i = 0; i < 300; i++) { now += 3000; ticks(awake); } ticks(slept); assert.equal(told, 1, 'only the last block is told'); assert.deepEqual(await slept.transfers({}), await awake.transfers({})); assert.deepEqual(await slept.tokens(), await awake.tokens());
      // After a day there is no end to it either.
      now += 86_400_000 * 9; const from = performance.now(); ticks(slept); assert.ok(performance.now() - from < 1500); assert.equal((await slept.status()).block, (await awake.status()).block);
    });
  });
});
/** Where a stone is on its paper, for one that is nowhere. */
const spots = Array.from({ length: 12 }, () => [0, 0, 100, 100, 0, 0, 100, 100] as const);
function painter() { const land = new LandPainter(paper(), paper()); land.size(frameOf(1440, 900, 1)); land.sprites = { get: () => ({ image: paper(), room: 0, side: 30 }) } as never; return land; }
