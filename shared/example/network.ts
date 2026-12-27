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
import type { Address, App, Block, Box, Claim, Cube, Found, Grade, Holders, Kind, Land, Live, Network, Nft, Page, Site, Source, Status, Step, Taken, Tie, Tile, Token, Transfer, Wallet, Way } from '../types.ts';
import { GOODS, NAMES, SITES, TAGS, TITLES } from './words.ts';

const HOUR = 3_600_000; const DAY = 24 * HOUR; const SLOT = 3000; const START = Date.UTC(2026, 8, 1); const PEOPLE = 1360; const PAST = 9200; const PAGE = 30;
const NOBODY = '0'.repeat(64);

type Coin = { id: string; name: string; network: string; consensus: Token['consensus']; decimals: number; price: number | null; week: number | null; part: number };
/** The first is Budlum's own, the others came over from their networks. `part` is how many of the transfers carry it. */
const COINS: readonly Coin[] = [
  { id: BUD, name: 'Budlum', network: 'budlum', consensus: 'own', decimals: 6, price: 1, week: 0, part: 0.7 },
  { id: 'BTC', name: 'Bitcoin', network: 'bitcoin', consensus: 'pow', decimals: 8, price: 412_000, week: 0.021, part: 0.76 },
  { id: 'ETH', name: 'Ethereum', network: 'ethereum', consensus: 'pos', decimals: 9, price: 14_900, week: -0.013, part: 0.86 },
  { id: 'SOL', name: 'Solana', network: 'solana', consensus: 'poh', decimals: 9, price: 780, week: 0.064, part: 0.93 },
  { id: 'ATOM', name: 'Cosmos', network: 'cosmos', consensus: 'bft', decimals: 6, price: 41, week: -0.008, part: 0.97 },
  { id: 'APT', name: 'Aptos', network: 'aptos', consensus: 'bft', decimals: 8, price: 52, week: 0.017, part: 1 },
];
const NETWORKS: readonly Omit<Network, 'height'>[] = [
  { id: 'budlum', name: 'Budlum', consensus: 'own', own: true }, { id: 'echo-pow', name: 'Echo · PoW', consensus: 'pow', own: true }, { id: 'echo-bft', name: 'Echo · BFT', consensus: 'bft', own: true }, { id: 'echo-poa', name: 'Echo · PoA', consensus: 'poa', own: true },
  { id: 'bitcoin', name: 'Bitcoin', consensus: 'pow', own: false }, { id: 'ethereum', name: 'Ethereum', consensus: 'pos', own: false }, { id: 'solana', name: 'Solana', consensus: 'poh', own: false }, { id: 'cosmos', name: 'Cosmos', consensus: 'bft', own: false }, { id: 'aptos', name: 'Aptos', consensus: 'bft', own: false },
];
const APPS: readonly Omit<App, 'uses' | 'people' | 'developer'>[] = [
  { id: 'garden', name: 'Garden', category: 'social', url: 'https://budlum.com/garden/', verified: true, attested: true, sign: 'garden' },
  { id: 'lum', name: 'Lum', category: 'defi', url: null, verified: true, attested: true, sign: 'lum' },
  { id: 'lubo', name: 'Lubo vs Fiction', category: 'games', url: null, verified: true, attested: true, sign: 'lubo' },
  { id: 'dao', name: 'Dao', category: 'budlum', url: null, verified: true, attested: true, sign: 'dao' },
];
/** Where the four stand: on the first streets outside the team's own screen. */
const TILES: readonly Tile[] = [{ app: 'garden', x: -38, y: 6 }, { app: 'lum', x: 35, y: 9 }, { app: 'lubo', x: 38, y: -9 }, { app: 'dao', x: -41, y: -12 }];
/** The team's names, in the order its cubes stand in. */
const OURS = 'budlum yaprak-1 lum lubo dao anahtar cicek kup tas izgara halka parilti bahce kapi hazine toprak-ana suru yol kopru koprubasi kavsak yaprak-2 defter yaprak-3 pencere merdiven raf saat fener kuyu cit yaprak-4 hane yaprak-5 bogaz yaprak-6 avlu yaprak-7 kemer yaprak-8 nota yuva'.split(' ');
/** What people laid with their cubes: `#` is one of them. */
const SHAPES = [['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], ['############'], ['#...', '###.', '#...'], ['#.#', '...', '#.#', '.#.'], ['...#', '..##', '.###', '####'], ['.#.', '###', '.#.'], ['#####', '#...#', '#...#', '#####'], ['#......', '.#.....', '..#....', '...#...', '....#..'], ['##.##', '##.##', '.....', '##.##', '##.##'], ['.###.', '#...#', '..##.', '..#..', '.....', '..#..']];

const hex = (next: () => number, long = 64) => { let out = ''; while (out.length < long) out += Math.floor(next() * 0x1000000).toString(16).padStart(6, '0'); return out.slice(0, long); };
const pageOf = <T>(all: readonly T[], before: string | undefined, long = PAGE): Page<T> => { const from = Math.max(0, Number(before) || 0); const list = all.slice(from, from + long); return { list, next: from + long < all.length ? String(from + long) : null, total: all.length }; };
const byTime = (a: { at: number }, b: { at: number }) => b.at - a.at;

type Person = { cube: Cube; names: string[]; purse: Map<string, bigint>; stake: bigint; friends: number[]; sent: number; got: number; since: number | null; last: number | null; apps: Map<string, { uses: number; last: number }>; sites: Site[]; went: Transfer[] };

export class Example implements Source {
  readonly example = true;
  private readonly people: Person[] = []; private readonly byAddress = new Map<Address, Person>(); private readonly byName = new Map<string, Person>(); private readonly byPlace = new Map<number, Person>(); private readonly blocked = new Set<number>();
  private readonly all: Transfer[] = []; private readonly things: Nft[] = []; private readonly goods: { nft: Nft; steps: Step[]; arrived: boolean }[] = []; private readonly now: () => number; private readonly from: number; private told = 0; private readonly watchers = new Set<(live: Live) => void>(); private timer: ReturnType<typeof setInterval> | null = null;

  constructor(now: () => number = Date.now) { this.now = now; this.from = Math.floor(now() / HOUR) * HOUR; this.told = this.height(); this.settle(); this.trade(); for (let block = this.height(this.from); block <= this.told; block++) this.make(block); }
  /** The block that was made last. */
  private height(at = this.now()) { return Math.max(1, Math.floor((at - START) / SLOT)); }
  private gradeOf(block: number): Grade { const age = this.height() - block; return age < 4 ? 'block' : age < 20 ? 'final' : age < 140 ? 'dual' : 'triple'; }
  private seen = (one: Transfer): Transfer => ({ ...one, grade: this.gradeOf(one.block) });

  private add(address: Address, x: number, y: number, role: Cube['role'], name: string | null, claimed: boolean): Person {
    const cube: Cube = { address, x, y, role, name: name && `${name}.bud`, empty: true, claimed };
    const one: Person = { cube, names: cube.name ? [cube.name] : [], purse: new Map(), stake: 0n, friends: [], sent: 0, got: 0, since: null, last: null, apps: new Map(), sites: [], went: [] };
    this.people.push(one); this.byAddress.set(address, one); this.byPlace.set(keyOf(x, y), one); if (cube.name) this.byName.set(cube.name, one); return one;
  }
  /** Everybody takes their place. */
  private settle() {
    const next = chance(20_260_901); const free = (x: number, y: number) => canTake({ x, y }) && !this.byPlace.has(keyOf(x, y)) && !this.blocked.has(keyOf(x, y));
    for (const { x, y } of TILES) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) this.blocked.add(keyOf(x + dx, y + dy));
    TEAM.forEach(({ x, y, role }, i) => this.add(hex(next), x, y, role, OURS[i] ?? null, true));
    const used = new Set(OURS); const nameOf = () => { for (let i = 0; i < 9; i++) { const a = NAMES[Math.floor(next() * NAMES.length)]; const kind = next(); const word = kind < 0.4 ? a : kind < 0.75 ? `${a}-${NAMES[Math.floor(next() * NAMES.length)]}` : `${a}${Math.floor(next() * 90) + 7}`; if (!used.has(word)) { used.add(word); return word; } } return null; };
    const come = (x: number, y: number, claimed: boolean) => { if (!free(x, y)) return; const role = next() < 0.055 ? 'validator' : 'person'; const named = role === 'validator' ? 0.8 : claimed ? 0.5 : 0.24; this.add(hex(next), x, y, role, next() < named ? nameOf() : null, claimed); };
    // Those who laid something with their cubes, and those who live along a street.
    SHAPES.forEach((shape, i) => { const turn = i * 2.1 + 0.6; const far = 46 + i * 9; const [x, y] = [Math.round(Math.cos(turn) * far * 1.3), Math.round(Math.sin(turn) * far * 0.8)]; shape.forEach((row, r) => [...row].forEach((one, c) => { if (one === '#') come(x + c, y - r, true); })); });
    for (let i = 0; i < 34; i++) { const turn = next() * 6.283; const far = 38 + next() * 150; let [x, y] = [Math.round(Math.cos(turn) * far * 1.3), Math.round(Math.sin(turn) * far * 0.8)]; let way = Math.floor(next() * 4); const long = 5 + Math.floor(next() * 22); for (let k = 0; k < long; k++) { if (next() < 0.86) come(x, y, true); if (next() < 0.22) way = (way + (next() < 0.5 ? 1 : 3)) % 4; x += [1, 0, -1, 0][way]; y += [0, 1, 0, -1][way]; } }
    for (const [x, y] of [[10_000, 435], [1453, 1923], [-777, 777], [2026, -12]]) come(x, y, true);
    // Hands for the goods, close to each other where they lie on a way.
    const hands = [...new Set(GOODS.flatMap((one) => one.hands))]; hands.forEach((name, i) => { let place = { x: 52 + (i % 6) * 7 + Math.floor(next() * 3), y: -24 - Math.floor(i / 6) * 6 - Math.floor(next() * 3) }; while (!free(place.x, place.y)) place = { x: place.x + 1, y: place.y }; used.add(name); this.add(hex(next), place.x, place.y, 'person', name, true); });
    while (this.people.length < PEOPLE) { const address = hex(next); const { x, y } = placeFor(address, (place) => free(place.x, place.y)); const role = next() < 0.055 ? 'validator' : 'person'; this.add(address, x, y, role, next() < 0.24 ? nameOf() : null, false); }
    const named = this.people.filter((one) => one.cube.name && !OURS.includes(one.cube.name.slice(0, -4)));
    SITES.forEach(([title, kind], i) => { const one = named[(i * 29 + 11) % named.length]; if (one.cube.name) one.sites.push({ name: one.cube.name, title, kind, owner: one.cube.address, at: this.from - (3 + i * 5) * DAY, url: null }); });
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
  private readonly developer = (app: string) => this.people[['garden', 'lum', 'lubo', 'dao'].indexOf(app) + 1];
  /** One transfer out of `next`, made at `at`: who has something gives a little of it to somebody they know, to an application, or to a stranger. */
  private draw(next: () => number, at: number, near = false): Transfer | null {
    const pick = () => Math.floor(next() ** 1.7 * this.people.length); let from = this.people[near ? Math.floor(next() * 420) : pick()]; if (!from.purse.size) from = this.people[Math.floor(next() * TEAM.length)];
    const roll = next(); const kind: Kind = roll < 0.6 ? 'send' : roll < 0.77 ? 'app' : roll < 0.85 ? 'nft' : roll < 0.91 ? 'swap' : roll < 0.94 ? 'stake' : roll < 0.97 ? 'name' : 'bridge'; const which = next(); const coin = kind === 'send' || kind === 'swap' || kind === 'bridge' ? COINS.find((one) => which < one.part) ?? COINS[0] : COINS[0];
    const app = kind === 'app' || kind === 'swap' ? (kind === 'swap' ? 'lum' : ['garden', 'garden', 'garden', 'lum', 'lubo', 'lubo', 'dao'][Math.floor(next() * 7)]) : null; const friend = from.friends[Math.floor(next() * from.friends.length)];
    const to = app ? this.developer(app) : kind === 'name' ? this.people[0] : kind === 'stake' ? from : this.people[friend !== undefined && next() < 0.7 ? friend : pick()]; if (kind !== 'stake' && (to === from || this.asleep.has(to.cube.address))) return null;
    const has = from.purse.get(coin.id) ?? 0n; const thing = kind === 'nft' ? this.things.find((one) => one.owner === from.cube.address && one.kind !== 'goods') : undefined; if (kind === 'nft' && !thing) return null;
    const part = kind === 'app' ? 0.0004 + next() * 0.002 : kind === 'name' ? 0.004 : kind === 'nft' ? 0 : 0.004 + next() ** 3 * 0.22; let amount = (has * BigInt(Math.floor(part * 1e6))) / 1_000_000n; if (coin.id === BUD && amount > 100_000n) amount = (amount / 10_000n) * 10_000n; if (kind !== 'nft' && amount < 1n) return null;
    if (kind === 'stake' && from.cube.role !== 'validator') return null; if (thing) thing.owner = to.cube.address; const block = this.height(at);
    return { hash: hex(next), block, at: START + block * SLOT, kind, from: from.cube.address, to: to.cube.address, token: coin.id, amount: amount.toString(), fee: String(1 + Math.floor(next() * 60)), app, nft: thing?.id ?? null, grade: 'triple' };
  }
  /** Those who opened a wallet and have nothing yet. */
  private readonly asleep = new Set<Address>();
  /** The first coins, and then what happened until now. */
  private trade() {
    const next = chance(45_261); const hands = new Set(GOODS.flatMap((one) => one.hands.map((name) => `${name}.bud`)));
    this.people.forEach((one, i) => {
      const ours = i < TEAM.length; if (!ours && next() < 0.13 && !(one.cube.name && hands.has(one.cube.name))) { this.asleep.add(one.cube.address); return; }
      const much = ours ? (i === 14 ? 21_000_000 : 180_000 + next() * 900_000) : Math.exp(3.2 + next() * 6.4); this.give(one, BUD, BigInt(Math.floor(much)) * 1_000_000n); if (one.cube.role === 'validator') { one.stake = BigInt(5000 + Math.floor(next() * 90) * 500) * 1_000_000n; }
      for (const coin of COINS.slice(1)) if (next() < (ours ? 0.5 : 0.13)) this.give(one, coin.id, BigInt(Math.floor((Math.exp(5 + next() * 6.4) / (coin.price ?? 1)) * 10 ** coin.decimals)));
      for (let k = 2 + Math.floor(next() * 7); k > 0; k--) one.friends.push(Math.floor(next() ** 1.4 * this.people.length));
    });
    const awake = this.people.filter((one) => !this.asleep.has(one.cube.address));
    for (let i = 0; i < 360; i++) { const one = awake[Math.floor(next() ** 1.3 * awake.length)]; this.things.push({ id: String(i + 1), title: TITLES[Math.floor(next() * TITLES.length)], tags: [TAGS[Math.floor(next() * TAGS.length)]], kind: next() < 0.62 ? 'post' : 'object', owner: one.cube.address, author: one.cube.address, at: this.from - Math.floor(next() ** 1.6 * 55 * DAY), object: hex(next), open: next() < 0.9, url: null }); }
    const times = Array.from({ length: PAST }, () => this.from - Math.floor(next() ** 2 * 58 * DAY) - SLOT).sort((a, b) => a - b); for (const at of times) { const one = this.draw(next, at); if (one) this.carry(one); }
    GOODS.forEach(({ title, tag, hands: way, arrived }, i) => {
      const who = way.map((name) => this.byName.get(`${name}.bud`)).flatMap((one) => (one ? [one] : [])); let at = this.from - (9 + i * 4) * DAY; const id = String(900 + i); const last = arrived ? who.length : Math.max(2, who.length - 1); const steps: Step[] = [];
      const nft: Nft = { id, title, tags: [tag], kind: 'goods', owner: who[last - 1].cube.address, author: who[0].cube.address, at, object: hex(next), open: true, url: null };
      who.slice(0, last).forEach((one, k) => { const block = this.height(at); const hash = hex(next); steps.push({ from: k ? who[k - 1].cube.address : null, to: one.cube.address, at: START + block * SLOT, block, hash }); if (k) this.carry({ hash, block, at: START + block * SLOT, kind: 'nft', from: who[k - 1].cube.address, to: one.cube.address, token: BUD, amount: '0', fee: '3', app: null, nft: id, grade: 'triple' }); at += (0.7 + next() * 2.2) * DAY; });
      this.things.push(nft); this.goods.push({ nft, steps, arrived });
    });
    this.all.sort(byTime); this.things.sort(byTime); for (const one of this.people) { one.went.sort(byTime); this.weigh(one); }
  }
  private weigh(one: Person) { one.cube.empty = one.stake <= 0n && ![...one.purse.values()].some((amount) => amount > 0n) && !this.things.some((thing) => thing.owner === one.cube.address); }

  /** By address, by name, or by the place it stands on. */
  private find(who: string): Person | undefined { const { address, name, place, plain } = readAsked(who); if (address) return this.byAddress.get(address); if (place) return this.byPlace.get(keyOf(place.x, place.y)); return this.byName.get(name ?? `${plain}.bud`); }
  async status(): Promise<Status> { const block = this.height(); return { network: 'example', chain: 45_261, example: true, block, final: block - 4, at: START + block * SLOT, slot: SLOT, wallets: this.people.length, validators: this.people.filter((one) => one.cube.role === 'validator').length, transfers: this.all.length }; }
  async land(box: Box): Promise<Land> {
    const cubes: Cube[] = []; for (const { cube } of this.people) if (inside(cube, box)) cubes.push(cube);
    return { cubes, tiles: TILES.filter(({ x, y }) => x + 1 >= box.left && x <= box.right && y + 1 >= box.low && y <= box.high) };
  }
  async networks(): Promise<Network[]> { return NETWORKS.map((one, i) => ({ ...one, height: Math.floor((this.now() - Date.UTC(2020, 0, 1)) / [3000, 60_000, 2000, 4000, 600_000, 12_000, 400, 6000, 250][i]) })); }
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
    const most = this.people.map((one) => ({ who: one.cube, has: one.purse.get(found.id) ?? 0n, went: one.went })).filter((one) => one.has > 0n).sort((a, b) => (b.has > a.has ? 1 : b.has < a.has ? -1 : 0)).slice(0, 72); const place = new Map(most.map((one, i) => [one.who.address, i])); const ties = new Map<string, number>();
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
    const went = this.all.filter((one) => one.nft === id).sort((a, b) => a.at - b.at); const block = this.height(nft.at); const steps: Step[] = [{ from: null, to: nft.author, at: nft.at, block, hash: nft.object }, ...went.filter((one) => one.at >= nft.at).map(({ from, to, at, block: made, hash }) => ({ from, to, at, block: made, hash }))]; return this.wayOf({ nft, steps, arrived: true });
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
    if (plain === 'nft' || plain.length > 2) for (const nft of (await this.nfts({ words: plain === 'nft' ? undefined : words })).list.slice(0, 12)) out.push({ kind: 'nft', nft });
    if (/^[0-9a-f]{6,63}$/.test(plain.replace(/^0x/, ''))) for (const one of this.people) if (one.cube.address.startsWith(plain.replace(/^0x/, ''))) out.push({ kind: 'wallet', who: one.cube });
    if (block !== null && block <= this.height()) out.push({ kind: 'block', block, at: START + block * SLOT }); return out;
  }
  async take({ address, x, y }: Claim): Promise<Taken> {
    if (!canTake({ x, y })) return { ok: false, why: 'land' }; const there = this.byPlace.get(keyOf(x, y)); if ((there && there.cube.address !== address) || this.blocked.has(keyOf(x, y))) return { ok: false, why: 'taken' };
    const had = this.byAddress.get(address); if (had) { this.byPlace.delete(keyOf(had.cube.x, had.cube.y)); had.cube = { ...had.cube, x, y, claimed: true }; this.byPlace.set(keyOf(x, y), had); return { ok: true, cube: had.cube }; }
    const one = this.add(address, x, y, 'person', null, true); this.asleep.add(address); return { ok: true, cube: one.cube };
  }
  /** A new block every three seconds, the same one for everybody who looks. */
  watch(tell: (live: Live) => void): () => void {
    this.watchers.add(tell); this.timer ??= setInterval(() => this.tick(), 500);
    return () => { this.watchers.delete(tell); if (!this.watchers.size && this.timer) { clearInterval(this.timer); this.timer = null; } };
  }
  private tick() { const height = this.height(); if (height <= this.told) return; this.told = height; const live = this.make(height); for (const tell of this.watchers) tell(live); }
  /** What a block has in it comes from its number alone. */
  private make(height: number): Live {
    const next = chance(height * 7919 + 3); const at = START + height * SLOT; const transfers: Transfer[] = [];
    for (let i = Math.floor(next() * 3.4); i > 0; i--) { const one = this.draw(next, at, true); if (!one) continue; this.carry(one, true); transfers.push({ ...one, grade: 'block' }); for (const who of [one.from, one.to]) { const person = this.byAddress.get(who); if (person?.cube.empty) this.weigh(person); } }
    return { block: height, at, producer: this.maker(height), transfers };
  }
}
export const NONE = NOBODY;
