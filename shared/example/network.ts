/**
 * The example network. As long as no public node of Budlum answers, the page
 * shows this one and says so wherever it does: every wallet, name, number and
 * price in it is made up. It is the same for everybody, it keeps its own books,
 * so that what a wallet holds is what it was given less what it gave, and it
 * answers the same questions in the same words as the server does.
 */
import { readAsked } from '../asked.ts';
import { chance } from '../chance.ts';
import { BUD, whole } from '../amounts.ts';
import { canTake, inside, keyOf, placeFor, TEAM } from '../land.ts';
import type { Address, App, Block, Box, Claim, Cube, Found, Grade, Holders, Land, Live, Nft, Page, Site, Source, Status, Step, Taken, Tie, Token, Transfer, Wallet, Way } from '../types.ts';
import { GOODS, PEOPLE, PICTURES, WENT } from './words.ts';

const HOUR = 3_600_000; const DAY = 24 * HOUR; const SLOT = 3000; const START = Date.UTC(2026, 8, 1); /** How many wallets there are altogether, and how much went on between those without a name. */ const ALL = 112; const PAST = 130; const PAGE = 30;
const NOBODY = '0'.repeat(64); /** What a transfer costs, in BUD. */ const FEES = [0.46, 0.12, 0.46, 0.31, 0.46, 0.46] as const;

type Coin = { id: string; name: string; network: string; consensus: Token['consensus']; decimals: number; price: number | null; week: number | null; part: number };
/** The first is Budlum's own, the others came over from their networks. `part` is how many of the transfers carry it. */
const COINS: readonly Coin[] = [
  { id: BUD, name: 'Budlum', network: 'budlum', consensus: 'own', decimals: 6, price: 1, week: 0, part: 0.8 },
  { id: 'BTC', name: 'Bitcoin', network: 'bitcoin', consensus: 'pow', decimals: 8, price: 60_000, week: 0.021, part: 0.9 },
  { id: 'ETH', name: 'Ethereum', network: 'ethereum', consensus: 'pos', decimals: 9, price: 2_150, week: -0.013, part: 1 },
];
const APPS: readonly Omit<App, 'uses' | 'people' | 'developer'>[] = [
  { id: 'garden', name: 'Garden', category: 'social', url: 'https://budlum.com/garden/', verified: true, attested: true, sign: 'garden' },
];
/** The cube of the first screen that has a name: the 22nd, at x 5, y 2. */
const BEYZA = 21; const UNIT: Readonly<Record<string, number>> = { BUD: 1e6, BTC: 1e8, ETH: 1e9 };

const hex = (next: () => number, long = 64) => { let out = ''; while (out.length < long) out += Math.floor(next() * 0x1000000).toString(16).padStart(6, '0'); return out.slice(0, long); };
const pageOf = <T>(all: readonly T[], before: string | undefined, long = PAGE): Page<T> => { const from = Math.max(0, Number(before) || 0); const list = all.slice(from, from + long); return { list, next: from + long < all.length ? String(from + long) : null, total: all.length }; };
const byTime = (a: { at: number }, b: { at: number }) => b.at - a.at;

type Person = { cube: Cube; names: string[]; purse: Map<string, bigint>; stake: bigint; sent: number; got: number; since: number | null; last: number | null; apps: Map<string, { uses: number; last: number }>; sites: Site[]; went: Transfer[] };

export class Example implements Source {
  readonly example = true;
  private readonly people: Person[] = []; private readonly byAddress = new Map<Address, Person>(); private readonly byName = new Map<string, Person>(); private readonly byPlace = new Map<number, Person>();
  private readonly all: Transfer[] = []; private readonly things: Nft[] = []; private readonly goods: { nft: Nft; steps: Step[]; arrived: boolean }[] = []; private readonly now: () => number; private readonly from: number; private told = 0; private readonly watchers = new Set<(live: Live) => void>(); private timer: ReturnType<typeof setInterval> | null = null;

  constructor(now: () => number = Date.now) { this.now = now; this.from = Math.floor(now() / HOUR) * HOUR; this.told = this.height(); this.settle(); this.trade(); for (let block = this.height(this.from); block <= this.told; block++) this.make(block); }
  /** The block that was made last. */
  private height(at = this.now()) { return Math.max(1, Math.floor((at - START) / SLOT)); }
  private gradeOf(block: number): Grade { const age = this.height() - block; return age < 4 ? 'block' : age < 20 ? 'final' : age < 140 ? 'dual' : 'triple'; }
  private seen = (one: Transfer): Transfer => ({ ...one, grade: this.gradeOf(one.block) });

  private add(address: Address, x: number, y: number, role: Cube['role'], name: string | null, claimed: boolean): Person {
    const cube: Cube = { address, x, y, role, name: name && `${name}.bud`, empty: true, claimed };
    const one: Person = { cube, names: cube.name ? [cube.name] : [], purse: new Map(), stake: 0n, sent: 0, got: 0, since: null, last: null, apps: new Map(), sites: [], went: [] };
    this.people.push(one); this.byAddress.set(address, one); this.byPlace.set(keyOf(x, y), one); if (cube.name) this.byName.set(cube.name, one); return one;
  }
  /** Everybody takes their place. */
  private settle() {
    const next = chance(20_260_901); const free = (x: number, y: number) => canTake({ x, y }) && !this.byPlace.has(keyOf(x, y));
    TEAM.forEach(({ x, y, role }, i) => this.add(hex(next), x, y, role, i === BEYZA ? 'beyza' : null, true));
    for (const [name, x, y] of PEOPLE) this.add(hex(next), x, y, 'person', name, true);
    for (const { hands, places } of GOODS) hands.forEach((name, i) => this.add(hex(next), places[i][0], places[i][1], 'person', name, true));
    /** Nobody without a name stands wall to wall with somebody else: the land is still wide. */
    const alone = (x: number, y: number) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (this.byPlace.has(keyOf(x + dx, y + dy))) return false; return true; };
    while (this.people.length < ALL) { const address = hex(next); const { x, y } = placeFor(address, (place) => free(place.x, place.y) && alone(place.x, place.y)); this.add(address, x, y, next() < 0.09 ? 'validator' : 'person', null, false); }
  }

  private give(one: Person, token: string, amount: bigint) { one.purse.set(token, (one.purse.get(token) ?? 0n) + amount); }
  private carry(one: Transfer, last = false): Transfer {
    const note = (all: Transfer[]) => { if (last) all.unshift(one); else all.push(one); };
    const from = this.byAddress.get(one.from); const to = this.byAddress.get(one.to); const amount = BigInt(one.amount); const fee = BigInt(one.fee);
    if (from) { if (one.kind === 'stake') { from.stake += amount; this.give(from, BUD, -amount); } else this.give(from, one.token, -amount); this.give(from, BUD, -fee); from.sent += 1; from.last = Math.max(from.last ?? 0, one.at); from.since = Math.min(from.since ?? Infinity, one.at); note(from.went); }
    if (to && one.kind !== 'stake') { this.give(to, one.token, amount); to.got += 1; to.last = Math.max(to.last ?? 0, one.at); to.since = Math.min(to.since ?? Infinity, one.at); if (to !== from) note(to.went); }
    if (one.app && from) { const had = from.apps.get(one.app) ?? { uses: 0, last: 0 }; from.apps.set(one.app, { uses: had.uses + 1, last: Math.max(had.last, one.at) }); }
    note(this.all); return one;
  }
  private readonly developer = (_app: string) => this.people[0];
  private readonly named = (name: string): Person => { const one = this.byName.get(`${name}.bud`); if (!one) throw new Error(`Nobody is called ${name}.`); return one; };
  private readonly known = (one: Person) => one.cube.name !== null;
  /** One transfer out of `next`, made at `at`: somebody without a name gives a little of what they have to somebody else. What has a name stays as it is written. */
  private draw(next: () => number, at: number, near = false): Transfer | null {
    const some = this.people.filter((one) => !this.known(one) && one.purse.size && (!near || Math.hypot(one.cube.x, one.cube.y) < 46)); const others = this.people.filter((one) => !this.known(one) && !this.asleep.has(one.cube.address) && (!near || Math.hypot(one.cube.x, one.cube.y) < 46));
    const from = some[Math.floor(next() * some.length)]; const to = others[Math.floor(next() * others.length)]; const which = next(); const coin = COINS.find((one) => which < one.part) ?? COINS[0]; if (!from || !to || from === to) return null; const has = from.purse.get(coin.id) ?? 0n; const part = 0.01 + next() ** 3 * 0.2;
    let amount = (has * BigInt(Math.floor(part * 1e6))) / 1_000_000n; const round = coin.id === BUD ? 10_000_000n : 1_000_000n; if (amount > round) amount = (amount / round) * round; if (amount < 1n) return null; const block = this.height(at);
    return { hash: hex(next), block, at: START + block * SLOT, kind: 'send', from: from.cube.address, to: to.cube.address, token: coin.id, amount: amount.toString(), fee: String(100_000 + Math.floor(next() * 40) * 10_000), app: null, nft: null, grade: 'triple' };
  }
  /** Those who opened a wallet and have nothing yet. */
  private readonly asleep = new Set<Address>();
  /** The first coins, and then what happened until now. */
  private trade() {
    const next = chance(45_261); const coins = (one: Person, token: string, much: number) => { if (much > 0) this.give(one, token, BigInt(Math.round(much * UNIT[token]))); };
    // So much that what is left after everything that went is what his page shows.
    const beyza = this.people[BEYZA]; const feesOf = (name: string) => WENT.reduce((all, [, from], i) => all + (from === name ? FEES[i % FEES.length] : 0), 0); const left = WENT.reduce((all, [, from, to, amount, token]) => all + (token === BUD ? (from === 'beyza' ? amount : to === 'beyza' ? -amount : 0) : 0), 7810); coins(beyza, BUD, left + feesOf('beyza'));
    for (const [name, , , bud, btc = 0, eth = 0] of PEOPLE) { const one = this.named(name); coins(one, BUD, bud + feesOf(name)); coins(one, 'BTC', btc); coins(one, 'ETH', eth); } for (const { hands } of GOODS) for (const name of hands) coins(this.named(name), BUD, 800 + Math.floor(next() * 40) * 100);
    this.people.forEach((one, i) => { if (this.known(one)) return; if (i >= TEAM.length && next() < 0.17) { this.asleep.add(one.cube.address); return; } coins(one, BUD, Math.round(Math.exp(5.2 + next() ** 1.7 * 5.6) / 10) * 10); if (one.cube.role === 'validator') one.stake = BigInt(5000 + Math.floor(next() * 30) * 500) * 1_000_000n; if (next() < 0.14) coins(one, 'BTC', 0.01 + Math.floor(next() * 30) / 100); if (next() < 0.16) coins(one, 'ETH', 0.2 + Math.floor(next() * 60) / 10); });
    const times = Array.from({ length: PAST }, () => this.from - Math.floor(next() ** 2 * 58 * DAY) - SLOT).sort((a, b) => a - b); for (const at of times) { const one = this.draw(next, at); if (one) this.carry(one); }
    WENT.forEach(([hours, from, to, amount, token], i) => { const at = this.from - hours * HOUR + Math.floor(next() * 50) * 60_000; const block = this.height(at); this.carry({ hash: hex(next), block, at: START + block * SLOT, kind: 'send', from: this.named(from).cube.address, to: this.named(to).cube.address, token, amount: String(Math.round(amount * UNIT[token])), fee: String(Math.round(FEES[i % FEES.length] * 1e6)), app: null, nft: null, grade: 'triple' }); });
    beyza.apps.set('garden', { uses: 14, last: this.from - 5 * HOUR }); const pass = (hands: readonly string[], id: string, from: number): Step[] => { let at = from; return hands.map((name, k) => { const block = this.height(at); const hash = hex(next); const step: Step = { from: k ? this.named(hands[k - 1]).cube.address : null, to: this.named(name).cube.address, at: START + block * SLOT, block, hash }; at += (0.7 + next() * 2.2) * DAY; if (k) this.moved.push({ hash, block, at: step.at, kind: 'nft', from: step.from ?? NOBODY, to: step.to, token: BUD, amount: '0', fee: '0', app: null, nft: id, grade: 'triple' }); return step; }); };
    PICTURES.forEach(({ title, tags, hands }, i) => { const steps = pass(hands, String(i + 1), this.from - (30 - i * 4) * DAY); this.things.push({ id: String(i + 1), title, tags: [...tags], kind: 'object', owner: steps[steps.length - 1].to, author: steps[0].to, at: steps[0].at, object: hex(next), open: true, url: null }); });
    GOODS.forEach(({ title, tag, hands, arrived }, i) => { const id = String(900 + i); const steps = pass(hands, id, this.from - 12 * DAY); const nft: Nft = { id, title, tags: [tag], kind: 'goods', owner: steps[steps.length - 1].to, author: steps[0].to, at: steps[0].at, object: hex(next), open: true, url: null }; this.things.push(nft); this.goods.push({ nft, steps, arrived }); });
    this.all.sort(byTime); this.things.sort((a, b) => Number(a.id) - Number(b.id)); for (const one of this.people) { one.went.sort(byTime); this.weigh(one); }
  }
  /** Pictures and goods that went from hand to hand: no money went with them, so they are not among the transfers. */
  private readonly moved: Transfer[] = [];
  private weigh(one: Person) { one.cube.empty = one.stake <= 0n && ![...one.purse.values()].some((amount) => amount > 0n) && !this.things.some((thing) => thing.owner === one.cube.address); }

  /** By address, by name, or by the place it stands on. */
  private find(who: string): Person | undefined { const { address, name, place, plain } = readAsked(who); if (address) return this.byAddress.get(address); if (place) return this.byPlace.get(keyOf(place.x, place.y)); return this.byName.get(name ?? `${plain}.bud`); }
  async status(): Promise<Status> { const block = this.height(); return { network: 'example', chain: 45_261, example: true, block, final: block - 4, at: START + block * SLOT, slot: SLOT, wallets: this.people.length, validators: this.people.filter((one) => one.cube.role === 'validator').length, transfers: this.all.length }; }
  async land(box: Box): Promise<Land> {
    const cubes: Cube[] = []; for (const { cube } of this.people) if (inside(cube, box)) cubes.push(cube);
    return { cubes, tiles: [] };
  }
  async cubes(who: readonly Address[]): Promise<Cube[]> { return who.flatMap((one) => { const had = this.byAddress.get(one); return had ? [had.cube] : []; }); }
  async wallet(who: string): Promise<Wallet | null> {
    const one = this.find(who); if (!one) return null; const worth = (token: string, amount: string) => { const coin = COINS.find(({ id }) => id === token); return coin ? whole(amount, coin.decimals) * (coin.price ?? 0) : 0; };
    const holdings = [...one.purse].flatMap(([token, amount]) => (amount > 0n ? [{ token, amount: amount.toString() }] : [])).sort((a, b) => (a.token === BUD ? -1 : b.token === BUD ? 1 : worth(b.token, b.amount) - worth(a.token, a.amount)));
    return { cube: one.cube, names: one.names, holdings, nfts: this.things.filter((thing) => thing.owner === one.cube.address).length, stake: one.stake > 0n ? one.stake.toString() : null, since: one.since, last: one.last, sent: one.sent, received: one.got, apps: [...one.apps].map(([app, { uses, last }]) => ({ app, uses, last })).sort((a, b) => b.last - a.last), sites: one.sites };
  }
  async transfers({ who, other, token, before }: { who?: string; other?: string; token?: string; before?: string }): Promise<Page<Transfer>> {
    const one = who ? this.find(who) : undefined; const two = other ? this.find(other) : undefined; if (who && !one) return { list: [], next: null, total: 0 };
    const all = (one ? one.went : this.all).filter((it) => (!two || it.from === two.cube.address || it.to === two.cube.address) && (!token || it.token === token)); const page = pageOf(all, before); return { ...page, list: page.list.map(this.seen) };
  }
  async ties(who: string): Promise<Tie[]> {
    const one = this.find(who); if (!one) return []; const found = new Map<string, Tie>();
    for (const it of one.went) {
      if (it.from === it.to) continue; const out = it.from === one.cube.address; const other = this.byAddress.get(out ? it.to : it.from); if (!other) continue; const key = `${other.cube.address} ${out ? it.app ?? '' : ''}`; const had = found.get(key) ?? { who: other.cube, app: out ? it.app : null, out: 0, in: 0, sent: '0', got: '0', last: 0 };
      const amount = it.token === BUD ? BigInt(it.amount) : 0n; if (out) { had.out += 1; had.sent = (BigInt(had.sent) + amount).toString(); } else { had.in += 1; had.got = (BigInt(had.got) + amount).toString(); } had.last = Math.max(had.last, it.at); found.set(key, had);
    }
    return [...found.values()].sort((a, b) => b.out + b.in - a.out - a.in || b.last - a.last);
  }
  async tokens(): Promise<Token[]> {
    return COINS.map(({ id, name, network, consensus, decimals, price, week }) => { let supply = 0n; let holders = 0; for (const one of this.people) { const has = one.purse.get(id) ?? 0n; if (has > 0n) { supply += has; holders += 1; } if (id === BUD) supply += one.stake; } return { id, symbol: id, name, network, consensus, decimals, supply: supply.toString(), holders, price, week }; });
  }
  async holders(token: string): Promise<Holders | null> {
    const found = (await this.tokens()).find((one) => one.id.toLowerCase() === token.toLowerCase()); if (!found) return null; const supply = BigInt(found.supply) || 1n;
    const most = this.people.map((one) => ({ who: one.cube, has: one.purse.get(found.id) ?? 0n, went: one.went })).filter((one) => one.has > 0n).sort((a, b) => (b.has > a.has ? 1 : b.has < a.has ? -1 : 0)).slice(0, 98); const place = new Map(most.map((one, i) => [one.who.address, i])); const ties = new Map<string, number>();
    most.forEach((one, i) => { for (const it of one.went) { if (it.token !== found.id || it.from !== one.who.address || it.from === it.to || it.app) continue; const to = place.get(it.to); if (to !== undefined) { const key = `${i} ${to}`; ties.set(key, (ties.get(key) ?? 0) + 1); } } });
    return { token: found, holders: most.map(({ who, has }) => ({ who, amount: has.toString(), share: Number((has * 1_000_000n) / supply) / 1e6 })), ties: [...ties].map(([key, times]) => { const [from, to] = key.split(' ').map(Number); return [from, to, times]; }) };
  }
  async nfts({ owner, words, before }: { owner?: string; words?: string; before?: string }): Promise<Page<Nft>> {
    const one = owner ? this.find(owner) : undefined; if (owner && !one) return { list: [], next: null, total: 0 }; const plain = words ? readAsked(words).plain : '';
    return pageOf(this.things.filter((thing) => (!one || thing.owner === one.cube.address) && (!plain || readAsked(`${thing.title} ${thing.tags.join(' ')}`).plain.includes(plain))), before, 24);
  }
  private wayOf({ nft, steps, arrived }: { nft: Nft; steps: Step[]; arrived: boolean }): Way { const who = [...new Set(steps.flatMap(({ from, to }) => (from ? [from, to] : [to])))].flatMap((one) => { const had = this.byAddress.get(one); return had ? [had.cube] : []; }); return { nft, steps, who, arrived }; }
  async ways(): Promise<Way[]> { return this.goods.map((one) => this.wayOf(one)); }
  async way(id: string): Promise<Way | null> {
    const goods = this.goods.find((one) => one.nft.id === id); if (goods) return this.wayOf(goods); const nft = this.things.find((one) => one.id === id); if (!nft) return null;
    const went = this.moved.filter((one) => one.nft === id).sort((a, b) => a.at - b.at); const block = this.height(nft.at); const steps: Step[] = [{ from: null, to: nft.author, at: nft.at, block, hash: nft.object }, ...went.filter((one) => one.at >= nft.at).map(({ from, to, at, block: made, hash }) => ({ from, to, at, block: made, hash }))]; return this.wayOf({ nft, steps, arrived: true });
  }
  async apps(): Promise<App[]> {
    return APPS.map((app) => { let uses = 0; let people = 0; for (const one of this.people) { const had = one.apps.get(app.id); if (had) { uses += had.uses; people += 1; } } return { ...app, developer: this.developer(app.id).cube.address, uses, people }; }).sort((a, b) => b.uses - a.uses);
  }
  async block(height: number): Promise<Block | null> { if (height < 0 || height > this.height()) return null; const next = chance(height * 31 + 7); return { height, at: START + height * SLOT, hash: hex(next), producer: this.maker(height), grade: this.gradeOf(height), transfers: this.all.filter((one) => one.block === height).map(this.seen) }; }
  private maker(height: number): Address { const makers = this.people.filter((one) => one.cube.role === 'validator'); return makers[(height * 7) % makers.length].cube.address; }
  async transfer(hash: string): Promise<Transfer | null> { const had = this.all.find((one) => one.hash === hash.replace(/^0x/, '').toLowerCase()); return had ? this.seen(had) : null; }
  async search(words: string): Promise<Found[]> {
    const { plain, address, place, block } = readAsked(words); if (!plain) return []; const out: Found[] = [];
    if (address) { const one = this.byAddress.get(address); if (one) return [{ kind: 'wallet', who: one.cube }]; const went = await this.transfer(address); return went ? [{ kind: 'transfer', transfer: went }] : []; }
    if (place) return [{ kind: 'place', place, who: this.byPlace.get(keyOf(place.x, place.y))?.cube ?? null }];
    for (const token of await this.tokens()) if (token.symbol.toLowerCase().startsWith(plain) || (plain.length > 2 && token.name.toLowerCase().includes(plain))) out.push({ kind: 'token', token });
    for (const app of await this.apps()) if (readAsked(app.name).plain.includes(plain)) out.push({ kind: 'app', app });
    const bare = plain.replace(/\.bud$/, ''); const named = this.people.filter((one) => one.cube.name && (one.cube.name.startsWith(bare) || (bare.length > 2 && one.cube.name.includes(bare)))).sort((a, b) => Number(b.cube.name === `${bare}.bud`) - Number(a.cube.name === `${bare}.bud`) || (a.cube.name ?? '').length - (b.cube.name ?? '').length);
    for (const one of named.slice(0, 8)) out.push({ kind: 'wallet', who: one.cube });
    for (const one of this.people) for (const site of one.sites) if (site.name.includes(bare) || readAsked(site.title).plain.includes(plain)) out.push({ kind: 'site', site, who: one.cube });
    if (plain) for (const nft of (await this.nfts({ words: plain === 'nft' ? undefined : words })).list.slice(0, 12).filter((one) => plain === 'nft' || readAsked(one.title).plain.startsWith(plain) || plain.length > 2)) out.push({ kind: 'nft', nft });
    if (/^[0-9a-f]{6,63}$/.test(plain.replace(/^0x/, ''))) for (const one of this.people) if (!named.slice(0, 8).includes(one) && one.cube.address.startsWith(plain.replace(/^0x/, ''))) out.push({ kind: 'wallet', who: one.cube });
    if (block !== null && block <= this.height()) out.push({ kind: 'block', block, at: START + block * SLOT }); return out;
  }
  async take({ address, x, y }: Claim): Promise<Taken> {
    if (!canTake({ x, y })) return { ok: false, why: 'land' }; const there = this.byPlace.get(keyOf(x, y)); if ((there && there.cube.address !== address) ) return { ok: false, why: 'taken' };
    const had = this.byAddress.get(address); if (had) { this.byPlace.delete(keyOf(had.cube.x, had.cube.y)); had.cube = { ...had.cube, x, y, claimed: true }; this.byPlace.set(keyOf(x, y), had); return { ok: true, cube: had.cube }; }
    const one = this.add(address, x, y, 'person', null, true); this.asleep.add(address); return { ok: true, cube: one.cube };
  }
  /** A new block every three seconds, the same one for everybody who looks. */
  watch(tell: (live: Live) => void): () => void {
    this.watchers.add(tell); this.timer ??= setInterval(() => this.tick(), 500);
    return () => { this.watchers.delete(tell); if (!this.watchers.size && this.timer) { clearInterval(this.timer); this.timer = null; } };
  }
  /** A page that slept makes the blocks it missed as well, so that everybody goes on having the same books; only the last one is told. After more than an hour nobody asks for them any more. */
  private tick() { const height = this.height(); this.told = Math.max(this.told, height - HOUR / SLOT); while (this.told < height) { this.told += 1; const live = this.make(this.told); if (this.told === height) for (const tell of this.watchers) tell(live); } }
  /** What a block has in it comes from its number alone. */
  private make(height: number): Live {
    const next = chance(height * 7919 + 3); const at = START + height * SLOT; const transfers: Transfer[] = [];
    if (next() < 0.36) { const one = this.draw(next, at, true); if (!one) return { block: height, at, producer: this.maker(height), transfers }; this.carry(one, true); transfers.push({ ...one, grade: 'block' }); for (const who of [one.from, one.to]) { const person = this.byAddress.get(who); if (person?.cube.empty) this.weigh(person); } }
    return { block: height, at, producer: this.maker(height), transfers };
  }
}
export const NONE = NOBODY;
