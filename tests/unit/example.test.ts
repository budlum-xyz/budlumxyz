import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { calledOf } from '../../shared/asked.ts';
import { Example } from '../../shared/example/network.ts';
import { canTake, HOME, inside, keyOf, TEAM } from '../../shared/land.ts';
import type { Page, Transfer } from '../../shared/types.ts';

const NOW = Date.UTC(2026, 11, 27, 10, 24, 30);
const ALL = { left: -20_000, right: 20_000, low: -20_000, high: 20_000 };
test('everybody sees the same examples, and each of them says that it is one', async () => {
  const [a, b] = [new Example(() => NOW), new Example(() => NOW)]; assert.deepEqual(await a.status(), await b.status()); assert.deepEqual((await a.transfers({})).list, (await b.transfers({})).list); const { cubes } = await a.land(ALL); assert.deepEqual(cubes, (await b.land(ALL)).cubes); assert.ok(cubes.every((one) => one.example === true));
  assert.ok((await a.tokens()).every((one) => one.example === true)); assert.ok((await a.nfts({})).list.every((one) => one.example === true && /^e\d+$/.test(one.id)), 'and no number of theirs can be one of the chain');
  // They are on no chain: in no block, and nobody can take a place among them.
  assert.equal(a.chain, null); assert.equal(await a.block(), null); assert.deepEqual(await a.take({ address: 'a'.repeat(64), x: 300, y: 300, at: NOW, proof: '' }), { ok: false, why: 'away' });
});
test('the game has the same ones: who they are, where they stand and what they are called', async () => {
  const { cubes } = await new Example(() => NOW).land(ALL); const said = cubes.map(({ address, x, y, role, name }) => `${address} ${x} ${y} ${role.charAt(0)}${name ? ` ${calledOf(name)}` : ''}`).join('\n'); assert.equal(cubes.length, 112);
  // src/soon/examples.ts of budlum.com is held to the same.
  assert.equal(createHash('sha256').update(said).digest('hex'), '9e012d015490db7b56365d516bdc3e4faba7bc63a91ed0be4a04502abcb5b05f');
});
test('its books are right: what is held is what there is', async () => {
  const example = new Example(() => NOW); const { cubes, tiles } = await example.land({ left: -20_000, right: 20_000, low: -20_000, high: 20_000 }); assert.equal(new Set(cubes.map(({ x, y }) => keyOf(x, y))).size, cubes.length); const ours = cubes.filter((one) => inside(one, HOME)); assert.equal(ours.length, TEAM.length); assert.ok(cubes.filter((one) => !inside(one, HOME)).every(canTake)); assert.equal(cubes.filter((one) => one.role === 'developer').length, 0, 'there is no developer yet'); assert.equal(tiles.length, 0); assert.ok(cubes.length < 130, 'it is no crowd'); assert.ok(cubes.some((one) => one.empty), 'somebody has nothing yet');
  const held = new Map<string, bigint>(); for (const { address, empty } of cubes) { const wallet = await example.wallet(address); assert.ok(wallet); for (const { token, amount } of wallet.holdings) { assert.ok(BigInt(amount) > 0n); held.set(token, (held.get(token) ?? 0n) + BigInt(amount)); } if (wallet.stake) held.set('BUD', (held.get('BUD') ?? 0n) + BigInt(wallet.stake)); if (empty) assert.equal(wallet.holdings.length, 0); }
  for (const token of await example.tokens()) assert.equal(held.get(token.id), BigInt(token.supply), token.id);
});
test('a wallet, whom it dealt with and its transfers tell one story', async () => {
  const example = new Example(() => NOW); const wallet = await example.wallet('beyza.bud'); assert.ok(wallet); assert.deepEqual([wallet.cube.x, wallet.cube.y], [5, 2]); assert.deepEqual(wallet.holdings, [{ token: 'BUD', amount: '7810000000' }, { token: 'ETH', amount: '1500000000' }, { token: 'BTC', amount: '2000000' }]); const ties = await example.ties('beyza.bud'); const all: Transfer[] = []; let before: string | undefined; do { const page: Page<Transfer> = await example.transfers({ who: 'beyza.bud', before }); all.push(...page.list); before = page.next ?? undefined; } while (before); const others = all.filter((one) => one.from !== one.to); assert.equal(ties.reduce((sum, one) => sum + one.out + one.in, 0), others.length); assert.equal(wallet.sent, all.filter((one) => one.from === wallet.cube.address).length);
  assert.ok(all.every((one, i) => i === 0 || all[i - 1] === undefined || (all[i - 1]?.at ?? 0) >= one.at));
});
test('goods go from hand to hand without a gap', async () => { const example = new Example(() => NOW); const ways = await example.ways(); assert.equal(ways.length, 1); for (const { steps, who, nft } of ways) { assert.equal(steps[0]?.from, null); steps.slice(1).forEach((step, i) => { assert.equal(step.from, steps[i]?.to); assert.ok(step.at > (steps[i]?.at ?? 0)); }); assert.equal(steps.at(-1)?.to, nft.owner); assert.equal(who.length, new Set(steps.map((one) => one.to)).size); } });
test('whoever is found by name and by address is found once', async () => {
  const example = new Example(() => NOW); const [who] = (example as unknown as { people: { cube: { address: string; name: string | null } }[] }).people.slice(9); assert.ok(who); const begins = who.cube.address.slice(0, 8); who.cube.name = `${begins}.bud`; const found = await example.search(begins); assert.deepEqual(found.map((one) => one.kind), ['wallet']); who.cube.name = null; assert.deepEqual((await example.search(begins)).map((one) => one.kind), ['wallet']);
});
test('search finds what is there and nothing where nothing is', async () => { const example = new Example(() => NOW); const kinds = async (words: string) => [...new Set((await example.search(words)).map((one) => one.kind))]; assert.deepEqual(await kinds('garden'), ['app']); assert.deepEqual((await example.search('btc')).map((one) => one.kind === 'token' && one.token.example), [true], 'a token of theirs says that it is an example'); assert.deepEqual(await kinds('x 300 y 300'), ['place']); assert.deepEqual(await kinds('zzzzqq'), []); assert.deepEqual(await kinds('   '), []); assert.ok((await kinds('kırılma')).includes('nft')); assert.deepEqual((await example.search('beyza'))[0]?.kind, 'wallet'); for (const who of ['beyza', 'beyza.bud', 'beyza.example', '6,3']) assert.equal((await example.wallet(who))?.cube.name, 'beyza.example', who); });
