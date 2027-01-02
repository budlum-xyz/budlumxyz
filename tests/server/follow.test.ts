import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { Answers } from '../../server/src/answer.ts';
import { Follower, gradeOf, kindOf, linkOf, WrongChain } from '../../server/src/follow.ts';
import { Rpc } from '../../server/src/rpc.ts';
import { Store } from '../../server/src/store.ts';
import { canTake, HOME, inside, keyOf, TEAM } from '../../shared/land.ts';
import type { Live } from '../../shared/types.ts';
import { FakeNode, said, word } from './node.ts';

const [ALIS, BORA, CEM] = ['a1', 'b2', 'c3'].map((one) => one.repeat(32)) as [string, string, string]; const MAKER = '6b0dced00658269b5da7da2630f3d3b4cb71946cdd0a0b493b150514db812319';
async function reach(follower: Follower): Promise<void> { for (let i = 0; i < 60; i++) if (!(await follower.turn())) return; throw new Error('it never caught up'); }

describe('what a real node said', () => {
  const node = new FakeNode(); const store = new Store(':memory:'); const answers = new Answers(store, { supply: '100000000000000' }); before(async () => { await node.open(); await reach(new Follower(store, new Rpc(node.url))); }); after(() => node.close());
  test('every block and every transfer is there', () => {
    const status = answers.status(); assert.equal(status.block, said.blocks.length - 1); assert.equal(status.network, 'devnet'); assert.equal(status.chain, '45262'); assert.equal(status.month, null); assert.equal(status.transfers, 8); assert.equal(answers.transfers({}).total, 8);
    const block = answers.block(59); assert.equal(block?.transfers.length, 1); assert.equal(block?.transfers[0]?.amount, '12000000'); assert.equal(block?.transfers[0]?.kind, 'send'); assert.equal(answers.block(9999), null);
  });
  test('a wallet holds what the node says, and its stake is told apart', () => {
    const wallet = answers.wallet(MAKER); assert.ok(wallet); assert.equal(wallet.holdings[0]?.amount, String(BigInt(said.balances[MAKER] ?? '0x0'))); assert.equal(wallet.stake, '2000000000'); assert.equal(wallet.cube.role, 'validator'); assert.equal(wallet.cube.empty, false); assert.equal(wallet.sent, 4); assert.equal(wallet.received, 2);
  });
  test('a stake goes to nobody else', () => { const [stake] = answers.transfers({ who: MAKER }).list; assert.equal(stake?.kind, 'stake'); assert.equal(stake?.from, stake?.to); });
  test('ties count both directions', () => { const ties = answers.ties(MAKER); assert.equal(ties.length, 2); const [first] = ties; assert.equal(first?.out, 2); assert.equal(first?.in, 1); assert.equal(first?.sent, '17000000'); assert.equal(first?.got, '750000'); });
  test('nobody stands on the first screen or on somebody else, and the team is there', () => {
    const { cubes } = answers.land({ left: -200, right: 200, low: -200, high: 200 }); const own = cubes.filter((one) => one.address); assert.equal(own.length, 4); assert.ok(own.every((one) => canTake(one))); assert.equal(new Set(cubes.map(({ x, y }) => keyOf(x, y))).size, cubes.length); const team = cubes.filter((one) => !one.address); assert.equal(team.length, TEAM.length); assert.ok(team.every((one) => inside(one, HOME)));
  });
  test('the first address, 0, is nobody', () => { assert.equal(answers.find('0'.repeat(64)), null); });
});

describe('while the chain goes on', () => {
  const node = new FakeNode(3); const store = new Store(':memory:'); const answers = new Answers(store, { supply: '100000000000000', gateway: 'https://{name}.example.org/' }); let follower: Follower; const heard: Live[] = [];
  before(async () => { await node.open(); follower = new Follower(store, new Rpc(node.url), { first: [CEM] }); follower.watch((live) => { heard.push(live); }); await reach(follower); }); after(() => node.close());
  test('those the first block gave something to are there before they do anything', () => { assert.ok(answers.find(CEM)); });
  test('a new block is told at once, with what is in it', async () => {
    node.balances[BORA] = '0xf4240'; node.names[ALIS] = ['alis.bud', 'cicek.bud']; node.sites.add('cicek.bud'); node.make([{ from: ALIS, to: BORA }]); heard.length = 0; await reach(follower); assert.equal(heard.length, 1); assert.equal(heard[0]?.transfers[0]?.to, BORA); assert.equal(answers.find(BORA)?.empty, false); assert.equal(answers.find(ALIS)?.empty, true);
    assert.equal(answers.find('alis.bud')?.address, ALIS); assert.equal(answers.find('cicek.bud')?.address, ALIS); const wallet = answers.wallet('alis.bud'); assert.deepEqual(wallet?.names, ['alis.bud', 'cicek.bud']); assert.equal(wallet?.sites[0]?.url, 'https://cicek.example.org/');
  });
  test('search finds names, places, blocks, transfers and the beginning of an address', () => {
    const kinds = (words: string) => answers.search(words).map((one) => one.kind); assert.deepEqual(kinds('cicek'), ['wallet', 'site']); assert.deepEqual(kinds('ÇİÇEK'), ['wallet', 'site']); assert.deepEqual(kinds('3'), ['block']); assert.deepEqual(kinds(`0x${ALIS}`), ['wallet']); assert.deepEqual(kinds('a1a1a1a1'), ['wallet']); assert.deepEqual(kinds('x 120 y -44'), ['place']); assert.deepEqual(kinds('bud').slice(0, 1), ['token']); assert.deepEqual(kinds('%'), []); assert.deepEqual(kinds('_'), []);
    const { hash } = answers.transfers({}).list[0] ?? { hash: '' }; assert.deepEqual(kinds(hash), ['transfer']);
  });
  test('blocks that are taken back are taken back here as well', async () => {
    const place = answers.find(BORA); const had = answers.transfers({}).total ?? 0; node.make([{ from: BORA, to: CEM }]); node.make([{ from: CEM, to: ALIS }]); await reach(follower); assert.equal(answers.transfers({}).total, had + 2);
    node.blocks.length -= 2; node.balances[BORA] = '0x5'; node.make([{ from: BORA, to: ALIS }], 5); node.make([], 5); node.make([], 5); await reach(follower); assert.equal(answers.transfers({}).total, had + 1); assert.equal(answers.transfers({ who: CEM }).total, 0); assert.equal(answers.status().block, node.blocks.length - 1); assert.equal(answers.block(node.blocks.length - 1)?.hash, node.blocks.at(-1)?.hash.slice(2));
    assert.equal(answers.wallet(BORA)?.holdings[0]?.amount, '5'); assert.deepEqual([answers.find(BORA)?.x, answers.find(BORA)?.y], [place?.x, place?.y]);
  });
  test('what more consensuses confirm is said, and never less than before', async () => {
    node.make([{ from: ALIS, to: BORA }]); const hash = node.blocks.at(-1)?.transactions[0]?.hash ?? ''; const now = Date.now; try {
      await reach(follower); assert.equal(answers.transfer(hash)?.grade, 'block'); node.receipts[hash] = { finality: 'final', grade: 'dual_family' }; let later = 60_000; Date.now = () => now() + later; await reach(follower); assert.equal(answers.transfer(hash)?.grade, 'dual'); assert.equal(answers.block(node.blocks.length - 1)?.grade, 'dual');
      node.receipts[hash] = { finality: 'in_block', grade: null }; later = 120_000; await reach(follower); assert.equal(answers.transfer(hash)?.grade, 'dual');
    } finally { Date.now = now; }
  });
  test('an application stands on the land, whoever made it wears the wide flower, and what goes to it counts as a use', async () => {
    node.apps.push({ id: 7, name: 'Garden\u202e', developer: `0x${CEM}`, category: 'SocialFi', website_url: 'javascript:alert(1)', developer_attested: true, verified: false }); const own = new Follower(store, new Rpc(node.url)); await reach(own); const [app] = answers.apps(); assert.equal(app?.name, 'Garden'); assert.equal(app?.url, null); assert.equal(app?.category, 'social'); assert.equal(answers.find(CEM)?.role, 'developer');
    const { tiles, cubes } = answers.land({ left: -200, right: 200, low: -200, high: 200 }); const [tile] = tiles; assert.ok(tile); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) assert.ok(!cubes.some((one) => one.x === tile.x + dx && one.y === tile.y + dy)); node.make([{ from: ALIS, to: CEM }]); await reach(own); assert.equal(answers.apps()[0]?.uses, 1); assert.equal(answers.transfers({ who: ALIS }).list[0]?.app, '7'); assert.equal(answers.wallet(ALIS)?.apps[0]?.uses, 1);
  });
  test('an NFT keeps every hand it went through', async () => {
    const own = new Follower(store, new Rpc(node.url)); await reach(own); node.nfts.push({ id: 1, owner: `0x${ALIS}`, author: null, object: `0x${word(77)}`, visibility: 'public', bud: { name: 'Çay, ilk hasat', tags: ['ürün'] } }); node.make([{ from: ALIS, to: ALIS, type: 'NftMint', amount: '0x0' }]); await reach(own); assert.equal(answers.nfts({ words: 'cay' }).list[0]?.title, 'Çay, ilk hasat'); assert.deepEqual(answers.search('nft').map((one) => one.kind), ['nft']); assert.equal(answers.ways().length, 0);
    const [nft] = node.nfts; assert.ok(nft); nft.owner = `0x${BORA}`; node.make([{ from: ALIS, to: BORA, type: 'NftTransfer', amount: '0x0' }]); await reach(own); const [way] = answers.ways(); assert.deepEqual(way?.steps.map((one) => [one.from, one.to]), [[null, ALIS], [ALIS, BORA]]); assert.equal(way?.arrived, false); assert.equal(answers.transfers({ who: BORA }).list[0]?.nft, '1'); assert.equal(answers.nfts({ owner: ALIS }).total, 0);
    node.nfts.length = 0; node.make([{ from: BORA, to: BORA, type: 'NftBurn', amount: '0x0' }]); await reach(own); assert.equal(answers.nfts({}).total, 0);
  });
  test('pages follow each other without a gap', async () => {
    const own = new Follower(store, new Rpc(node.url)); for (let i = 0; i < 41; i++) node.make([{ from: ALIS, to: BORA }, { from: BORA, to: BORA }]); await reach(own); const all: string[] = []; let from: string | undefined; do { const page = answers.transfers({ who: BORA, before: from }); all.push(...page.list.map((one) => one.hash)); from = page.next ?? undefined; } while (from); assert.equal(all.length, answers.transfers({ who: BORA }).total); assert.equal(new Set(all).size, all.length);
  });
  test('whoever is found by name and by address is found once', async () => { node.names[CEM] = [`${CEM.slice(0, 8)}.bud`]; node.make([{ from: CEM, to: CEM, type: 'BnsSetPrimary' }]); await reach(follower); assert.equal(answers.find(CEM)?.name, `${CEM.slice(0, 8)}.bud`); assert.deepEqual(answers.search(CEM.slice(0, 8)).map((one) => (one.kind === 'wallet' ? one.who.address : one.kind)), [CEM]); });
  test('another chain is refused', async () => { node.chain = 45261; await assert.rejects(new Follower(store, new Rpc(node.url)).turn(), WrongChain); node.chain = 45262; await assert.rejects(new Follower(store, new Rpc(node.url), { chain: 45261 }).turn(), WrongChain); });
  test('a node that does not answer is only waited for', async () => { node.away = true; await assert.rejects(follower.turn(), (error: { later?: boolean }) => error.later === true); node.away = false; await reach(follower); });
});

describe('a cube gets its flower', () => {
  const node = new FakeNode(3); const store = new Store(':memory:'); const answers = new Answers(store, { supply: '100000000000000' }); let follower: Follower; const heard: Live[] = [];
  before(async () => { await node.open(); follower = new Follower(store, new Rpc(node.url)); follower.watch((live) => { heard.push(live); }); await reach(follower); node.make([{ from: ALIS, to: BORA }]); await reach(follower); heard.length = 0; }); after(() => node.close());
  const joins = (address: string) => node.validators.validators.push({ ...structuredClone(said.validators.validators[0]), address: `0x${address}` } as (typeof node.validators.validators)[number]);
  test('with the block in which it stakes', async () => { assert.equal(answers.find(ALIS)?.role, 'person'); joins(ALIS); node.make([{ from: ALIS, to: ALIS, type: 'Stake' }]); await reach(follower); assert.equal(heard.length, 1); assert.deepEqual(heard[0]?.turned, [ALIS]); assert.equal(answers.find(ALIS)?.role, 'validator'); });
  test('with the block in which it registers an application', async () => { heard.length = 0; node.apps.push({ id: 7, name: 'Garden', developer: `0x${ALIS}`, category: 'SocialFi', website_url: 'garden.budlum.com', developer_attested: true, verified: false }); node.make([{ from: ALIS, to: ALIS, type: 'BudlumxyzRegisterApp { name: "Garden" }' }]); await reach(follower); assert.deepEqual(heard[0]?.turned, [ALIS]); assert.equal(answers.find(ALIS)?.role, 'developer'); });
  test('or a little later, when no block says so; and nothing is said when nothing changed', async () => {
    heard.length = 0; joins(BORA); for (let i = 0; i < 20; i++) await follower.turn(); assert.equal(heard.length, 1); assert.deepEqual(heard[0]?.turned, [BORA]); assert.deepEqual(heard[0]?.transfers, []); assert.equal(heard[0]?.block, node.blocks.length - 1); assert.equal(answers.find(BORA)?.role, 'validator');
    heard.length = 0; for (let i = 0; i < 40; i++) await follower.turn(); assert.equal(heard.length, 0); node.make([{ from: ALIS, to: BORA }]); await reach(follower); assert.equal(heard[0]?.turned, undefined);
  });
});

test('the kinds of transactions', () => { for (const [type, kind] of [['Transfer', 'send'], ['Delegate { validator: 0x1 }', 'stake'], ['ClaimRewards { validator: 0x1 }', 'reward'], ['BnsSetPrimary', 'name'], ['NftBoost { nft_id: 1, amount: 2 }', 'nft'], ['Bridge(Lock(..))', 'bridge'], ['BridgeBurn(..)', 'bridge'], ['ContractCall', 'app'], ['BudlumxyzRegisterApp { name: "Transfer" }', 'app'], ['Vote', 'other'], ['', 'other']] as const) assert.equal(kindOf(type), kind, type); });
test('grades', () => { assert.equal(gradeOf(null), 'block'); assert.equal(gradeOf({ finality: 'in_block', grade: null }), 'block'); assert.equal(gradeOf({ finality: 'finalized', grade: null }), 'final'); assert.equal(gradeOf({ finality: 'final', grade: 'triple_family' }), 'triple'); });
test('only pages of the open web are linked to', () => { assert.equal(linkOf('garden.budlum.com'), 'https://garden.budlum.com/'); for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'http://example.org', 'https://user:pass@example.org', 'https://localhost', '', null, 7]) assert.equal(linkOf(bad), null, String(bad)); });
