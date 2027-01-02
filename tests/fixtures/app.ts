/**
 * A Garden app for the tests, as far as budlum.xyz may ask one: the testnet's
 * chain it carries, and who stands where by it. It answers in the words of
 * garden/ffi/src/out.rs of budlum.com; the browser tests of that repository ask
 * a real one. Everybody here is made up, and the month can go over.
 */
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { canTake, keyOf, placeFor } from '../../shared/land.ts';
import type { Claim, Place } from '../../shared/types.ts';

const sha = (text: string) => createHash('sha256').update(text).digest('hex'); const ZERO = '0'.repeat(64); /** 1 BUD. */ export const ONE = 1_000_000;
/** The address of somebody here. */ export const who = (name: string) => sha(`app ${name}`);
type Went = { type: string; from: string; to: string; amount: number; data?: unknown; /** An NFT that is made or sent, by its number. */ nft?: number };
type Made = { height: number; hash: string; parent: string; at: number; producer: string; went: (Went & { hash: string })[] };
type Lot = Place & { role: 'p' | 'v' | 'd'; called: string | null; own: boolean; said: boolean };
const hexed = (data: unknown) => (data === undefined ? null : `0x${Buffer.from(JSON.stringify(data)).toString('hex')}`);

export class FakeApp {
  month = '2027-01'; /** More than a number of this language holds. */ chain = '0x474107464533bb37'; readonly door = who('door'); blocks: Made[] = []; readonly lots = new Map<string, Lot>(); apps: { id: number; name: string; developer: string; category: string; website_url: string; developer_attested: boolean; verified: boolean }[] = []; nfts: { id: number; title: string; owner: string; author: string }[] = []; names = new Map<string, string>(); /** It carries no testnet. */ off = false; /** It is closed. */ away = false; asked: string[] = [];
  private server: Server | null = null; url = '';
  constructor() { this.begin(); }
  /** A month begins with nobody in it, but for whoever makes its blocks. */
  begin(): void { this.blocks = []; this.lots.clear(); this.apps = []; this.nfts = []; this.make([{ type: 'Transfer', from: ZERO, to: ZERO, amount: 0 }], 'ada'); }
  /** The month is over. */
  turns(): void { this.month = '2027-02'; this.chain = '0x5b13c0ffee5bb001'; this.begin(); }

  private meet(address: string): void { if (address === ZERO || address === this.door || this.lots.has(address)) return; const taken = new Set([...this.lots.values()].map(({ x, y }) => keyOf(x, y))); this.lots.set(address, { ...placeFor(address, (place) => !taken.has(keyOf(place.x, place.y))), role: 'p', called: null, own: false, said: false }); }
  /** One more block, with these in it, made by somebody. */
  make(went: Went[] = [], by = 'ada'): Made {
    const height = this.blocks.length; const producer = who(by); this.meet(producer); const lot = this.lots.get(producer); if (lot && lot.role === 'p') lot.role = 'v'; for (const { from, to } of went) { this.meet(from); this.meet(to); }
    const one: Made = { height, hash: sha(`${this.chain} ${height} ${JSON.stringify(went)}`), parent: this.blocks.at(-1)?.hash ?? ZERO, at: Date.UTC(2027, this.month === '2027-01' ? 0 : 1, 1) + height * 7000, producer, went: went.map((it, i) => ({ ...it, hash: sha(`${this.chain} ${height} ${i}`) })) }; this.blocks.push(one); return one;
  }
  /** Somebody comes: they have their first coins from the door. */
  join(name: string, much = 1000): void { this.make([{ type: 'Transfer', from: this.door, to: who(name), amount: much * ONE }]); }
  send(from: string, to: string, much: number): Made { return this.make([{ type: 'Transfer', from: who(from), to: who(to), amount: Math.round(much * ONE) }]); }
  /** Somebody says where they stand, and what they are called there. Whoever has said nothing gives way. */
  say(name: string, place: Place | null, called: string | null = null, by = who(name)): void {
    const from = who(name); this.make([{ type: 'Transfer', from: by, to: by, amount: 0, data: by === from ? { budlum: 1, ...(place ? { at: [place.x, place.y], own: true } : {}), ...(called ? { look: { v: 1, name: called } } : {}) } : { budlum: 1, places: [] } }]); this.stands(from, place, called);
  }
  private stands(from: string, place: Place | null, called: string | null): void { this.meet(from); const lot = this.lots.get(from); if (!lot) return; if (called) lot.called = called; if (!place || !canTake(place)) return; const there = [...this.lots].find(([, one]) => one.x === place.x && one.y === place.y); if (there && there[0] !== from) { if (there[1].said) return; this.lots.delete(there[0]); Object.assign(lot, place, { own: true, said: true }); const old = there[1]; this.meet(there[0]); Object.assign(this.lots.get(there[0]) ?? {}, { role: old.role, called: old.called }); } else Object.assign(lot, place, { own: true, said: true }); }
  /** What somebody took on the page comes to the chain in a transfer of this app's own. */
  brings({ address, x, y }: Claim): void { this.make([{ type: 'Transfer', from: who('ada'), to: who('ada'), amount: 0, data: { budlum: 1, places: [{ whose: address, at: [x, y] }] } }]); this.stands(address, { x, y }, null); }
  app(name: string, by: string): void { this.apps.push({ id: this.apps.length + 1, name, developer: `0x${who(by)}`, category: 'SocialFi', website_url: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.example.org`, developer_attested: true, verified: true }); this.make([{ type: 'BudlumxyzRegisterApp', from: who(by), to: ZERO, amount: 0 }]); const lot = this.lots.get(who(by)); if (lot) lot.role = 'd'; }
  nft(title: string, hands: readonly string[]): void { const id = this.nfts.length; const [author, ...rest] = hands.map(who); this.nfts.push({ id, title, author, owner: author }); this.make([{ type: 'NftMint', from: author, to: author, amount: 0, nft: id }]); let has = author; for (const next of rest) { this.make([{ type: 'NftTransfer', from: has, to: next, amount: 0, nft: id }]); has = next; } (this.nfts[id] ?? { owner: '' }).owner = has; }

  private has(address: string): number { let sum = 0; for (const { went } of this.blocks) for (const { type, from, to, amount } of went) if (type === 'Transfer') { if (to === address) sum += amount; if (from === address) sum -= amount; } return Math.max(0, sum); }
  private many(address: string): number { return this.blocks.reduce((all, { went }) => all + went.filter(({ from, to, amount }) => (from === address || to === address) && (amount > 0 || (from !== to && to !== ZERO))).length, 0); }
  private node(method: string, params: readonly unknown[]): unknown {
    const address = String(params[0] ?? '').replace(/^0x/, ''); const nft = ({ id, title, owner, author }: FakeApp['nfts'][number]) => ({ id, owner: `0x${owner}`, author: `0x${author}`, object: `0x${sha(title)}`, visibility: 'public', bud: { name: title, tags: [] } });
    switch (method) {
      case 'bud_getStatus': return { blockNumber: this.blocks.length - 1, chainId: Number(BigInt(this.chain)), finalizedHeight: 0 };
      case 'bud_getBlockByNumber': { const one = this.blocks[Number(params[0])]; return one ? { number: `0x${one.height.toString(16)}`, hash: `0x${one.hash}`, parentHash: `0x${one.parent}`, producer: `0x${one.producer}`, timestamp: `0x${one.at.toString(16)}`, transactions: one.went.map(({ hash, type, from, to, amount, data }) => ({ hash: `0x${hash}`, type, from: `0x${from}`, to: `0x${to}`, amount: `0x${amount.toString(16)}`, fee: '0x0', timestamp: `0x${one.at.toString(16)}`, data: hexed(data) })) } : null; }
      case 'bud_getTransactionReceipt': return null; case 'bud_getBalance': return `0x${this.has(address).toString(16)}`; case 'bud_validatorList': return { validators: [...this.lots].filter(([, { role }]) => role !== 'p').map(([one]) => ({ address: `0x${one}`, active: true, stake: 0, selfStake: 0 })) };
      case 'bud_hubGetApps': return this.apps.slice(Number(params[0]), Number(params[0]) + Number(params[1])); case 'bud_socialGetFeed': return this.nfts.map(nft).reverse(); case 'bud_socialGetPost': { const one = this.nfts[Number(params[0])]; return one ? nft(one) : null; }
      case 'bud_bnsReverseResolve': return this.names.get(address) ?? null; case 'bud_bnsListNamesByOwner': return this.names.has(address) ? [{ name: this.names.get(address), is_expired: false }] : []; case 'bud_bnsResolveFull': { const owner = [...this.names].find(([, name]) => name === params[0])?.[0]; return owner ? { name: params[0], owner: `0x${owner}`, address: `0x${owner}`, is_expired: false } : null; } default: return undefined;
    }
  }
  /** What the public door answers, or the code it refuses with. */
  answer(method: string, params: Record<string, unknown> = {}): unknown {
    this.asked.push(method); if (this.off) throw new Error('testnet_off'); const from = Number(params.from ?? 0);
    switch (method) {
      case 'net.status': { const last = this.blocks.at(-1); return { chain_id: this.chain, month: this.month, height: this.blocks.length - 1, final: 0, at: last?.at ?? null, state: 'open', members: this.lots.size, here: 1, read: this.blocks.length - 1, door: this.door }; }
      case 'net.blocks': return { blocks: this.blocks.slice(from, from + Math.min(256, Number(params.count ?? 0))).map(({ height, hash, at, producer, went }) => [height, hash, at, producer, went.map(({ hash: own, type, from: gives, to, amount, data }) => [own, data === undefined ? type : 'Place', gives, to, String(amount), '0', at])]) };
      case 'net.wallets': { const all = [...this.lots]; return { total: all.length, height: this.blocks.length - 1, wallets: all.slice(from, from + 4096).map(([address, { x, y, role, called, own }]) => [address, x, y, role, called, own ? 1 : 0, String(this.has(address)), this.many(address)]) }; }
      case 'net.balances': return { balances: Object.fromEntries((params.addresses as string[]).map((one) => [one, String(this.has(one))])) }; case 'net.looks': return { looks: {} };
      case 'net.ask': return { answers: (params.asks as [string, unknown[]?][]).map(([name, ask = []]) => { const said = this.node(name, ask); return said === undefined ? { error: 'not a question for here' } : { result: said }; }) }; default: throw new Error('unknown_method');
    }
  }
  /** The same over HTTP, for a server beside it. */
  async open(port = 0): Promise<this> {
    this.server = createServer((request, response) => { let text = ''; request.on('data', (part: Buffer) => { text += part.toString('utf8'); }); request.on('end', () => { if (this.away) { request.socket.destroy(); return; } if (request.headers.origin !== 'https://budlum.xyz') { response.writeHead(403).end(); return; } const { method, params } = JSON.parse(text) as { method: string; params?: Record<string, unknown> }; response.setHeader('content-type', 'application/json'); try { response.end(JSON.stringify({ result: this.answer(method, params) })); } catch (error) { response.writeHead(422).end(JSON.stringify({ error: { code: (error as Error).message } })); } }); });
    await new Promise<void>((go) => { this.server?.listen(port, '127.0.0.1', go); }); this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`; return this;
  }
  async close(): Promise<void> { this.server?.closeAllConnections(); await new Promise<void>((go) => { if (this.server) this.server.close(() => go()); else go(); }); }
}
/** A small town: Rosa and Milo are called so in the game, Ines has a name on the chain, Omar made an application, and a picture went through three hands. */
export function town(): FakeApp {
  const app = new FakeApp(); for (const name of ['rosa', 'milo', 'ines', 'omar', 'lena']) app.join(name); app.say('rosa', { x: 43, y: 19 }, 'Rosa'); app.say('milo', { x: 45, y: 19 }, 'Milo'); app.names.set(who('ines'), 'ines.bud');
  app.send('rosa', 'milo', 120); app.send('milo', 'rosa', 20.5); app.app('Kite', 'omar'); app.send('ines', 'omar', 3); app.nft('first light', ['rosa', 'milo', 'ines']); return app;
}
