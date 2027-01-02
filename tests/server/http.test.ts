import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import { Answers } from '../../server/src/answer.ts';
import { configOf } from '../../server/src/config.ts';
import { Follower } from '../../server/src/follow.ts';
import { serve } from '../../server/src/http.ts';
import { Places } from '../../server/src/places.ts';
import { Rpc } from '../../server/src/rpc.ts';
import { Store } from '../../server/src/store.ts';
import { LAND } from '../../shared/land.ts';
import type { Live, Taken } from '../../shared/types.ts';
import { initSync, Opened } from '../../site/src/wallet/pkg/wallet.js';
import { FakeNode } from './node.ts';

initSync({ module: readFileSync(new URL('../../site/src/wallet/pkg/wallet.wasm', import.meta.url)) }); const MAKER = '6b0dced00658269b5da7da2630f3d3b4cb71946cdd0a0b493b150514db812319';
describe('the answers over HTTP', () => {
  const node = new FakeNode(); const store = new Store(':memory:'); let follower: Follower; let base = ''; let close: () => Promise<void>; let clock = Date.now();
  before(async () => {
    await node.open(); follower = new Follower(store, new Rpc(node.url)); while (await follower.turn()); const http = serve({ answers: new Answers(store, { supply: '100000000000000' }), places: new Places(store, () => clock), watch: (tell) => follower.watch(tell), well: () => ({ ok: true, block: follower.height, heard: follower.heard }), proxies: 1 }); close = http.close;
    await new Promise<void>((go) => { http.server.listen(0, '127.0.0.1', go); }); base = `http://127.0.0.1:${(http.server.address() as AddressInfo).port}`;
  }); after(async () => { await close(); await node.close(); store.close(); });
  let turn = 0; /** Each question from somebody else, but where it matters. */ const get = (path: string, who = `10.0.${Math.floor((turn += 1) / 250)}.${turn % 250}`) => fetch(`${base}${path}`, { headers: { 'x-forwarded-for': who } }); const json = async <T>(path: string) => await (await get(path)).json() as T;
  /** A place is signed for the land, whichever chain it is on. */ const claim = (opened: Opened, x: number, y: number, at = clock, chain = LAND) => ({ address: opened.address(), x, y, at, proof: Buffer.from(opened.place(chain, x, y, at, randomBytes(32))).toString('base64') });
  const post = async (what: unknown, who = `10.9.${Math.floor((turn += 1) / 250)}.${turn % 250}`) => { const answer = await fetch(`${base}/v1/places`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': who }, body: JSON.stringify(what) }); return { code: answer.status, said: await answer.json() as Taken }; };

  test('every path the page asks for answers, and may be read from any page', async () => {
    for (const path of ['status', 'tokens', 'apps', 'ways', 'land?left=-60&right=60&low=-40&high=40', `cubes?who=${MAKER}`, `wallets/${MAKER}`, `wallets/${MAKER}/ties`, `transfers?who=${MAKER}`, 'transfers', 'tokens/BUD/holders', 'nfts', 'search?words=bud', 'blocks/59']) { const answer = await get(`/v1/${path}`); assert.equal(answer.status, 200, path); assert.equal(answer.headers.get('access-control-allow-origin'), '*'); assert.equal(answer.headers.get('x-content-type-options'), 'nosniff'); assert.ok(await answer.json()); }
  });
  test('what is not there is 404, and what makes no sense is 400', async () => {
    for (const path of ['wallets/nobody.bud', 'tokens/DOGE/holders', 'transfers/abc', 'blocks/99999', 'blocks/x', 'nfts/1/way', 'nothing', 'wallets/a/b/c', '']) assert.equal((await get(`/v1/${path}`)).status, 404, path);
    for (const path of ['land', 'land?left=0&right=9999&low=0&high=1', 'land?left=5&right=1&low=0&high=1', 'land?left=a&right=1&low=0&high=1', `search?words=${'x'.repeat(200)}`, 'wallets/%E0%A4%A']) assert.equal((await get(`/v1/${path}`)).status, 400, path); assert.equal((await fetch(`${base}/v1/status`, { method: 'DELETE', headers: { 'x-forwarded-for': '10.8.0.1' } })).status, 405);
  });
  test('words of others are only words', async () => { for (const words of [`' OR 1=1 --`, `%' UNION SELECT * FROM claims --`, '<script>', '\u0000', '日本']) assert.deepEqual(await json(`/v1/search?words=${encodeURIComponent(words)}`), [], words); });
  test('somebody takes a cube with a proof, and it holds', async () => {
    const opened = Opened.fresh(randomBytes(32)); const { code, said } = await post(claim(opened, 47, 12)); assert.equal(code, 200); assert.ok(said.ok); assert.equal(said.cube.claimed, true); assert.equal(said.cube.empty, true);
    const { cubes } = await json<{ cubes: { address: string }[] }>('/v1/land?left=47&right=47&low=12&high=12'); assert.equal(cubes[0]?.address, opened.address()); assert.equal((await get(`/v1/wallets/${opened.address()}`)).status, 200);
    const other = Opened.fresh(randomBytes(32)); assert.deepEqual((await post(claim(other, 47, 12))).said, { ok: false, why: 'taken' });
    // The same owner again: at once it is too soon, after a while it moves, and an old proof does not bring it back.
    const old = claim(opened, 47, 12); assert.equal((await post(claim(opened, 47, 12))).code, 200); clock += 1000; assert.deepEqual((await post(claim(opened, 48, 12))).said, { ok: false, why: 'often' }); clock += 61 * 60_000; assert.ok((await post(claim(opened, 48, 13))).said.ok); assert.deepEqual((await post(old)).said, { ok: false, why: 'late' }); assert.equal((await post(claim(other, 47, 12))).code, 200);
  });
  test('a proof that does not hold takes nothing', async () => {
    const [mine, theirs] = [Opened.fresh(randomBytes(32)), Opened.fresh(randomBytes(32))]; const right = claim(mine, 90, -40); const why = async (what: unknown) => (await post(what)).said; const cut = Buffer.from(right.proof, 'base64'); cut[7000] = (cut[7000] ?? 0) ^ 1;
    assert.deepEqual(await why({ ...right, x: 91 }), { ok: false, why: 'proof' }); assert.deepEqual(await why({ ...right, address: theirs.address() }), { ok: false, why: 'proof' }); assert.deepEqual(await why({ ...right, proof: cut.toString('base64') }), { ok: false, why: 'proof' }); assert.deepEqual(await why({ ...right, at: right.at + 1 }), { ok: false, why: 'proof' }); assert.deepEqual(await why(claim(mine, 90, -40, clock, 45261)), { ok: false, why: 'proof' });
    assert.deepEqual(await why(claim(mine, 0, 0)), { ok: false, why: 'land' }); assert.deepEqual(await why(claim(mine, 90, -40, clock + 20 * 60_000)), { ok: false, why: 'late' }, 'signed for a time that has not come');
    for (const bad of [null, [], {}, { ...right, proof: 'x' }, { ...right, x: 1.5 }, { ...right, address: 'A'.repeat(64) }, { ...right, at: '5' }]) assert.equal((await post(bad)).code, 400); assert.equal((await fetch(`${base}/v1/places`, { method: 'POST', headers: { 'content-type': 'text/plain', 'x-forwarded-for': '10.8.0.2' }, body: '{}' })).status, 415);
    const huge = await fetch(`${base}/v1/places`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.8.0.3' }, body: JSON.stringify({ proof: 'x'.repeat(40_000) }) }).then((one) => one.status, () => 413); assert.equal(huge, 413); assert.ok((await post(right)).said.ok);
  });
  test('whoever asks too often waits, and nobody else does', async () => {
    /** The clock stands still: on a busy machine the last answer comes so late that one more question is free again. */ const real = Date.now; const now = real(); Date.now = () => now; try {
      const all = await Promise.all(Array.from({ length: 220 }, () => get('/v1/tokens', '203.0.113.9').then((one) => one.status))); assert.ok(all.includes(200)); assert.ok(all.includes(429)); assert.equal((await get('/v1/tokens', '203.0.113.10')).status, 200); assert.equal((await get('/v1/tokens', '6.6.6.6, 203.0.113.9')).status, 429, 'a name written in front changes nothing');
      Date.now = () => now + 1000; assert.equal((await get('/v1/tokens', '203.0.113.9')).status, 200, 'after a second one may ask again');
    } finally { Date.now = real; }
  });
  test('a new block is heard as it happens', async () => {
    const stop = new AbortController(); const answer = await fetch(`${base}/v1/live`, { signal: stop.signal, headers: { 'x-forwarded-for': '10.8.1.1' } }); assert.match(answer.headers.get('content-type') ?? '', /event-stream/); const reader = answer.body?.getReader(); assert.ok(reader); node.make([{ from: MAKER, to: 'd'.repeat(64) }]); await follower.turn(); let text = ''; while (!text.includes('data:') || !text.endsWith('\n\n')) { const { value, done } = await reader.read(); if (done) break; text += new TextDecoder().decode(value); }
    const live = JSON.parse(/^data: (.*)$/m.exec(text)?.[1] ?? '{}') as Live; assert.equal(live.block, node.blocks.length - 1); assert.equal(live.transfers[0]?.to, 'd'.repeat(64)); stop.abort();
  });
  test('it says whether it is well', async () => { const answer = await get('/health'); assert.equal(answer.status, 200); assert.equal((await answer.json() as { ok: boolean }).ok, true); });
});
test('the settings are read with care', () => {
  assert.equal(configOf({}).port, 8790); assert.deepEqual(configOf({ TEAM: `0x${'A'.repeat(64)}, ${'b'.repeat(64)}` }).team, ['a'.repeat(64), 'b'.repeat(64)]); for (const bad of [{ PORT: 'x' }, { PORT: '99999' }, { BUDLUM_RPC: 'ftp://x' }, { GATEWAY: 'https://x' }, { SUPPLY: '-1' }]) assert.throws(() => configOf(bad));
});
