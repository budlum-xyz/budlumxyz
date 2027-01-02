/**
 * The land as the page shows it: what is on the network, and beside it the
 * example wallets. Whether something is an example is said by the wallet and
 * not by the network: each of them carries it. They give way to whoever takes
 * their cube, and nothing of theirs is counted, listed or told with what really
 * happens. As long as nobody knows yet whether a network answers, only what is
 * asked of it waits; a token does not wait long, for an example has one too.
 */
import type { Example } from '../../../shared/example/network.ts';
import { readAsked } from '../../../shared/asked.ts';
import { BUD } from '../../../shared/amounts.ts';
import { HOME, inside, keyOf, TEAM } from '../../../shared/land.ts';
import type { Address, App, Box, Claim, Cube, Found, Land, Live, Nft, Page, Source, Status, Token } from '../../../shared/types.ts';
import { GARDEN } from '../pictures.ts';

const NONE = { list: [], next: null, total: 0 }; /** The pages of an example begin with this. */ const MADE = 'e '; /** So long a token waits for the network that is looked for. */ const SOON = 900;
const GONE: Status = { network: '', chain: '', month: null, block: 0, final: 0, at: 0, slot: 0, wallets: 0, validators: 0, transfers: 0 };

export class Both implements Source {
  readonly chain: string | null;
  /** The network; `null` where none answers, and `undefined` while that is not known. */ readonly real: Source | null | undefined; private readonly comes: Promise<Source | null>; private readonly made: Example;
  /** The team's own wallets, in the order their cubes stand in, where they have been named. */ private readonly team: ReadonlyMap<Address, number>;
  /** Example wallets on whose cube somebody real stands. */ private readonly gone = new Set<Address>();
  constructor(made: Example, real: Source | null | Promise<Source | null>, team: readonly Address[] = []) { this.made = made; this.comes = Promise.resolve(real); this.real = real instanceof Promise ? undefined : real; this.chain = this.real?.chain ?? null; this.team = new Map(team.slice(0, TEAM.length).map((one, i) => [one, i])); }

  /** Of the network: what it says, or nothing where there is none. As long as one is looked for it waits. */
  private async ask<T>(ask: (real: Source) => Promise<T>, none: T): Promise<T> { const real = await this.comes; return real ? ask(real) : none; }
  /** Who tells of a token: the network, as soon as it is there. Nobody stands before an empty page until it is known that there is none. */
  private soon(): Promise<Source | null> { return this.real === undefined ? Promise.race([this.comes, new Promise<null>((late) => { setTimeout(() => late(null), SOON); })]) : this.comes; }
  /** Whether an example is meant. A name belongs to whoever has it on the network, if anybody has. */
  private async isMade(who: string): Promise<boolean> {
    if (!this.made.knows(who)) return false; if (/\.example$/i.test(who.trim())) return true; const [cube] = await this.made.cubes([(await this.made.wallet(who))?.cube.address ?? '']); if (!cube || this.gone.has(cube.address)) return false; const { address, place } = readAsked(who); if (address) return true; const { real } = this; if (!real) return true;
    try { return (await real.wallet(who)) === null; } catch { /** It does not answer now: the example is there all the same, but where it stands somebody else may. */ return !place; }
  }
  /** One of the team's stands on its cube of the first screen, wherever the chain has it. */
  private readonly ours = (cube: Cube): Cube => { const at = TEAM[this.team.get(cube.address) ?? -1]; return at ? { ...cube, x: at.x, y: at.y, claimed: true } : cube; };

  status = () => this.ask((real) => real.status(), GONE);
  async land(box: Box): Promise<Land> {
    const [made, real] = await Promise.all([this.made.land(box), this.real ? this.real.land(box) : { cubes: [], tiles: [] }]); const own = new Set<number>(); const cubes: Cube[] = [];
    if (this.real && this.team.size && box.left <= HOME.right && box.right >= HOME.left && box.low <= HOME.high && box.high >= HOME.low) cubes.push(...(await this.real.cubes([...this.team.keys()])).map(this.ours).filter((one) => inside(one, box)));
    for (const cube of real.cubes) if (cube.address && !this.team.has(cube.address)) cubes.push(cube); for (const { x, y } of cubes) own.add(keyOf(x, y)); for (const { x, y } of real.tiles) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) own.add(keyOf(x + dx, y + dy));
    for (const cube of made.cubes) { if (own.has(keyOf(cube.x, cube.y))) this.gone.add(cube.address); else { this.gone.delete(cube.address); cubes.push(cube); } } return { cubes, tiles: real.tiles };
  }
  async wallet(who: string) {
    const { place } = readAsked(who); const ours = place && [...this.team].find(([, i]) => TEAM[i]?.x === place.x && TEAM[i]?.y === place.y)?.[0]; if (await this.isMade(ours ?? who)) return this.made.wallet(who);
    const had = await this.ask((real) => real.wallet(ours ?? who), null); return had && { ...had, cube: this.ours(had.cube) };
  }
  async cubes(who: readonly Address[]): Promise<Cube[]> { const made = await this.made.cubes(who); const rest = who.filter((one) => !made.some(({ address }) => address === one)); return rest.length ? [...made, ...(await this.ask((real) => real.cubes(rest), [])).map(this.ours)] : made; }
  /** Without anybody named, what goes on in the network: nothing of an example is among it. */
  async transfers(ask: { who?: string; other?: string; token?: string; before?: string }) { return ask.who && await this.isMade(ask.who) ? this.made.transfers(ask) : this.ask((real) => real.transfers(ask), NONE); }
  async ties(who: string) { return await this.isMade(who) ? this.made.ties(who) : (await this.ask((real) => real.ties(who), [])).map((tie) => ({ ...tie, who: this.ours(tie.who) })); }
  /** What is on the network, and behind it what only example wallets have: each of these says so. */
  async tokens(): Promise<Token[]> { const real = await (await this.soon())?.tokens() ?? []; return [...real, ...(await this.made.tokens()).filter((one) => !real.some(({ id }) => id === one.id))]; }
  /** Who holds it on the network. What is not there is held by the example wallets, and says that it is an example. */
  async holders(token: string) { const real = await this.soon(); const had = real && await real.holders(token); return had || (real && token.toUpperCase() === BUD) ? had : this.made.holders(token); }
  async nfts(ask: { owner?: string; words?: string; before?: string }): Promise<Page<Nft>> {
    if (ask.owner) return await this.isMade(ask.owner) ? this.made.nfts(ask) : this.ask((real) => real.nfts(ask), NONE);
    // First those of the chain, and behind the last of them those of the examples.
    const made = async (before?: string) => { const { list, next } = await this.made.nfts({ ...ask, before }); return { list, next: next && `${MADE}${next}` }; }; if (ask.before?.startsWith(MADE)) return { ...await made(ask.before.slice(MADE.length)), total: null };
    const real = await this.ask((one) => one.nfts(ask), NONE); if (real.next) return { ...real, total: null }; const rest = await made(); return { list: [...real.list, ...rest.list], next: rest.next, total: null };
  }
  async way(nft: string) { return await this.made.way(nft) ?? this.ask((real) => real.way(nft), null); }
  async ways() { return [...await this.ask((real) => real.ways(), []), ...await this.made.ways()]; }
  /** Garden is there whether the chain counts its uses or not. Whoever registers another one under that name is not it: ours comes first. */
  async apps(): Promise<App[]> { const real = await this.ask((one) => one.apps(), []); const [made] = await this.made.apps(); return real.some(({ id }) => id === GARDEN.id) || !made ? real : [{ ...made, uses: 0, people: 0 }, ...real]; }
  async search(words: string): Promise<Found[]> {
    const real = await this.ask((one) => one.search(words), []).catch(() => [] as Found[]); const made = (await this.made.search(words)).filter((one) => one.kind !== 'app' && !(one.kind === 'wallet' && this.gone.has(one.who.address)) && !(one.kind === 'token' && this.real && (one.token.id === BUD || real.some((had) => had.kind === 'token' && had.token.id === one.token.id)))); const place = real.find((one) => one.kind === 'place') ?? made.find((one) => one.kind === 'place');
    if (place?.kind === 'place') { const who = await this.wallet(words).catch(() => null); return [{ ...place, who: who?.cube ?? null }]; } const garden = (await this.apps().catch(() => [] as App[])).filter((app) => app.id === GARDEN.id && !real.some((one) => one.kind === 'app' && one.app.id === app.id) && readAsked(words).plain !== '' && readAsked(app.name).plain.includes(readAsked(words).plain));
    return [...garden.map((app): Found => ({ kind: 'app', app })), ...real.map((one): Found => (one.kind === 'wallet' ? { ...one, who: this.ours(one.who) } : one)), ...made];
  }
  block = (height: number) => this.ask((real) => real.block(height), null);
  async transfer(hash: string) { return await this.made.transfer(hash) ?? this.ask((real) => real.transfer(hash), null); }
  take = (claim: Claim) => this.ask((real) => real.take(claim), { ok: false as const, why: 'away' as const });
  watch(tell: (live: Live) => void): () => void { return this.real?.watch(tell) ?? (() => undefined); }
}
