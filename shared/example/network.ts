/**
 * The example wallets. They stand on the land beside those of the network, so
 * that whoever comes sees what a wallet is: their people, names, numbers and
 * pictures are made up, and each of them says so. They are the same for
 * everybody, they keep their own books, so that what one of them holds is what
 * it was given less what it gave, and they are on no chain: nothing of theirs
 * is counted with the network's own, and nobody can send them anything.
 */
import { calledOf, readAsked } from '../asked.ts';
import { chance } from '../chance.ts';
import { Books, byTime, type Person } from '../books.ts';
import { BUD, whole } from '../amounts.ts';
import { canTake, keyOf, placeFor, TEAM } from '../land.ts';
import type { Address, App, Block, Cube, Grade, Nft, Status, Step, Token, Transfer } from '../types.ts';
import { GOODS, PEOPLE, PICTURES, WENT } from './words.ts';

const HOUR = 3_600_000; const DAY = 24 * HOUR; const SLOT = 3000; const START = Date.UTC(2026, 8, 1); /** How many wallets there are altogether, and how much went on between those without a name. */ const ALL = 112; const PAST = 130;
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
/** An NFT of theirs has a number no NFT of the chain can have. */
const numbered = (n: number) => `e${n}`;

export class Example extends Books {
  /** There is none. */ readonly chain = null;
  private readonly now: () => number; private readonly from: number;
  constructor(now: () => number = Date.now) { super(); this.now = now; this.from = Math.floor(now() / HOUR) * HOUR; this.settle(); this.trade(); }
  /** The block that was made last. */
  private height(at = this.now()) { return Math.max(1, Math.floor((at - START) / SLOT)); }
  protected gradeOf(block: number): Grade { const age = this.height() - block; return age < 4 ? 'block' : age < 20 ? 'final' : age < 140 ? 'dual' : 'triple'; }
  protected worth(token: string, amount: bigint) { const coin = COINS.find(({ id }) => id === token); return coin ? whole(amount.toString(), coin.decimals) * (coin.price ?? 0) : 0; }

  private add(address: Address, x: number, y: number, role: Cube['role'], name: string | null, claimed: boolean): Person { return this.stands({ address, x, y, role, name: name && `${name}.example`, empty: true, claimed, example: true }); }
  /** Whoever writes `beyza.bud` means Beyza as long as nobody on the chain is called so. */
  protected find(who: string): Person | undefined { const { address, place, plain } = readAsked(who); return address || place ? super.find(who) : this.byName.get(`${calledOf(plain)}.example`); }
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

  private carry(one: Transfer): void {
    const from = this.byAddress.get(one.from); const to = this.byAddress.get(one.to); const amount = BigInt(one.amount); const fee = BigInt(one.fee);
    if (from) { if (one.kind === 'stake') { from.stake += amount; this.give(from, BUD, -amount); } else this.give(from, one.token, -amount); this.give(from, BUD, -fee); } if (to && one.kind !== 'stake') this.give(to, one.token, amount); this.note(one, false);
  }
  private readonly named = (name: string): Person => { const one = this.byName.get(`${name}.example`); if (!one) throw new Error(`Nobody is called ${name}.`); return one; };
  private readonly known = (one: Person) => one.cube.name !== null;
  /** One transfer out of `next`, made at `at`: somebody without a name gives a little of what they have to somebody else. What has a name stays as it is written. */
  private draw(next: () => number, at: number): Transfer | null {
    const some = this.people.filter((one) => !this.known(one) && one.purse.size); const others = this.people.filter((one) => !this.known(one) && !this.asleep.has(one.cube.address));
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
    PICTURES.forEach(({ title, tags, hands }, i) => { const id = numbered(i + 1); const steps = pass(hands, id, this.from - (30 - i * 4) * DAY); this.things.push({ id, title, tags: [...tags], kind: 'object', owner: steps[steps.length - 1].to, author: steps[0].to, at: steps[0].at, object: hex(next), open: true, url: null, example: true }); });
    GOODS.forEach(({ title, tag, hands, arrived }, i) => { const id = numbered(900 + i); const steps = pass(hands, id, this.from - 12 * DAY); const nft: Nft = { id, title, tags: [tag], kind: 'goods', owner: steps[steps.length - 1].to, author: steps[0].to, at: steps[0].at, object: hex(next), open: true, url: null, example: true }; this.things.push(nft); this.goods.push({ nft, steps, arrived }); });
    this.all.sort(byTime); this.things.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1))); for (const one of this.people) { one.went.sort(byTime); this.weigh(one); }
  }
  private weigh(one: Person) { one.cube.empty = one.stake <= 0n && ![...one.purse.values()].some((amount) => amount > 0n) && !this.things.some((thing) => thing.owner === one.cube.address); }

  async status(): Promise<Status> { const block = this.height(); return { network: 'example', chain: '', month: null, block, final: block - 4, at: START + block * SLOT, slot: SLOT, wallets: this.people.length, validators: this.people.filter((one) => one.cube.role === 'validator').length, transfers: this.all.length }; }
  /** What they hold. None of it is on the network but BUD, and of that one only its name. */
  async tokens(): Promise<Token[]> {
    return COINS.map(({ id, name, network, consensus, decimals, price, week }) => { let supply = 0n; let holders = 0; for (const one of this.people) { const has = one.purse.get(id) ?? 0n; if (has > 0n) { supply += has; holders += 1; } if (id === BUD) supply += one.stake; } return { id, symbol: id, name, network, consensus, decimals, supply: supply.toString(), holders, price, week, example: true }; });
  }
  async apps(): Promise<App[]> {
    return APPS.map((app) => { let uses = 0; let people = 0; for (const one of this.people) { const had = one.apps.get(app.id); if (had) { uses += had.uses; people += 1; } } return { ...app, developer: null, uses, people }; }).sort((a, b) => b.uses - a.uses);
  }
  protected born(nft: Nft): Step { return { ...super.born(nft), block: this.height(nft.at) }; }
  /** They are in no block. */
  async block(): Promise<Block | null> { return null; }
}
