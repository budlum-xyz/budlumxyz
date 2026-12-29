/**
 * Everything at once, and in no order: a node that does not answer, answers
 * rubbish or takes blocks back, and a server that ends in the middle of it.
 * Whatever happened, in the end what is kept is what the chain says.
 */
import assert from 'node:assert/strict';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import { Answers } from '../../server/src/answer.ts';
import { Follower } from '../../server/src/follow.ts';
import { serve } from '../../server/src/http.ts';
import { Places } from '../../server/src/places.ts';
import type { RawNft, RawTransaction } from '../../server/src/rpc.ts';
import { Rpc } from '../../server/src/rpc.ts';
import { Store } from '../../server/src/store.ts';
import { chance } from '../../shared/chance.ts';
import type { Live } from '../../shared/types.ts';
import { FakeNode, type Trouble, word } from './node.ts';

const [ALIS, BORA, CEM, DENIZ] = ['a1', 'b2', 'c3', 'd4'].map((one) => one.repeat(32)) as [string, string, string, string]; const PEOPLE = [ALIS, BORA, CEM, DENIZ, 'e5'.repeat(32), 'f6'.repeat(32), '17'.repeat(32), '28'.repeat(32)];
const SUPPLY = '100000000000000'; async function reach(follower: Follower): Promise<void> { for (let i = 0; i < 400; i++) if (!(await follower.turn())) return; throw new Error('it never caught up'); }
type Went = Partial<RawTransaction> & { from: string; to: string };

/** A chain that knows what is in every wallet after every block, so that it can go back to any of them. */
class Chain extends FakeNode {
  private next = 0; private number = 0; private readonly states: { balances: Record<string, string>; names: Record<string, string[]>; nfts: RawNft[]; next: number }[] = [];
  constructor() { super(3); this.balances = Object.fromEntries(PEOPLE.map((one) => [one, '0x3b9aca00'])); for (let i = 0; i < 3; i++) this.keep(); }
  private keep(): void { this.states[this.blocks.length > this.states.length ? this.states.length : this.blocks.length - 1] = structuredClone({ balances: this.balances, names: this.names, nfts: this.nfts, next: this.next }); }
  private hash(): string { this.number += 1; return `0x${word(0xabc000000 + this.number)}`; }
  /** What it does to everybody. Whatever cannot be done any more is left out. */
  private does(one: Went): boolean {
    const nft = this.nfts.find(({ id }) => id === Number(one.amount)); switch (one.type) {
      case 'NftMint': this.nfts.push({ id: this.next, owner: `0x${one.from}`, author: null, object: `0x${word(5000 + this.number)}`, visibility: 'public', bud: { name: `Resim ${this.next} ${this.number}`, tags: [] } }); this.next += 1; return true;
      case 'NftTransfer': if (nft?.owner !== `0x${one.from}`) return false; nft.owner = `0x${one.to}`; return true; case 'NftBurn': if (nft?.owner !== `0x${one.from}`) return false; this.nfts = this.nfts.filter((had) => had !== nft); return true;
      case 'BnsRegister': this.names[one.from] = [...(this.names[one.from] ?? []), String(one.amount)]; return true; default: { const much = BigInt(one.amount ?? 0); const has = BigInt(this.balances[one.from] ?? 0); if (has < much) return false; this.balances[one.from] = `0x${(has - much).toString(16)}`; this.balances[one.to] = `0x${(BigInt(this.balances[one.to] ?? 0) + much).toString(16)}`; return true; }
    }
  }
  /** A block with these in it: an NFT is named by its number and a name by itself, where the amount stands. No two blocks have the same hash. */
  goes(went: readonly Went[]): Went[] { const done = went.map((one) => ({ hash: this.hash(), type: 'Transfer', ...one })).filter((one) => this.does(one)); this.make(done.map((one) => ({ ...one, amount: one.type === 'Transfer' ? one.amount : '0x0' }))).hash = this.hash(); this.keep(); return done; }
  /** The last blocks never happened. */
  back(many: number): void { this.blocks.length -= many; this.states.length = this.blocks.length; const { balances, names, nfts, next } = structuredClone(this.states.at(-1)) ?? { balances: {}, names: {}, nfts: [], next: 0 }; this.balances = balances; this.names = names; this.nfts = nfts; this.next = next; }
}
/** What is kept says the same as the chain. */
function agrees(store: Store, node: Chain, note: string): void {
  const kept = store.all<{ height: number; hash: string }>('SELECT height, hash FROM blocks ORDER BY height').map(({ height, hash }) => `${height} ${hash}`); assert.deepEqual(kept, node.blocks.map((one, i) => `${i} ${one.hash.slice(2)}`), `${note}: the blocks`);
  const went = node.blocks.slice(3).flatMap((one) => one.transactions.map(({ hash }) => hash.slice(2))).sort(); assert.deepEqual(store.all<{ hash: string }>('SELECT hash FROM transfers WHERE block > 2 ORDER BY hash').map((one) => one.hash), went, `${note}: the transfers`);
  const seen = new Set(node.blocks.slice(3).flatMap((one) => one.transactions.flatMap(({ from, to }) => [from, to]))); for (const who of seen) {
    const wallet = store.one<{ balance: string; name: string | null }>('SELECT CAST(balance AS TEXT) AS balance, name FROM wallets WHERE address = ?', who); assert.equal(wallet?.balance, String(BigInt(node.balances[who] ?? 0)), `${note}: what is in ${who.slice(0, 4)}`); assert.equal(wallet.name, node.names[who]?.[0] ?? null, `${note}: the name of ${who.slice(0, 4)}`); assert.deepEqual(store.all<{ name: string }>('SELECT name FROM names WHERE address = ? ORDER BY name', who).map((one) => one.name), [...(node.names[who] ?? [])].sort(), `${note}: the names of ${who.slice(0, 4)}`);
  }
  const nfts = store.all<{ id: number; owner: string; title: string }>('SELECT id, owner, title FROM nfts WHERE gone = 0 ORDER BY id').map(({ id, owner, title }) => `${id} ${owner.slice(0, 4)} ${title}`); assert.deepEqual(nfts, node.nfts.map(({ id, owner, bud }) => `${id} ${owner.slice(2, 6)} ${String(bud?.name)}`), `${note}: the NFTs`);
  for (const { nft, place, hash } of store.all<{ nft: number; place: number; hash: string }>('SELECT nft, place, hash FROM steps WHERE place > 0')) assert.ok(went.includes(hash), `${note}: hand ${place} of NFT ${nft} never happened`);
}

describe('what one mishap does not do', () => {
  const node = new Chain(); let store: Store; let follower: Follower; const heard: Live[] = []; const begin = async () => { follower = new Follower(store, new Rpc(node.url)); follower.watch((live) => { heard.push(live); }); };
  before(async () => { await node.open(); store = new Store(':memory:'); await begin(); await reach(follower); }); after(async () => { await node.close(); store.close(); });
  const answers = () => new Answers(store, { supply: SUPPLY }); /** The node says no the next time it is asked this. */ const once = (method: string, what: Trouble = 'often') => { node.trouble = (asked) => { if (asked !== method) return null; node.trouble = null; return what; }; };

  test('a node that does not answer in the middle of a block: nobody in it is forgotten, and it is told once', async () => {
    for (const method of ['bud_getBalance', 'bud_bnsListNamesByOwner', 'bud_socialGetFeed']) for (const again of [false, true]) {
      heard.length = 0; node.goes([{ from: ALIS, to: BORA, amount: '0x5' }, { from: BORA, to: BORA, type: 'NftMint' }, { from: CEM, to: CEM, type: 'BnsRegister', amount: `cem${node.blocks.length}.bud` }]); once(method); await assert.rejects(follower.turn(), method); assert.equal(node.trouble, null, `${method} was asked`); if (again) await begin(); await reach(follower); agrees(store, node, `${method}${again ? ', and the server ended' : ''}`); if (!again) assert.deepEqual(heard.map((one) => one.block), [node.blocks.length - 1]);
    }
  });
  test('something the node will never answer does not keep the rest back', async () => { node.trouble = (method) => (method === 'bud_bnsListNamesByOwner' ? 'no' : null); node.goes([{ from: ALIS, to: CEM, amount: '0x7' }]); await reach(follower); node.trouble = null; assert.equal(answers().wallet(CEM)?.holdings[0]?.amount, String(BigInt(node.balances[CEM] ?? 0))); node.goes([{ from: CEM, to: ALIS, amount: '0x1' }, { from: ALIS, to: ALIS, type: 'BnsRegister', amount: 'alis.bud' }, { from: CEM, to: CEM, type: 'BnsRegister', amount: 'cemo.bud' }]); await reach(follower); agrees(store, node, 'afterwards'); });
  test('who is a validator and which applications there are stays known while the node says no to it', async () => {
    node.apps = [{ id: 4, name: 'Market', category: 'DeFi', developer: `0x${CEM}`, website_url: 'market.example', verified: true, developer_attested: true }]; for (let i = 0; i < 24; i++) await follower.turn(); const roles = () => store.all<{ address: string; role: string; stake: string }>(`SELECT address, role, CAST(stake AS TEXT) AS stake FROM wallets WHERE role <> 'person' ORDER BY address`); const [apps, had] = [answers().apps(), roles()]; assert.equal(apps[0]?.name, 'Market'); assert.ok(had.some((one) => one.role === 'validator') && had.some((one) => one.role === 'developer'));
    node.trouble = (method) => (method === 'bud_hubGetApps' || method === 'bud_validatorList' ? 'no' : null); for (let i = 0; i < 24; i++) await follower.turn(); node.trouble = null; assert.deepEqual(answers().apps(), apps); assert.deepEqual(roles(), had);
    // Said by the node itself it counts: the application is gone, and whoever made it is somebody like everybody else.
    node.apps = []; for (let i = 0; i < 24; i++) await follower.turn(); assert.deepEqual(answers().apps(), []); assert.ok(!roles().some((one) => one.role === 'developer'));
  });
  test('a burn, a sale and a mint that are taken back leave the NFT as it was, also when they happen once more', async () => {
    const id = (node.goes([{ from: ALIS, to: ALIS, type: 'NftMint' }]), node.nfts.at(-1)?.id ?? -1); await reach(follower); node.goes([{ from: ALIS, to: BORA, type: 'NftTransfer', amount: String(id) }]); await reach(follower); const hands = () => answers().way(String(id))?.steps.map((one) => one.to); assert.deepEqual(hands(), [ALIS, BORA]);
    const [burnt] = node.goes([{ from: BORA, to: BORA, type: 'NftBurn', amount: String(id) }]); assert.ok(burnt); await reach(follower); agrees(store, node, 'burnt'); node.back(1); node.goes([]); node.goes([]); await reach(follower); agrees(store, node, 'the burn never happened'); assert.deepEqual(hands(), [ALIS, BORA]);
    // The sale is taken back and is in the next block all the same.
    const [sold] = node.goes([{ from: BORA, to: DENIZ, type: 'NftTransfer', amount: String(id) }]); assert.ok(sold); await reach(follower); assert.deepEqual(hands(), [ALIS, BORA, DENIZ]); node.back(1); node.goes([]); node.goes([sold]); await reach(follower); agrees(store, node, 'sold once more'); assert.deepEqual(hands(), [ALIS, BORA, DENIZ]);
    // So is a mint, and what has its number afterwards is something else.
    const [made] = node.goes([{ from: CEM, to: CEM, type: 'NftMint' }]); assert.ok(made); await reach(follower); node.back(1); node.goes([]); node.goes([]); await reach(follower); agrees(store, node, 'never made'); node.goes([{ from: DENIZ, to: DENIZ, type: 'NftMint' }]); await reach(follower); agrees(store, node, 'made by somebody else');
  });
  test('a node that is only behind takes nothing back', async () => {
    node.goes([{ from: ALIS, to: BORA, amount: '0x9' }]); node.goes([{ from: BORA, to: CEM, amount: '0x9' }]); await reach(follower); heard.length = 0; const all = node.blocks; const before_ = answers().transfers({}).list.map((one) => one.hash); node.blocks = all.slice(0, -2); await reach(follower); assert.deepEqual(answers().transfers({}).list.map((one) => one.hash), before_); assert.equal(answers().status().block, all.length - 1); node.blocks = all; await reach(follower); assert.equal(heard.length, 0); node.goes([]); await reach(follower); assert.equal(heard.length, 1); agrees(store, node, 'it caught up');
  });
});

test('however many NFTs there are when the server begins, each of them is there, the first one too', async () => {
  const node = new Chain(); await node.open(); const store = new Store(':memory:'); try {
    for (let i = 0; i < 26; i++) node.goes(Array.from({ length: 100 }, () => ({ from: ALIS, to: ALIS, type: 'NftMint' }))); node.nfts.splice(150, 700); assert.equal(node.nfts[0]?.id, 0); const follower = new Follower(store, new Rpc(node.url)); await reach(follower); assert.equal(new Answers(store, { supply: SUPPLY }).nfts({}).total, 1900); agrees(store, node, 'all of them');
  } finally { await node.close(); store.close(); }
});

const TROUBLES: readonly Trouble[] = ['often', 'down', 'cut', 'rubbish', 'busy'];
/** The same seed is the same story: whoever sees one fail reads its number in the name of the test, and tells it again with CHAOS_SEED=… CHAOS_STORIES=1. */
const SEEDS = Array.from({ length: Number(process.env.CHAOS_STORIES ?? 6) }, (_, i) => Number(process.env.CHAOS_SEED ?? 1) + i);
for (const seed of SEEDS) test(`a chain in which everything goes wrong, story ${seed}`, async () => {
  const random = chance(seed * 7919); const any = (many: number) => Math.floor(random() * many); const one = <T>(all: readonly T[]) => all[any(all.length)] as T; const node = new Chain(); await node.open(); const store = new Store(':memory:'); let follower = new Follower(store, new Rpc(node.url)); let heard: number[] = []; const watch = () => { heard = []; follower.watch((live) => { heard.push(live.block); }); }; watch(); const story: string[] = [];
  const goes = (): Went => { const from = one(PEOPLE); const to = one(PEOPLE); const nft = node.nfts.length ? one(node.nfts) : null; const kind = random(); if (kind < 0.2) return { from, to: from, type: 'NftMint' }; if (nft && kind < 0.4) return { from: nft.owner.slice(2), to, type: 'NftTransfer', amount: String(nft.id) }; if (nft && kind < 0.47) return { from: nft.owner.slice(2), to: nft.owner.slice(2), type: 'NftBurn', amount: String(nft.id) }; if (kind < 0.54) return { from, to: from, type: 'BnsRegister', amount: `n${node.blocks.length}-${any(1e6)}.bud` }; return { from, to, amount: `0x${any(5000).toString(16)}` }; };
  /** Something happens on the chain, also while the server is in the middle of asking. */
  const moves = () => {
    const what = random(); if (what < 0.7 || node.blocks.length < 12) { const many = 1 + any(3); for (let i = 0; i < many; i++) node.goes(Array.from({ length: any(4) }, goes)); story.push(`${many} blocks`); return; }
    const many = 1 + any(5); const lost = node.blocks.slice(-many).flatMap((block) => block.transactions).filter(({ type }) => type === 'Transfer' && random() < 0.6); node.back(many); const next = many + any(3) - 1; for (let i = 0; i < next; i++) node.goes([...(i === 0 ? lost : []), goes()]); story.push(`${many} back, ${next} on`);
  };
  try {
    for (let round = 0; round < 60; round++) {
      if (random() < 0.8) moves(); const bad = random() < 0.6 ? random() * 0.35 : 0; const restless = random() < 0.3 ? 0.03 : 0;
      // The node has its day, good or bad, and the server follows as far as it comes.
      node.trouble = () => { if (random() < restless) moves(); return random() < bad ? one(TROUBLES) : null; }; for (let i = 0, turns = 1 + any(4); i < turns; i++) await follower.turn().catch((error: { later?: boolean }) => { assert.equal(error.later, true, String(error)); story.push('no answer'); });
      if (random() < 0.12) { follower.stop(); follower = new Follower(store, new Rpc(node.url)); watch(); story.push('it begins anew'); }
    }
    // Then it is quiet, and everybody comes round once more.
    node.trouble = null; do node.goes([]); while (node.blocks.length <= follower.height + 1); await reach(follower); assert.equal(heard.at(-1), node.blocks.length - 1); for (let i = 0; i < 400; i++) await follower.turn(); agrees(store, node, `story ${seed}`);
  } catch (error) { if (error instanceof Error) error.message += `\n${story.slice(-14).join(' → ')}`; throw error; } finally { node.trouble = null; await node.close(); store.close(); }
});

describe('whatever somebody asks', () => {
  const node = new Chain(); const store = new Store(':memory:'); const said: string[] = []; let port = 0; let close: () => Promise<void>; let turn = 0;
  before(async () => {
    await node.open(); node.goes([{ from: ALIS, to: BORA, amount: '0x5' }, { from: ALIS, to: ALIS, type: 'NftMint' }, { from: CEM, to: CEM, type: 'BnsRegister', amount: 'cem.bud' }]); const follower = new Follower(store, new Rpc(node.url)); await reach(follower); const http = serve({ answers: new Answers(store, { supply: SUPPLY }), places: new Places(store), watch: (tell) => follower.watch(tell), well: () => ({ ok: true, block: follower.height, heard: 0 }), proxies: 1, say: (text) => { said.push(text); } }); close = http.close;
    await new Promise<void>((go) => { http.server.listen(0, '127.0.0.1', go); }); port = (http.server.address() as AddressInfo).port;
  }); after(async () => { await close(); await node.close(); store.close(); });
  /** As it is written, for `fetch` would put it in order first; and each time from somebody else. */
  const ask = (path: string, { method = 'GET', body = '', who = `10.${(turn += 1) >> 16}.${(turn >> 8) & 255}.${turn & 255}` }: { method?: string; body?: string; who?: string } = {}) => new Promise<{ code: number; text: string }>((go, no) => { const one = request({ host: '127.0.0.1', port, path, method, headers: { 'x-forwarded-for': who, ...(body ? { 'content-type': 'application/json' } : {}) } }, (answer) => { let text = ''; answer.on('data', (part: Buffer) => { text += part.toString('utf8'); }); answer.on('end', () => { go({ code: answer.statusCode ?? 0, text }); }); }); one.setTimeout(4000, () => { one.destroy(new Error(`${method} ${path.slice(0, 80)} has no end`)); }); one.on('error', no); one.end(body); });

  test('no question breaks it, however it is written', async () => {
    const random = chance(77); const any = (many: number) => Math.floor(random() * many); const one = <T>(all: readonly T[]) => all[any(all.length)] as T; const ODD = ['', '..', '.', '%00', '%2F', '%F0%9F%8C%B8', '%E0%A4%A', '%', '-1', '0', '1', '1e9', '99999999999999999999', 'NaN', 'null', '__proto__', 'constructor', `0x${ALIS}`, ALIS, ALIS.toUpperCase(), 'cem.bud', 'CEM', 'BUD', '1,1', '0,0', '-32,18', '1000000,1000000', "'%20OR%201=1--", '%25', '_', '\\', 'x'.repeat(300), '[', '{}', '%C4%B0', '%F0%9D%94%B8'];
    const PATHS = ['status', 'tokens', 'apps', 'ways', 'land', 'cubes', 'transfers', 'nfts', 'search', 'wallets', 'blocks', 'places', 'health', 'v1', 'live2']; const NAMES = ['who', 'other', 'token', 'before', 'owner', 'words', 'left', 'right', 'low', 'high', 'constructor']; const answered = new Map<number, number>();
    const asks = Array.from({ length: 1500 }, () => { const path = `${one(['/v1/', '/v1/', '/v1/', '/', '//', '/v1//'])}${[one(PATHS), ...Array.from({ length: any(3) }, () => one([...ODD, 'ties', 'holders', 'way']))].join('/')}`; const more = Array.from({ length: any(5) }, () => `${one(NAMES)}=${one(ODD)}`).join('&'); return { path: `${path}${more ? `?${more}` : ''}`, method: random() < 0.85 ? 'GET' : one(['HEAD', 'OPTIONS', 'DELETE', 'PUT', 'POST']) }; }); for (const path of ['/', '//', '///', '/\\', '/?', '/v1', '/v1/', '*', 'http://somewhere/v1/status', '/%2e%2e/%2e%2e/etc/passwd', '/v1/live']) asks.push({ path, method: path === '/v1/live' ? 'HEAD' : 'GET' });
    for (let i = 0; i < asks.length; i += 50) await Promise.all(asks.slice(i, i + 50).map(async ({ path, method }) => { const { code, text } = await ask(path, { method }); answered.set(code, (answered.get(code) ?? 0) + 1); assert.ok([200, 204, 400, 404, 405, 414, 415].includes(code), `${method} ${path} → ${code}`); if (text) assert.doesNotThrow(() => { JSON.parse(text); }, `${method} ${path}`); })); assert.ok((answered.get(200) ?? 0) > 100 && (answered.get(400) ?? 0) > 20 && (answered.get(404) ?? 0) > 100, JSON.stringify([...answered])); assert.deepEqual(said, []);
  });
  test('whatever is sent as a claim takes nothing', async () => {
    const good = { address: ALIS, x: 90, y: -40, at: Date.now(), proof: 'A'.repeat(9840) }; const before_ = store.one('SELECT count(*) AS n FROM claims');
    for (const body of ['x', '[]', 'null', '1', '""', '{', '{"__proto__":{"address":"x"}}', ...[{ ...good, x: null }, { ...good, x: 1.5 }, { ...good, at: -1 }, { ...good, address: [ALIS] }, { ...good, proof: 7 }, { ...good, proof: `${'A'.repeat(9839)}!` }, { ...good, y: '−40' }].map((one) => JSON.stringify(one))]) assert.equal((await ask('/v1/places', { method: 'POST', body })).code, 400, body.slice(0, 60)); for (const [what, why] of [[good, 'proof'], [{ ...good, x: 1e300 }, 'land'], [{ ...good, x: 0 }, 'proof'], [{ ...good, x: 0, y: 0 }, 'land']] as const) { const { code, text } = await ask('/v1/places', { method: 'POST', body: JSON.stringify(what) }); assert.equal(code, 409); assert.deepEqual(JSON.parse(text), { ok: false, why }); } assert.deepEqual(store.one('SELECT count(*) AS n FROM claims'), before_);
    // Whoever sends far too much is told so and not only cut off.
    for (const long of [17_000, 40_000, 600_000]) assert.equal((await ask('/v1/places', { method: 'POST', body: JSON.stringify({ proof: 'x'.repeat(long) }) })).code, 413); assert.deepEqual(said, []);
  });
  test('whoever listens, goes and comes back is let in each time', async () => {
    const who = '203.0.113.77'; const listen = () => new Promise<{ code: number; end: () => void }>((go, no) => { const one = request({ host: '127.0.0.1', port, path: '/v1/live', headers: { 'x-forwarded-for': who } }, (answer) => { answer.on('error', () => undefined); answer.resume(); go({ code: answer.statusCode ?? 0, end: () => one.destroy() }); }); one.on('error', no); one.end(); });
    for (let round = 0; round < 4; round++) { const all = await Promise.all(Array.from({ length: 12 }, listen)); assert.deepEqual(new Set(all.map((one) => one.code)), new Set([200])); const more = await listen(); assert.equal(more.code, 503); for (const one of [...all, more]) one.end(); await new Promise((later) => { setTimeout(later, 60); }); }
  });
});
