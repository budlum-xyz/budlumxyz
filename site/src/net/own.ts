/**
 * The network as the visitor's own Garden tells it. It is asked for the chain
 * and not for answers: who stands where comes from it ready, for every phone
 * comes to the same (garden/ffi/src/land.rs there), and everything else is
 * reckoned here out of the blocks, the newest first. So nothing of it lies on a
 * server, and whoever has Garden needs none.
 */
import { Books, type Person } from '../../../shared/books.ts';
import { BUD, BUD_DECIMALS } from '../../../shared/amounts.ts';
import { plainOf } from '../../../shared/asked.ts';
import { appOf, bare, kindOf, NOBODY, thingOf, type RawApp, type RawNft } from '../../../shared/chain.ts';
import { inside, keyOf, stallFor } from '../../../shared/land.ts';
import type { Address, App, Block, Box, Claim, Cube, Grade, Land, Live, Nft, Role, Status, Step, Taken, Tile, Token, Transfer, Wallet } from '../../../shared/types.ts';
import { askGarden, askNode } from './garden.ts';

/** How the app says it: see `wallets` and `blocks` in garden/ffi/src/land.rs. */
type Said = { chain_id: string; month: string; height: number | null; final: number | null; at: number | null; state: string };
type Lot = [address: Address, x: number, y: number, role: 'p' | 'v' | 'd', called: string | null, own: 0 | 1, sum: string, /** In how many transactions it stood that moved something. */ many: number];
type Row = [hash: string, type: string, from: Address | null, to: Address | null, amount: string, fee: string, at: number];
type Told = [height: number, hash: string, at: number | null, producer: Address | null, went: Row[]];
const ROLES: Readonly<Record<Lot[3], Role>> = { p: 'person', v: 'validator', d: 'developer' };
/** So many blocks, and so many wallets, come at once. */
const BLOCKS = 256; const LOTS = 4096;
/** How often one looks for a new block, while the page is seen and while it is not. */
const LOOKS = 3000; const SLEEPS = 20_000;
/** What changes without a block saying so is asked for again after so long: who stands where, and what the chain says of them. */
const AGAIN = 60_000; const SELDOM = 300_000;
/** A page does not read for ever: what lies so many transfers back is left to whoever keeps a server. */
const DEEP = 60_000;
/** So many are asked for their names at a time: what answers is somebody's phone. Where there are more they come round one after the other, and whoever is opened is asked for at once. */
const NAMES = 2048;

/** The month is over, and the app is on another chain. */
export class Another extends Error { constructor() { super('another chain'); this.name = 'Another'; } }

export class Own extends Books {
  readonly chain: string; private readonly month: string; private height: number; private final: number; private at: number; private tip = '';
  private readonly heads = new Map<number, { hash: string; at: number; producer: Address | null; went: Transfer[] }>(); private low: number; private readonly tellers = new Set<(live: Live) => void>(); private timer = 0;
  private readonly developers = new Map<Address, string>(); private known: Omit<App, 'uses' | 'people' | 'sign'>[] = []; private tiles: Tile[] = []; /** NFTs that were made and sent, in the order the chain has them. */ private hands: { made: boolean; from: Address; to: Address; at: number; block: number; hash: string }[] = [];
  private settled = 0; private told = 0; private asked = 0; private ended = false; /** The chain this is of is no more, or is another than was read: whoever shows it begins anew. */ private gone = false; /** In how many transactions somebody stood, so that nobody waits for more than there is. */ private readonly many = new Map<Address, number>(); /** All blocks are read. */ private past: Promise<void> = Promise.resolve(); private rest: Promise<void> = Promise.resolve(); private readonly pass: (claim: Claim) => Promise<Taken>;

  /** What this device knows, or `null` where it carries no testnet. Throws where no Garden answers. */
  static async open(pass: (claim: Claim) => Promise<Taken>, long = 12_000): Promise<Own | null> { const said = await askGarden<Said>('net.status', {}, long); if (said.height === null) return null; const own = new Own(said, pass); await own.settle(); own.past = own.back().catch(() => { own.gone = true; }); own.rest = own.past.then(() => own.things_()).catch(() => undefined); return own; }
  private constructor({ chain_id, month, height, final, at }: Said, pass: (claim: Claim) => Promise<Taken>) {
    super(); this.chain = chain_id; this.month = month; this.height = height ?? 0; this.final = final ?? 0; this.at = at ?? Date.now(); this.low = this.height + 1; this.pass = pass;
  }
  protected gradeOf(block: number): Grade { return block <= this.final ? 'final' : 'block'; }

  // Who is there.
  /** Everybody, and where they stand now. Who is new, moved or became something else. */
  private async settle(): Promise<Address[]> {
    const all: Lot[] = []; for (let from = 0; ; from += LOTS) { const { wallets, total } = await askGarden<{ wallets: Lot[]; total: number }>('net.wallets', { from }); all.push(...wallets); if (!wallets.length || all.length >= total) break; }
    const turned: Address[] = []; this.byPlace.clear();
    for (const [address, x, y, role, called, own, sum, many] of all) {
      this.many.set(address, many);
      const cube: Cube = { address, x, y, role: ROLES[role] ?? 'person', name: null, called, empty: BigInt(sum) <= 0n, claimed: own === 1 }; let one = this.byAddress.get(address);
      if (!one) { one = this.stands(cube); turned.push(address); } else { const had = one.cube; if (had.x !== x || had.y !== y || had.role !== cube.role || had.called !== called) turned.push(address); one.cube = { ...cube, name: had.name, empty: cube.empty && one.stake <= 0n }; this.byPlace.set(keyOf(x, y), one); } one.purse.set(BUD, BigInt(sum));
    }
    this.settled = Date.now(); this.lay(); return turned;
  }
  /** What the chain does not say with a block: names, what validators have put up, and applications. */
  private async seldom(who: readonly Person[] = this.people): Promise<void> {
    if (who === this.people) this.told = Date.now(); const some = who.length > NAMES ? Array.from({ length: NAMES }, (_, i) => who[(this.turn + i) % who.length] as Person) : who; if (some !== who) this.turn = (this.turn + NAMES) % who.length;
    const apps: RawApp[] = []; for (let from = 0; from < 1000; from += 100) { const [page] = await askNode([['bud_hubGetApps', [from, 100]]]); if (!Array.isArray(page)) break; apps.push(...page as RawApp[]); if (page.length < 100) break; }
    const [said, ...names] = await askNode([['bud_validatorList', []], ...some.map(({ cube }) => ['bud_bnsReverseResolve', [cube.address]] as const)]);
    for (const one of (said as { validators?: { address: string; stake?: number; selfStake?: number }[] } | null)?.validators ?? []) { const had = this.byAddress.get(bare(one.address) ?? ''); if (had) { had.stake = BigInt(Math.trunc(Number(one.selfStake ?? one.stake ?? 0)) || 0); if (had.stake > 0n && had.cube.empty) had.cube = { ...had.cube, empty: false }; } }
    some.forEach((one, i) => this.named(one, names[i]));
    this.known = apps.flatMap((one) => appOf(one) ?? []); this.developers.clear(); for (const { id, developer } of this.known) if (developer && !this.developers.has(developer)) this.developers.set(developer, id); await this.stall();
  }
  /** From whom names are asked for next. */ private turn = 0;
  private named(one: Person, said: unknown): void { const name = typeof said === 'string' ? plainOf(said) : null; if (name !== one.cube.name) this.call(one, name); }
  private call(one: Person, name: string | null): void { if (one.cube.name) this.byName.delete(one.cube.name); one.cube = { ...one.cube, name }; if (name) { this.byName.set(name, one); if (!one.names.includes(name)) one.names.unshift(name); } }
  /** Each application has ground of its own: its number says where, and whoever stands there already stays. */
  private async stall(): Promise<void> { this.grounds = await Promise.all(this.known.map(async ({ id }) => ({ app: id, word: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`app ${id}`))), (one) => one.toString(16).padStart(2, '0')).join('') }))); this.lay(); } private grounds: { app: string; word: string }[] = [];
  private lay(): void { const taken = new Set<number>(); this.tiles = this.grounds.map(({ app, word }) => { const { x, y } = stallFor(word, (at) => !this.byPlace.has(keyOf(at.x, at.y)) && !taken.has(keyOf(at.x, at.y))); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) taken.add(keyOf(x + dx, y + dy)); return { app, x, y }; }); }

  // What happened.
  /** One block. `last` where nothing came after it. What went in it. */
  private write([height, hash, at, producer, went]: Told, last: boolean): Transfer[] {
    const when = at ?? this.at; const all = went.flatMap(([own, type, from, to, amount, fee]): Transfer[] => {
      const kind = kindOf(type); if (!from || kind === 'place' || (from === NOBODY && (to === null || to === NOBODY))) return []; const goes = to === null || to === NOBODY ? from : to; const app = kind === 'send' || kind === 'app' ? this.developers.get(goes) ?? null : null;
      if (/^Nft(Mint|Transfer)$/.test(type)) { const hand = { made: type === 'NftMint', from, to: goes, at: when, block: height, hash: own }; if (last) this.hands.push(hand); else this.hands.unshift(hand); }
      /** Somebody became a validator, or made something: nothing went anywhere. */ if (goes === from && amount === '0') return [];
      return [{ hash: own, block: height, at: when, kind: app ? 'app' : kind, from, to: goes, token: BUD, amount, fee, app, nft: null, grade: 'block' }];
    });
    this.heads.set(height, { hash, at: when, producer, went: all }); for (const one of last ? all : [...all].reverse()) this.note(one, last); return all;
  }
  /** All that came before this page was opened, the newest first. */
  private async back(): Promise<void> {
    await this.seldom().catch(() => undefined);
    while (this.low > 0 && this.all.length < DEEP) { const from = Math.max(0, this.low - BLOCKS); const count = this.low - from; const { blocks } = await this.patiently(() => askGarden<{ blocks: Told[] }>('net.blocks', { from, count })); if (blocks.length < count) break; for (const one of [...blocks].reverse()) this.write(one, false); if (this.low > this.height) this.tip = blocks.at(-1)?.[1] ?? ''; this.low = from; }
  }
  /** An app that is being closed and opened again is waited for, for a while. */
  private async patiently<T>(ask: () => Promise<T>): Promise<T> { for (let wait = 250; ; wait *= 2) try { return await ask(); } catch (error) { if (this.ended || wait > 8000) throw error; await new Promise((later) => { setTimeout(later, wait); }); } }
  /** Until everything this wallet was a part of is read: the newest come first, and most have only a little. */
  private async all_(one: Person): Promise<void> { let over = false; const end = () => { over = true; }; this.past.then(end, end); while (!over && one.went.length < (this.many.get(one.cube.address) ?? 0)) await new Promise((later) => { setTimeout(later, 40); }); }
  /** How far the chain is now. */
  private async look(): Promise<void> {
    const other = () => { this.gone = true; throw new Another(); }; if (this.gone) other(); const said = await askGarden<Said>('net.status'); this.asked = Date.now(); if (said.chain_id !== this.chain) other(); if (said.height === null) return; /** Whoever takes blocks back takes them back here as well: then all of it is read once more. */ if (said.height < this.height) other(); this.final = said.final ?? this.final; await this.past;
    const lives: Live[] = []; let moves = false; const knows = (who: Address | null) => !who || who === NOBODY || this.byAddress.has(who);
    while (said.height > this.height) {
      const { blocks } = await askGarden<{ blocks: Told[] }>('net.blocks', { from: this.height, count: BLOCKS }); const [had, ...news] = blocks; if (!had || (this.tip && had[1] !== this.tip)) other(); if (!news.length) break;
      for (const one of news) {
        moves ||= !knows(one[3]) || one[4].some(([, type, from, to]) => !/^Transfer$|^Nft/.test(type) || !knows(from) || !knows(to)); const transfers = this.write(one, true);
        for (const { from, to, amount, fee, kind } of transfers) { const [gives, gets] = [this.byAddress.get(from), this.byAddress.get(to)]; if (gives) this.give(gives, BUD, -BigInt(kind === 'nft' ? 0 : amount) - BigInt(fee)); if (gets && kind !== 'nft') this.give(gets, BUD, BigInt(amount)); } [this.height, this.tip] = [one[0], one[1]]; this.at = one[2] ?? this.at; lives.push({ block: one[0], at: this.at, producer: one[3], transfers });
      }
    }
    const turned = moves || Date.now() - this.settled > AGAIN ? await this.settle() : []; if (Date.now() - this.told > SELDOM) await this.seldom().catch(() => undefined); else if (turned.length) await this.seldom(turned.flatMap((one) => this.byAddress.get(one) ?? [])).catch(() => undefined);
    const last = lives.at(-1); if (turned.length) { if (last) last.turned = turned; else lives.push({ block: this.height, at: this.at, producer: null, transfers: [], turned }); } if (lives.some(({ transfers }) => transfers.some(({ kind }) => kind === 'nft'))) await this.things_().catch(() => undefined);
    for (const live of lives.slice(-8)) for (const tell of this.tellers) tell(live);
  }

  async status(): Promise<Status> { if (this.gone || Date.now() - this.asked > LOOKS * 2) await this.look(); return { network: 'testnet', chain: this.chain, month: this.month, block: this.height, final: this.final, at: this.at, slot: LOOKS, wallets: this.people.length, validators: this.people.filter((one) => one.cube.role !== 'person').length, transfers: this.all.length }; }
  async land(box: Box): Promise<Land> { return { ...await super.land(box), tiles: this.tiles.filter(({ x, y }) => inside({ x, y }, { left: box.left - 1, right: box.right, low: box.low - 1, high: box.high })) }; }
  async wallet(who: string): Promise<Wallet | null> {
    let one = this.find(who); if (!one && /\.bud$|^[a-z0-9-]{3,}$/.test(plainOf(who))) { const [found] = await askNode([['bud_bnsResolveFull', [`${plainOf(who).replace(/\.bud$/, '')}.bud`]]]); const { address, owner } = (found ?? {}) as { address?: unknown; owner?: unknown }; one = this.byAddress.get(bare(address) ?? bare(owner) ?? ''); } if (!one) return null; const { address } = one.cube;
    // What is in it is what the node says; what went is what was read here.
    const { people } = this; const asked = one; if (people.length > NAMES) await askNode([['bud_bnsReverseResolve', [address]]]).then(([name]) => this.named(asked, name), () => undefined);
    await Promise.all([this.all_(one), askGarden<{ balances: Record<string, string> }>('net.balances', { addresses: [address] }).then(({ balances }) => { if (one && balances[address] !== undefined) { one.purse.set(BUD, BigInt(balances[address])); one.cube = { ...one.cube, empty: one.purse.get(BUD) === 0n && one.stake <= 0n }; } }, () => undefined)]); return super.wallet(address);
  }
  async transfers(ask: { who?: string; other?: string; token?: string; before?: string }) { const one = ask.who ? this.find(ask.who) : undefined; await (one ? this.all_(one) : this.past); return super.transfers(ask); }
  async ties(who: string) { const one = this.find(who); if (one) await this.all_(one); return super.ties(who); }
  /** What everybody here has, and what validators have put up, is all there is outside of the chain's own door. */
  async tokens(): Promise<Token[]> { let supply = 0n; let holders = 0; for (const { purse, stake } of this.people) { const has = purse.get(BUD) ?? 0n; if (has > 0n) { supply += has; holders += 1; } supply += stake; } return [{ id: BUD, symbol: BUD, name: 'Budlum', network: 'budlum', consensus: 'own', decimals: BUD_DECIMALS, supply: supply.toString(), holders, price: null, week: null }]; }
  async apps(): Promise<App[]> { await this.past; return this.known.map((app) => { let uses = 0; let people = 0; for (const one of this.people) { const had = one.apps.get(app.id); if (had) { uses += had.uses; people += 1; } } return { ...app, sign: null, uses, people }; }).sort((a, b) => b.uses - a.uses); }
  async block(height: number): Promise<Block | null> { const one = this.heads.get(height); return one ? { height, at: one.at, hash: one.hash, producer: one.producer, grade: this.gradeOf(height), transfers: one.went.map(this.seen) } : null; }
  async transfer(hash: string) { if (!this.byHash.has(hash.replace(/^0x/, '').toLowerCase())) await this.past; return super.transfer(hash); }
  async nfts(ask: { owner?: string; words?: string; before?: string }) { await this.rest; return super.nfts(ask); } async way(id: string) { await this.rest; return super.way(id); } async ways() { await this.rest; return super.ways(); }

  /** NFTs are numbered as they were made. The chain says who sent one and not which, so whoever has it now tells through whose hands it went. */
  private async things_(): Promise<void> {
    const [feed] = await askNode([['bud_socialGetFeed', [100]]]); const all = (Array.isArray(feed) ? feed as RawNft[] : []).filter(({ id }) => Number.isSafeInteger(id) && id >= 0).sort((a, b) => a.id - b.id); const made = this.hands.filter((one) => one.made); const sent = this.hands.filter((one) => !one.made); const things: { nft: Nft; has: Address; steps: Step[] }[] = [];
    for (const raw of all) { const said = thingOf(raw.id, raw); if (!said) continue; const { title, tags, owner, object, open } = said; const first = made[raw.id]; const author = first?.from ?? owner; const at = first?.at ?? this.at; things.push({ nft: { id: String(raw.id), title, tags, kind: 'post', owner, author, at, object, open, url: null }, has: author, steps: [{ from: null, to: author, at, block: first?.block ?? 0, hash: first?.hash ?? object }] }); }
    for (const { from, to, at, block, hash } of sent) { const could = things.filter((one) => one.has === from && one.nft.owner !== from && (one.steps.at(-1)?.at ?? 0) <= at); const one = could.find(({ nft }) => nft.owner === to) ?? could[0]; if (one) { one.has = to; one.steps.push({ from, to, at, block, hash }); } }
    this.things = things.map(({ nft }) => nft); this.moved.length = 0; this.goods.length = 0; for (const { nft, steps } of things) { if (steps.length > 1) this.goods.push({ nft, steps, arrived: false }); }
  }

  /** The app is only read: what somebody takes here goes to the chain by a server. */
  take = (claim: Claim) => this.pass(claim);
  watch(tell: (live: Live) => void): () => void {
    this.tellers.add(tell); const go = () => { this.timer = window.setTimeout(() => { void this.look().catch(() => undefined).then(() => { if (this.tellers.size) go(); }); }, document.visibilityState === 'hidden' ? SLEEPS : LOOKS); }; if (this.tellers.size === 1) go();
    return () => { this.tellers.delete(tell); if (!this.tellers.size) { window.clearTimeout(this.timer); this.ended = true; } };
  }
}
