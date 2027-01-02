/** The server beside a Garden app: everybody stands where the chain has them, what is taken on the page goes to the chain, and each new month it goes over by itself. */
import assert from 'node:assert/strict';
import { type ChildProcess, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { Answers } from '../../server/src/answer.ts';
import { configOf } from '../../server/src/config.ts';
import { Door } from '../../server/src/door.ts';
import { Follower } from '../../server/src/follow.ts';
import { Store } from '../../server/src/store.ts';
import { LAND } from '../../shared/land.ts';
import type { Live, Status, Taken, Token, Wallet } from '../../shared/types.ts';
import { initSync, Opened } from '../../site/src/wallet/pkg/wallet.js';
import { type FakeApp, ONE, town, who } from '../fixtures/app.ts';

initSync({ module: readFileSync(new URL('../../site/src/wallet/pkg/wallet.wasm', import.meta.url)) }); const rests = (long: number) => new Promise((later) => { setTimeout(later, long); });
const signed = (opened: Opened, x: number, y: number, at = Date.now()) => ({ address: opened.address(), x, y, at, proof: Buffer.from(opened.place(LAND, x, y, at, randomBytes(32))).toString('base64') });

describe('what the app says', () => {
  let app: FakeApp; const store = new Store(':memory:', true); let follower: Follower; let door: Door; const answers = new Answers(store, {}); const turns = async () => { while (await follower.turn()); };
  before(async () => { app = await town().open(); door = new Door(app.url); const { door: key } = await door.month(); follower = new Follower(store, door, { stands: () => door.stands(), nobody: key ? [key] : [] }); await turns(); }); after(async () => { await app.close(); store.close(); });
  const same = () => { for (const [address, { x, y, role, called, own }] of app.lots) { const cube = answers.find(address); assert.deepEqual([cube?.x, cube?.y, cube?.role.charAt(0), cube?.called ?? null, cube?.claimed], [x, y, role, called, own], address); } const { n } = store.one<{ n: number }>('SELECT count(*) AS n FROM wallets') ?? { n: 0 }; assert.equal(n, app.lots.size); };
  test('everybody stands where every phone has them, with their sign and their name', () => { same(); assert.equal(answers.find(app.door), null, 'the door is nobody'); });
  test('whoever moves, and whoever has to give way, stands somewhere else with the next block', async () => { const lives: Live[] = []; follower.watch((live) => lives.push(live)); const milo = app.lots.get(who('lena')); assert.ok(milo); const place = { x: milo.x, y: milo.y }; app.say('rosa', place); await turns(); same(); assert.equal(answers.find(`${place.x < 0 ? place.x : place.x + 1},${place.y < 0 ? place.y : place.y + 1}`)?.address, who('rosa')); assert.deepEqual(new Set(lives.at(-1)?.turned), new Set([who('rosa'), who('lena')])); assert.deepEqual(lives.at(-1)?.transfers, [], 'and nothing went anywhere'); });
  test('a word about the land is no transfer, and what comes of it is not counted', () => { assert.ok(answers.transfers({ who: who('rosa') }).list.every(({ kind }) => kind !== 'place')); const [bud] = answers.tokens() as [Token]; assert.equal(bud.price, null); assert.equal(Number(bud.supply) / ONE, 5000, 'all there is is what everybody has'); });
  test('somebody is found by what they are called in the game, behind whoever has a name on the chain', async () => { app.names.set(who('lena'), 'milo.bud'); app.make([{ type: 'BnsSetPrimary', from: who('lena'), to: who('lena'), amount: 0 }]); await turns(); const found = answers.search('milo').flatMap((one) => (one.kind === 'wallet' ? [one.who.address] : [])); assert.deepEqual(found, [who('lena'), who('milo')]); });
  test('questions of one moment go to the app together', async () => { app.asked = []; const all = await Promise.all([...app.lots.keys()].map((address) => door.ask<string>('bud_getBalance', address))); assert.equal(all.length, app.lots.size); assert.deepEqual(app.asked, ['net.ask']); await assert.rejects(door.ask('bud_nothing' as 'bud_getBalance', 1), { later: false }); });
  test('an application makes room for whoever takes its ground', async () => { const tile = answers.land({ left: -200, right: 200, low: -200, high: 200 }).tiles[0]; assert.ok(tile); app.say('ines', { x: tile.x, y: tile.y }); await turns(); for (let i = 0; i < 21; i++) await follower.turn(); const now = answers.land({ left: -200, right: 200, low: -200, high: 200 }).tiles[0]; assert.ok(now && (now.x !== tile.x || now.y !== tile.y)); });
});

describe('from month to month', () => {
  let app: FakeApp; let server: ChildProcess; const dir = mkdtempSync(join(tmpdir(), 'land-')); const places = join(dir, 'places'); let base = ''; let says = '';
  /** What `garden-node` does: whatever lies there goes to the chain, and the file goes. */ let brings: NodeJS.Timeout; let hands = true;
  const look = () => { if (!hands) return; for (const name of readdirSync(places).filter((one) => one.endsWith('.json'))) { const file = join(places, name); const { whose, at: [x, y], when, proof } = JSON.parse(readFileSync(file, 'utf8')) as { whose: string; at: [number, number]; when: number; proof: string }; rmSync(file); app.brings({ address: whose, x, y, at: when, proof }); } };
  const get = async <T>(path: string): Promise<T> => { const answer = await fetch(`${base}/v1/${path}`); if (!answer.ok) throw new Error(`${path} ${answer.status}`); return answer.json() as Promise<T>; }; const until = async <T>(ask: () => Promise<T>, is: (one: T) => boolean): Promise<T> => { for (let i = 0; i < 200; i++) { const one = await ask().catch(() => null); if (one !== null && is(one)) return one; await rests(100); } throw new Error(`it never came\n${says}`); };
  const post = async (claim: unknown) => (await (await fetch(`${base}/v1/places`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(claim) })).json()) as Taken;
  before(async () => {
    app = await town().open(); const free = createServer(); await new Promise<void>((go) => { free.listen(0, '127.0.0.1', go); }); const { port } = free.address() as AddressInfo; await new Promise((go) => { free.close(go); }); base = `http://127.0.0.1:${port}`; app.away = true;
    server = spawn(process.execPath, ['--no-warnings', 'server/src/main.ts'], { env: { ...process.env, GARDEN: app.url, PLACES: places, DATA: join(dir, 'land.sqlite'), PORT: String(port) } }); server.stdout?.on('data', (part: Buffer) => { says += part.toString('utf8'); }); server.stderr?.on('data', (part: Buffer) => { says += part.toString('utf8'); });
  });
  after(async () => { clearInterval(brings); server.kill('SIGTERM'); await new Promise((go) => { server.once('exit', go); }); await app.close(); rmSync(dir, { recursive: true, force: true }); });

  test('as long as the app has no chain yet it says so, and answers as soon as there is one', async () => { await until(async () => (await fetch(`${base}/v1/status`)).status, (code) => code === 503); app.away = false; const status = await until(() => get<Status>('status'), ({ block }) => block === app.blocks.length - 1); assert.deepEqual([status.network, status.chain, status.month], ['testnet', app.chain, '2027-01']); brings = setInterval(look, 50); });
  test('whoever takes a cube on the page has it on the chain before they are told', async () => {
    const opened = Opened.fresh(randomBytes(32)); const claim = signed(opened, 61, 44); const taken = await post(claim); assert.ok(taken.ok && taken.cube.claimed && taken.cube.x === 61); assert.deepEqual([app.lots.get(opened.address())?.x, app.lots.get(opened.address())?.y], [61, 44]); assert.deepEqual(readdirSync(places), []);
    const other = Opened.fresh(randomBytes(32)); assert.deepEqual(await post(signed(other, 61, 44)), { ok: false, why: 'taken' }); assert.deepEqual(await post({ ...signed(other, 62, 44), x: 63 }), { ok: false, why: 'proof' }); assert.deepEqual(await post(signed(opened, 62, 44)), { ok: false, why: 'often' }); assert.deepEqual(await post(signed(other, 0, 0)), { ok: false, why: 'land' });
    /** What waited on the page for a while is as good as on the first day. */ const old = signed(other, 64, 44, Date.now() - 9 * 86_400_000); assert.ok((await post(old)).ok);
  });
  test('the month is over: the next chain is followed from its beginning, and the last one goes', async () => {
    const files = () => readdirSync(dir).filter((one) => one.endsWith('.sqlite')); const [first] = files(); app.turns(); app.join('rosa', 7); const status = await until(() => get<Status>('status'), ({ month, block }) => month === '2027-02' && block === app.blocks.length - 1); assert.equal(status.chain, app.chain); const rosa = await get<Wallet>(`wallets/${who('rosa')}`); assert.deepEqual(rosa.holdings, [{ token: 'BUD', amount: String(7 * ONE) }]); assert.equal((await fetch(`${base}/v1/wallets/${who('milo')}`)).status, 404); assert.ok(files().length === 1 && files()[0] !== first, files().join()); assert.match(says, /the month is over/);
    const answer = await fetch(`${base}/health`); assert.equal(answer.status, 200);
  });
});
test('the app has to be on the same machine', () => { assert.equal(configOf({ GARDEN: 'http://127.0.0.1:47613' }).supply, null); for (const GARDEN of ['https://x.example.org', 'http://10.0.0.1:47613', 'http://127.0.0.1.example.org']) assert.throws(() => configOf({ GARDEN })); });
