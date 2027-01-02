/**
 * Books that are kept in the page itself: who there is on the land, what went
 * from one to another, and what it comes to. Two keep such books: the example
 * wallets, whose past is made up, and the chain as the visitor's own Garden
 * tells it. Both answer the same questions in the same words as the server.
 */
import { calledOf, readAsked } from './asked.ts';
import { BUD } from './amounts.ts';
import { inside, keyOf } from './land.ts';
import type { Address, App, Block, Box, Claim, Cube, Found, Grade, Holders, Land, Live, Nft, Page, Site, Source, Status, Step, Taken, Tie, Token, Transfer, Wallet, Way } from './types.ts';

export const PAGE = 30; const THINGS = 24; /** So many of those who hold a token are told, those with most of it. */ const MOST = 98;
export type Person = {
  cube: Cube; names: string[]; /** What is in the wallet, by token. */ purse: Map<string, bigint>; stake: bigint; sent: number; got: number; since: number | null; last: number | null;
  apps: Map<string, { uses: number; last: number }>; sites: Site[]; /** What it was a part of, the last first. */ went: Transfer[];
};
export type Goods = { nft: Nft; steps: Step[]; arrived: boolean };
/** The next page begins behind the one that was named last: whatever comes before it meanwhile, nothing falls out between two pages. */
export function pageOf<T>(all: readonly T[], before: string | undefined, idOf: (one: T) => string, long = PAGE): Page<T> { const from = before === undefined ? 0 : all.findIndex((one) => idOf(one) === before) + 1; const list = before !== undefined && from === 0 ? [] : all.slice(from, from + long); const last = list.at(-1); return { list, next: last && from + long < all.length ? idOf(last) : null, total: all.length }; }
export const byTime = (a: { at: number }, b: { at: number }) => b.at - a.at;

export abstract class Books implements Source {
  abstract readonly chain: string | null;
  protected readonly people: Person[] = []; protected readonly byAddress = new Map<Address, Person>(); protected readonly byName = new Map<string, Person>(); protected readonly byPlace = new Map<number, Person>();
  /** Every transfer, the last first. */ protected readonly all: Transfer[] = []; protected readonly byHash = new Map<string, Transfer>(); protected things: Nft[] = []; protected readonly goods: Goods[] = []; /** What went from hand to hand without money: these are not among the transfers. */ protected readonly moved: Transfer[] = [];
  /** How far a block is confirmed now. */ protected abstract gradeOf(block: number): Grade;
  /** What one of a token is worth in BUD, for the order they are named in. */ protected worth(_token: string, _amount: bigint): number { return 0; }
  protected readonly seen = (one: Transfer): Transfer => ({ ...one, grade: this.gradeOf(one.block) });

  protected stands(cube: Cube): Person {
    const one: Person = { cube, names: cube.name ? [cube.name] : [], purse: new Map(), stake: 0n, sent: 0, got: 0, since: null, last: null, apps: new Map(), sites: [], went: [] };
    this.people.push(one); this.byAddress.set(cube.address, one); this.byPlace.set(keyOf(cube.x, cube.y), one); if (cube.name) this.byName.set(cube.name, one); return one;
  }
  protected give(one: Person, token: string, amount: bigint) { one.purse.set(token, (one.purse.get(token) ?? 0n) + amount); }
  /** A transfer is written down with both it belongs to. `last` where nothing came after it. */
  protected note(one: Transfer, last: boolean): void {
    const write = (all: Transfer[]) => { if (last) all.unshift(one); else all.push(one); }; const from = this.byAddress.get(one.from); const to = this.byAddress.get(one.to); const when = (who: Person) => { who.last = Math.max(who.last ?? 0, one.at); who.since = Math.min(who.since ?? Infinity, one.at); };
    if (from) { from.sent += 1; when(from); write(from.went); if (one.app) { const had = from.apps.get(one.app) ?? { uses: 0, last: 0 }; from.apps.set(one.app, { uses: had.uses + 1, last: Math.max(had.last, one.at) }); } }
    if (to && one.kind !== 'stake') { to.got += 1; when(to); if (to !== from) write(to.went); } write(this.all); this.byHash.set(one.hash, one);
  }

  /** By address, by name, or by the place it stands on. */
  protected find(who: string): Person | undefined { const { address, name, place, plain } = readAsked(who); if (address) return this.byAddress.get(address); if (place) return this.byPlace.get(keyOf(place.x, place.y)); return this.byName.get(name ?? `${plain}.bud`); }
  /** Whether somebody of these books is meant. */ knows(who: string): boolean { return this.find(who) !== undefined; }

  abstract status(): Promise<Status>; abstract tokens(): Promise<Token[]>; abstract apps(): Promise<App[]>; abstract block(height: number): Promise<Block | null>;
  async land(box: Box): Promise<Land> { return { cubes: this.people.flatMap(({ cube }) => (inside(cube, box) ? [cube] : [])), tiles: [] }; }
  async cubes(who: readonly Address[]): Promise<Cube[]> { return who.flatMap((one) => { const had = this.byAddress.get(one); return had ? [had.cube] : []; }); }
  async wallet(who: string): Promise<Wallet | null> {
    const one = this.find(who); if (!one) return null;
    const holdings = [...one.purse].filter(([, amount]) => amount > 0n).sort((a, b) => (a[0] === BUD ? -1 : b[0] === BUD ? 1 : this.worth(...b) - this.worth(...a))).map(([token, amount]) => ({ token, amount: amount.toString() }));
    return { cube: one.cube, names: one.names, holdings, nfts: this.things.filter((thing) => thing.owner === one.cube.address).length, stake: one.stake > 0n ? one.stake.toString() : null, since: one.since, last: one.last, sent: one.sent, received: one.got, apps: [...one.apps].map(([app, { uses, last }]) => ({ app, uses, last })).sort((a, b) => b.last - a.last), sites: one.sites };
  }
  async transfers({ who, other, token, before }: { who?: string; other?: string; token?: string; before?: string }): Promise<Page<Transfer>> {
    const one = who ? this.find(who) : undefined; const two = other ? this.find(other) : undefined; if ((who && !one) || (other && !two)) return { list: [], next: null, total: 0 };
    const all = (one ? one.went : this.all).filter((it) => (!two || it.from === two.cube.address || it.to === two.cube.address) && (!token || it.token === token)); const page = pageOf(all, before, (it) => it.hash); return { ...page, list: page.list.map(this.seen) };
  }
  async ties(who: string): Promise<Tie[]> {
    const one = this.find(who); if (!one) return []; const found = new Map<string, Tie>();
    for (const it of one.went) {
      if (it.from === it.to) continue; const out = it.from === one.cube.address; const other = this.byAddress.get(out ? it.to : it.from); if (!other) continue; const key = `${other.cube.address} ${out ? it.app ?? '' : ''}`; const had = found.get(key) ?? { who: other.cube, app: out ? it.app : null, out: 0, in: 0, sent: '0', got: '0', last: 0 };
      const amount = it.token === BUD ? BigInt(it.amount) : 0n; if (out) { had.out += 1; had.sent = (BigInt(had.sent) + amount).toString(); } else { had.in += 1; had.got = (BigInt(had.got) + amount).toString(); } had.last = Math.max(had.last, it.at); found.set(key, had);
    }
    return [...found.values()].sort((a, b) => b.out + b.in - a.out - a.in || b.last - a.last);
  }
  async holders(token: string): Promise<Holders | null> {
    const found = (await this.tokens()).find((one) => one.id.toLowerCase() === token.toLowerCase()); if (!found) return null; const supply = BigInt(found.supply) || 1n;
    const most = this.people.map((one) => ({ who: one.cube, has: one.purse.get(found.id) ?? 0n, went: one.went })).filter((one) => one.has > 0n).sort((a, b) => (b.has > a.has ? 1 : b.has < a.has ? -1 : 0)).slice(0, MOST); const place = new Map(most.map((one, i) => [one.who.address, i])); const ties = new Map<string, number>();
    most.forEach((one, i) => { for (const it of one.went) { if (it.token !== found.id || it.from !== one.who.address || it.from === it.to || it.app) continue; const to = place.get(it.to); if (to !== undefined) { const key = `${i} ${to}`; ties.set(key, (ties.get(key) ?? 0) + 1); } } });
    return { token: found, holders: most.map(({ who, has }) => ({ who, amount: has.toString(), share: Number((has * 1_000_000n) / supply) / 1e6 })), ties: [...ties].map(([key, times]) => { const [from, to] = key.split(' ').map(Number); return [from, to, times]; }) };
  }
  async nfts({ owner, words, before }: { owner?: string; words?: string; before?: string }): Promise<Page<Nft>> {
    const one = owner ? this.find(owner) : undefined; if (owner && !one) return { list: [], next: null, total: 0 }; const plain = words ? readAsked(words).plain : '';
    return pageOf(this.things.filter((thing) => (!one || thing.owner === one.cube.address) && (!plain || readAsked(`${thing.title} ${thing.tags.join(' ')}`).plain.includes(plain))), before, (thing) => thing.id, THINGS);
  }
  private wayOf({ nft, steps, arrived }: Goods): Way { const who = [...new Set(steps.flatMap(({ from, to }) => (from ? [from, to] : [to])))].flatMap((one) => { const had = this.byAddress.get(one); return had ? [had.cube] : []; }); return { nft, steps, who, arrived }; }
  async ways(): Promise<Way[]> { return this.goods.map((one) => this.wayOf(one)); }
  async way(id: string): Promise<Way | null> {
    const goods = this.goods.find((one) => one.nft.id === id); if (goods) return this.wayOf(goods); const nft = this.things.find((one) => one.id === id); if (!nft) return null;
    const went = this.moved.filter((one) => one.nft === id && one.at >= nft.at).sort((a, b) => a.at - b.at); return this.wayOf({ nft, steps: [this.born(nft), ...went.map(({ from, to, at, block, hash }): Step => ({ from, to, at, block, hash }))], arrived: true });
  }
  /** Where an NFT comes from. */ protected born(nft: Nft): Step { return { from: null, to: nft.author, at: nft.at, block: 0, hash: nft.object }; }
  async transfer(hash: string): Promise<Transfer | null> { const had = this.byHash.get(hash.replace(/^0x/, '').toLowerCase()); return had ? this.seen(had) : null; }
  async search(words: string): Promise<Found[]> {
    const { plain, address, place, block } = readAsked(words); if (!plain) return []; const out: Found[] = [];
    if (address) { const one = this.byAddress.get(address); if (one) return [{ kind: 'wallet', who: one.cube }]; const went = await this.transfer(address); return went ? [{ kind: 'transfer', transfer: went }] : []; }
    if (place) return [{ kind: 'place', place, who: this.byPlace.get(keyOf(place.x, place.y))?.cube ?? null }];
    for (const token of await this.tokens()) if (!token.example && (token.symbol.toLowerCase().startsWith(plain) || (plain.length > 2 && token.name.toLowerCase().includes(plain)))) out.push({ kind: 'token', token });
    for (const app of await this.apps()) if (readAsked(app.name).plain.includes(plain)) out.push({ kind: 'app', app });
    const bare = calledOf(plain); const says = (said: string | null | undefined) => { const name = said ? readAsked(said).plain : ''; return name !== '' && (name.startsWith(bare) || (bare.length > 2 && name.includes(bare))); }; const first = ({ cube: { name, called } }: Person) => Number((name ? calledOf(name) === bare : false) || (called ? readAsked(called).plain === bare : false));
    const named = this.people.filter(({ cube }) => says(cube.name) || says(cube.called)).sort((a, b) => first(b) - first(a) || (a.cube.name ?? a.cube.called ?? '').length - (b.cube.name ?? b.cube.called ?? '').length);
    for (const one of named.slice(0, 8)) out.push({ kind: 'wallet', who: one.cube });
    for (const one of this.people) for (const site of one.sites) if (site.name.includes(bare) || readAsked(site.title).plain.includes(plain)) out.push({ kind: 'site', site, who: one.cube });
    for (const nft of (await this.nfts({ words: plain === 'nft' ? undefined : words })).list.slice(0, 12).filter((one) => plain === 'nft' || readAsked(one.title).plain.startsWith(plain) || plain.length > 2)) out.push({ kind: 'nft', nft });
    const hex = plain.replace(/^0x/, ''); if (/^[0-9a-f]{6,63}$/.test(hex)) for (const one of this.people.filter(({ cube }) => cube.address.startsWith(hex) && !named.slice(0, 8).some((had) => had.cube === cube)).slice(0, 8)) out.push({ kind: 'wallet', who: one.cube });
    if (block !== null) { const one = await this.block(block); if (one) out.push({ kind: 'block', block, at: one.at }); } return out;
  }
  async take(_claim: Claim): Promise<Taken> { return { ok: false, why: 'away' }; }
  watch(_tell: (live: Live) => void): () => void { return () => undefined; }
}
