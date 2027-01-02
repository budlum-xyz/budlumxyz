/** The land with the network on it and the example wallets beside it: what is an example says so, and nothing of it is counted with what is real. */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, test } from 'node:test';
import { BUD } from '../../shared/amounts.ts';
import { Example } from '../../shared/example/network.ts';
import { HOME, inside, keyOf, TEAM } from '../../shared/land.ts';
import { Both, isElsewhere } from '../../site/src/net/both.ts';
import { Own } from '../../site/src/net/own.ts';
import { ONE, town, who, type FakeApp } from '../fixtures/app.ts';

const WIDE = { left: -400, right: 400, low: -400, high: 400 }; const NOW = Date.UTC(2027, 0, 2, 9); const real = globalThis.fetch; let app: FakeApp; let own: Own; let made: Example; let land: Both;
beforeEach(async () => {
  app = town(); Object.assign(globalThis, { document: { visibilityState: 'visible' }, window: { setTimeout: () => 0, clearTimeout: () => undefined } }); globalThis.fetch = (async (_: unknown, init?: RequestInit) => { const { method, params } = JSON.parse(String(init?.body)) as { method: string; params?: Record<string, unknown> }; return Response.json({ result: app.answer(method, params) }); }) as typeof fetch;
  const one = await Own.open(async () => ({ ok: false, why: 'away' })); assert.ok(one); own = one; await (own as unknown as { rest: Promise<void> }).rest; made = new Example(() => NOW); land = new Both(made, own);
});
afterEach(() => { globalThis.fetch = real; });
const again = async () => { const one = await Own.open(async () => ({ ok: false, why: 'away' })); assert.ok(one); await (one as unknown as { rest: Promise<void> }).rest; return new Both(made, one); };

describe('the network and the examples on one land', () => {
  test('everybody of both is there, and only the examples say that they are one', async () => { const { cubes } = await land.land(WIDE); const examples = cubes.filter((one) => one.example); assert.equal(examples.length, 112); assert.equal(cubes.length - examples.length, app.lots.size); assert.equal(new Set(cubes.map(keyOf_)).size, cubes.length, 'nobody stands on somebody else'); assert.equal(examples.filter((one) => inside(one, HOME)).length, TEAM.length, 'the face is whole'); });
  test('an example gives way to whoever takes its cube, and comes back to an empty one', async () => {
    const ayaz = (await land.wallet('ayaz.example'))?.cube; assert.ok(ayaz); app.say('lena', ayaz, 'Lena'); const now = await again(); const { cubes } = await now.land(WIDE); const there = cubes.filter(({ x, y }) => x === ayaz.x && y === ayaz.y); assert.deepEqual(there.map(({ address }) => address), [who('lena')]); assert.equal((await now.wallet(`${ayaz.x + 1},${ayaz.y}`))?.cube.address, who('lena')); assert.ok(!(await now.search('ayaz')).some((one) => one.kind === 'wallet'));
    app.say('lena', { x: 70, y: 70 }); const later = await again(); assert.ok((await later.land(WIDE)).cubes.some(({ address }) => address === ayaz.address)); assert.ok((await later.search('ayaz')).some((one) => one.kind === 'wallet'));
  });
  test('a name on the chain belongs to whoever has it, and an example never stands for them', async () => { assert.equal((await land.wallet('ayaz.bud'))?.cube.example, true, 'as long as nobody has it'); app.names.set(who('rosa'), 'ayaz.bud'); const now = await again(); assert.equal((await now.wallet('ayaz.bud'))?.cube.address, who('rosa')); assert.equal((await now.wallet('ayaz.example'))?.cube.example, true); const found = (await now.search('ayaz')).flatMap((one) => (one.kind === 'wallet' ? [one.who.example ?? false] : [])); assert.deepEqual(found, [false, true], 'whoever is real comes first'); });
  test('nothing of an example is among what happens, what is counted or what there is', async () => {
    const { list } = await land.transfers({}); const people = new Set(app.lots.keys()); assert.ok(list.length && list.every(({ from, to }) => people.has(to) || people.has(from))); assert.deepEqual(await land.status(), await own.status()); const holders = await land.holders(BUD); assert.ok(holders?.holders.every(({ who: one }) => !one.example)); assert.equal(await land.holders('BTC'), null);
    const tokens = await land.tokens(); assert.deepEqual(tokens.filter((one) => !one.example).map(({ id, price }) => [id, price]), [[BUD, null]]); assert.deepEqual(tokens.filter(isElsewhere).map(({ id }) => id), ['BTC', 'ETH']); assert.deepEqual((await land.search('btc')).filter((one) => one.kind === 'token'), []); assert.ok((await land.search('bud')).some((one) => one.kind === 'token' && !one.token.example));
  });
  test('an example has its own books, and the names and ties in them are examples too', async () => { const beyza = await land.wallet('beyza.example'); assert.deepEqual(beyza?.holdings.map(({ token }) => token), ['BUD', 'ETH', 'BTC']); const { list } = await land.transfers({ who: 'beyza.example' }); assert.ok(list.length > 5); const all = [...new Set(list.flatMap(({ from, to }) => [from, to]))]; assert.ok((await land.cubes(all)).every((one) => one.example)); assert.ok((await land.ties('beyza.example')).every(({ who: one }) => one.example)); });
  test('goods and pictures of both are there, and no number of one is that of another', async () => {
    const all: { id: string; example?: true }[] = []; let before: string | undefined; do { const page = await land.nfts({ before }); all.push(...page.list); before = page.next ?? undefined; } while (before); assert.equal(new Set(all.map(({ id }) => id)).size, all.length); assert.deepEqual(all.filter((one) => !one.example).map(({ id }) => id), ['0']); assert.equal(all.filter((one) => one.example).length, 5); assert.equal((await land.way('0'))?.nft.example, undefined); assert.equal((await land.way('e1'))?.nft.example, true); assert.equal((await land.ways()).filter(({ nft }) => nft.example).length, 1);
    assert.deepEqual((await land.nfts({ owner: who('ines') })).list.map(({ title }) => title), ['first light']);
  });
  test('Garden is there whether the chain counts it or not, and nothing that was made up is used of it', async () => { const apps = await land.apps(); assert.deepEqual(apps.map(({ name }) => name), ['Garden', 'Kite']); assert.equal(apps[0]?.uses, 0); app.app('Garden', 'rosa'); const now = await again(); const called = (await now.apps()).filter(({ name }) => name === 'Garden'); assert.deepEqual(called.map(({ id, url }) => [id, url]), [['garden', 'https://budlum.com/garden/'], ['2', 'https://garden.example.org/']], 'whoever calls themselves so is somebody else'); });
  test('the team’s own wallets stand on its cubes once they are named, and the examples there give way to them', async () => {
    const team = [who('rosa'), who('milo')]; const named = new Both(made, own, team); const { cubes } = await named.land({ left: HOME.left, right: HOME.right, low: HOME.low, high: HOME.high }); for (const [i, address] of team.entries()) { const at = TEAM[i]; const there = cubes.filter(({ x, y }) => x === at?.x && y === at.y); assert.deepEqual(there.map((one) => one.address), [address]); assert.equal((await named.wallet(`${(at?.x ?? 0) < 0 ? at?.x : (at?.x ?? 0) + 1},${(at?.y ?? 0) < 0 ? at?.y : (at?.y ?? 0) + 1}`))?.cube.address, address); }
    assert.equal(cubes.length, TEAM.length); assert.ok(!(await named.land(WIDE)).cubes.some(({ address, x, y }) => address === who('rosa') && x === 43 && y === 19), 'and nowhere else');
  });
  test('without a network the land, the team’s cubes and the examples are there, and nothing that is real', async () => {
    const alone = new Both(made, null); const { cubes } = await alone.land(WIDE); assert.equal(cubes.length, 112); assert.ok(cubes.every((one) => one.example)); assert.equal(await alone.wallet(who('rosa')), null); assert.deepEqual((await alone.transfers({})).list, []); assert.equal(await alone.holders(BUD), null); assert.ok((await alone.tokens()).every((one) => one.example)); assert.deepEqual(await alone.take({ address: 'a'.repeat(64), x: 90, y: 90, at: 1, proof: '' }), { ok: false, why: 'away' }); assert.equal((await alone.apps())[0]?.name, 'Garden');
  });
  test('while a network is looked for the examples are there, and whatever is asked of it waits for the answer', async () => { let come: (real: Own) => void = () => undefined; const looks = new Both(made, new Promise<Own>((go) => { come = go; })); assert.equal((await looks.land(WIDE)).cubes.length, 112); assert.equal((await looks.wallet('beyza.example'))?.cube.example, true); let said: unknown; const asks = looks.wallet(who('rosa')).then((one) => { said = one?.cube.called; }); await new Promise((later) => { setTimeout(later, 20); }); assert.equal(said, undefined); come(own); await asks; assert.equal(said, 'Rosa'); assert.equal((await own.wallet(who('rosa')))?.holdings[0]?.amount, String(900.5 * ONE)); });
});
const keyOf_ = ({ x, y }: { x: number; y: number }) => keyOf(x, y);
