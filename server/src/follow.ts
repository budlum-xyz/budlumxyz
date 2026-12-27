/**
 * Goes after the chain, block by block, and writes down what happened. When
 * the node takes blocks back, they are taken back here as well. What a block
 * does not say (what is in a wallet, its name, who owns an NFT) is asked for
 * those it touched.
 */
import { createHash } from 'node:crypto';
import { plainOf } from '../../shared/asked.ts';
import { BUD } from '../../shared/amounts.ts';
import { canTake, placeFor } from '../../shared/land.ts';
import { GRADES, type Category, type Grade, type Kind, type Live, type Place } from '../../shared/types.ts';
import { bare, NOBODY, NodeError, numberOf, type RawApp, type RawBlock, type RawName, type RawNft, type RawReceipt, type RawSite, type RawStatus, type RawTransaction, type RawValidators, type Rpc } from './rpc.ts';
import { type Store, WENT, wentOf, type WentRow } from './store.ts';

/** Milliseconds from block to block. */
export const SLOT = 3000;
/** So many blocks are read at once while there is something to catch up with. */
const AT_ONCE = 24;
/** Blocks that were told to nobody because they are long past. */
const NEWS = 12;
/** How far back a transfer is still asked whether more consensuses confirmed it, and how many are asked in one turn. */
const OPEN = 1200; const OPEN_AT_ONCE = 40;
/** What changes without a block saying so is read again after so many turns. */
const SELDOM = 20;

/** The first word of a transaction's type, and what it is for whoever reads. */
const KINDS: readonly [RegExp, Kind][] = [
  [/^Transfer$/, 'send'], [/^(Un)?stake$|^(Un|Re)?delegate$|^WithdrawDelegation$|^SetValidatorCommission$|^Role(Bond|Unbond|Withdraw)$|^AiOperator|^Validator$|^RegisterConsensusKeys$|^RegisterHcle$|^Lane$/i, 'stake'], [/^ClaimRewards$/, 'reward'],
  [/^Bns/, 'name'], [/^Nft|^Vault$/, 'nft'], [/^Bridge|^UniversalRelay$|^RelayerResult$|^RelayCrossDomainMessage$|^CrossDomainMessage$|^ExternalDomain$/, 'bridge'], [/^ContractCall$|^Budlumxyz|^Ai|^Pollen/, 'app'],
];
export const kindOf = (type: string): Kind => { const word = /^[A-Za-z]+/.exec(type)?.[0] ?? ''; return KINDS.find(([form]) => form.test(word))?.[1] ?? 'other'; };
const CATEGORIES: Record<string, Category> = { SocialFi: 'social', DeFi: 'defi', Storage: 'storage', Gaming: 'games', Infrastructure: 'infra' };
export function gradeOf(receipt: RawReceipt): Grade { const said = `${receipt?.grade ?? ''} ${receipt?.finality ?? ''}`.toLowerCase(); return /triple/.test(said) ? 'triple' : /dual/.test(said) ? 'dual' : /final/.test(said) ? 'final' : 'block'; }
const higher = (a: Grade, b: Grade) => GRADES.indexOf(a) > GRADES.indexOf(b);
/** Only pages of the open web are linked to, and nothing that could run in the page. */
export function linkOf(said: unknown): string | null { if (typeof said !== 'string' || said.length > 400) return null; try { const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(said) ? said : `https://${said}`); return url.protocol === 'https:' && url.hostname.includes('.') && !url.username ? url.href : null; } catch { return null; } }
const textOf = (said: unknown, most: number) => (typeof said === 'string' ? said.replace(/[\p{C}\u2028\u2029]/gu, '').trim().slice(0, most) : '');

type Went = { hash: string; from: string; to: string; amount: bigint; fee: bigint; at: number; kind: Kind; word: string };
type Read = { height: number; hash: string; parent: string; producer: string | null; at: number; went: Went[] };
function readBlock(raw: RawBlock, seen: number): Read {
  const height = Number(numberOf(raw.number)); const hash = bare(raw.hash); const parent = bare(raw.parentHash); if (!hash || !parent) throw new NodeError(`block ${height} has no hash`, false);
  // A chain of one's own may begin at the year 0; then the moment it was seen is nearer to the truth.
  const said = Number(numberOf(raw.timestamp)); const at = said > 1_500_000_000_000 ? said : seen; const producer = bare(raw.producer);
  const went = (raw.transactions ?? []).flatMap((one: RawTransaction): Went[] => {
    const [own, from, to] = [bare(one.hash), bare(one.from), bare(one.to)]; if (!own || !from || !to || (from === NOBODY && to === NOBODY)) return []; const kind = kindOf(one.type); const when = Number(numberOf(one.timestamp));
    return [{ hash: own, from, to: to === NOBODY ? from : to, amount: numberOf(one.amount), fee: numberOf(one.fee), at: said > 1_500_000_000_000 ? at : when > 1_500_000_000_000 ? when : at, kind, word: /^[A-Za-z]+/.exec(one.type)?.[0] ?? '' }];
  });
  return { height, hash, parent, producer: producer === NOBODY ? null : producer, at, went };
}

export class Follower {
  private readonly store: Store; private readonly rpc: Rpc; private readonly say: (text: string) => void; private readonly watchers = new Set<(live: Live) => void>(); private timer: NodeJS.Timeout | null = null; private stopped = false; private turns = 0; private waits = 0;
  /** What the node said last. */ status: RawStatus | null = null; /** When it last answered. */ heard = 0;
  private readonly first: readonly string[]; private readonly chain: number | null;
  constructor(store: Store, rpc: Rpc, { first = [], chain = null, say = () => undefined }: { first?: readonly string[]; chain?: number | null; say?: (text: string) => void } = {}) { this.store = store; this.rpc = rpc; this.first = first; this.chain = chain; this.say = say; }

  watch(tell: (live: Live) => void): () => void { this.watchers.add(tell); return () => { this.watchers.delete(tell); }; }
  /** Goes on until it is stopped. Where the node does not answer it waits a little longer each time. */
  start(lost: (error: WrongChain) => void): void {
    const go = async () => {
      let wait = SLOT / 2;
      try { const more = await this.turn(); this.waits = 0; if (more) wait = 0; } catch (error) {
        if (error instanceof WrongChain) { this.stop(); lost(error); return; }
        this.waits = Math.min(this.waits + 1, 6); wait = 500 * 2 ** this.waits; this.say(error instanceof Error ? error.message : String(error));
      }
      if (!this.stopped) this.timer = setTimeout(() => { void go(); }, wait);
    };
    void go();
  }
  stop(): void { this.stopped = true; if (this.timer) clearTimeout(this.timer); this.watchers.clear(); }
  /** The block that was read last. */
  get height(): number { return this.store.one<{ height: number }>('SELECT height FROM blocks ORDER BY height DESC LIMIT 1')?.height ?? -1; }

  /** One round. Whether there is more to catch up with. */
  async turn(): Promise<boolean> {
    const { store, rpc } = this; const status = await rpc.ask<RawStatus>('bud_getStatus'); const chain = Number(numberOf(status.chainId)); const head = Number(numberOf(status.blockNumber)); const settled = Number(numberOf(status.finalizedHeight ?? 0));
    if (this.chain !== null && chain !== this.chain) throw new WrongChain(`the node is on chain ${chain}, not on ${this.chain}`); const had = store.note('chain'); if (had !== null && had !== String(chain)) throw new WrongChain(`what is kept here is of chain ${had}, the node is on ${chain}`); if (had === null) store.write('chain', String(chain));
    this.status = { blockNumber: head, finalizedHeight: settled, chainId: chain }; this.heard = Date.now(); const last = this.height; if (last < 0) this.begin();
    // The node has fewer blocks than there are here, or it has rested a while: it may have changed its mind.
    if (last > head || (last === head && this.turns % SELDOM === SELDOM - 1)) await this.back(head, last);
    const to = Math.min(head, last + AT_ONCE); if (to > last) {
      const now = Date.now(); const raw = await Promise.all(Array.from({ length: to - last }, (_, i) => rpc.ask<RawBlock | null>('bud_getBlockByNumber', last + 1 + i))); let before = last >= 0 ? store.one<{ hash: string }>('SELECT hash FROM blocks WHERE height = ?', last)?.hash ?? null : null;
      const touched = new Set<string>(); const named = new Set<string>(); let things = false; let roles = false; const news: Live[] = [];
      for (const [i, one] of raw.entries()) {
        if (!one) break; const read = readBlock(one, now - (head - last - 1 - i) * SLOT);
        if (before !== null && read.parent !== before) { if (i === 0) { await this.back(head, last); return true; } break; } before = read.hash;
        for (const who of store.whole(() => this.write(read))) named.add(who); for (const who of [read.producer, ...read.went.flatMap(({ from, to: other }) => [from, other])]) if (who && who !== NOBODY) touched.add(who);
        for (const went of read.went) { if (went.kind === 'name') named.add(went.from).add(went.to); if (went.kind === 'nft') things = true; if (went.kind === 'stake' || /^Budlumxyz/.test(went.word)) roles = true; }
        if (head - read.height < NEWS) news.push({ block: read.height, at: read.at, producer: read.producer, transfers: store.all<WentRow>(`SELECT ${WENT} FROM transfers t WHERE t.block = ? ORDER BY t.id`, read.height).map(wentOf) });
      }
      await this.weigh([...touched]); await this.call([...named]); if (things) await this.show();
      // Whoever became a validator or registered an application is seen with the block in which it happened.
      const newest = news.at(-1); if (roles && newest && this.turns > 0) newest.turned = await this.seldom(); for (const live of news) for (const tell of this.watchers) tell(live);
    }
    const caught = this.height >= head; if (this.turns === 0 || (caught && this.turns % SELDOM === 0)) { const turned = await this.seldom(); const newest = this.turns > 0 && turned.length ? store.one<{ height: number; at: number }>('SELECT height, at FROM blocks ORDER BY height DESC LIMIT 1') : null; if (newest) for (const tell of this.watchers) tell({ block: newest.height, at: newest.at, producer: null, transfers: [], turned }); } if (caught || this.turns % 8 === 0) await this.confirm(settled); this.turns += 1; return !caught;
  }

  /** Back to the last block that the node has as well: what came after it never happened. */
  private async back(head: number, last: number): Promise<void> {
    const { store, rpc } = this; let at = Math.min(last, head); const own = (height: number) => store.one<{ hash: string }>('SELECT hash FROM blocks WHERE height = ?', height)?.hash;
    for (; at >= 0; at -= 1) { const one = await rpc.ask<RawBlock | null>('bud_getBlockByNumber', at); if (one && bare(one.hash) === own(at)) break; if (last - at > 5000) throw new WrongChain('the node has another history than what is kept here'); }
    if (at < 0) throw new WrongChain('the node has another first block than what is kept here'); if (at === last) return; this.say(`${last - at} blocks were taken back, from ${at + 1} on`);
    const hit = store.all<{ who: string }>('SELECT sender AS who FROM transfers WHERE block > ? UNION SELECT receiver FROM transfers WHERE block > ? UNION SELECT producer FROM blocks WHERE height > ? AND producer IS NOT NULL', at, at, at).map((one) => one.who);
    store.whole(() => { store.run('DELETE FROM steps WHERE block > ? AND place > 0', at); store.run('DELETE FROM transfers WHERE block > ?', at); store.run('DELETE FROM blocks WHERE height > ?', at); }); await this.weigh(hit); await this.call(hit); await this.show(true);
  }
  /** Those the first block gave something to are there from the beginning. */
  private begin(): void { this.store.whole(() => { for (const one of this.first) if (one !== NOBODY) this.store.meet(one); }); }

  /** A block and what is in it. Gives back who was seen for the first time. */
  private write({ height, hash, parent, producer, at, went }: Read): string[] {
    const { store } = this; const fresh: string[] = []; const meet = (who: string | null) => { if (who && who !== NOBODY && store.meet(who)) fresh.push(who); }; store.run('INSERT INTO blocks (height, hash, parent, at, producer) VALUES (?, ?, ?, ?, ?)', height, hash, parent, at, producer); meet(producer);
    for (const one of went) {
      meet(one.from); meet(one.to); const app = one.kind === 'app' || one.kind === 'send' ? store.one<{ id: string }>('SELECT id FROM apps WHERE developer = ? ORDER BY id LIMIT 1', one.to)?.id ?? null : null; const kind: Kind = app ? 'app' : one.kind;
      store.run('INSERT OR IGNORE INTO transfers (hash, block, at, kind, sender, receiver, token, amount, fee, app) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', one.hash, height, one.at, kind, one.from, one.to, BUD, one.amount, one.fee, app);
    } return fresh;
  }
  /** What is in these wallets now. */
  private async weigh(who: readonly string[]): Promise<void> { const { store, rpc } = this; const has = await Promise.all(who.map(async (one) => [one, numberOf(await rpc.ask<string>('bud_getBalance', one))] as const)); store.whole(() => { for (const [one, amount] of has) store.run('UPDATE wallets SET balance = ? WHERE address = ?', amount, one); }); }
  /** Their names, and whether a site stands under one. */
  private async call(who: readonly string[]): Promise<void> {
    const { store, rpc } = this; const now = Date.now();
    const said = await Promise.all(who.map(async (address) => { const [first, all] = await Promise.all([rpc.ask<string | null>('bud_bnsReverseResolve', address), rpc.ask<RawName[] | { names?: RawName[] } | null>('bud_bnsListNamesByOwner', address)]); const list = (Array.isArray(all) ? all : all?.names ?? []).filter((one) => !one.is_expired).map((one) => plainOf(one.name)).filter((one) => /^[a-z0-9.-]{1,80}\.bud$/.test(one)); const sites = new Set<string>(); for (const name of list.slice(0, 20)) { const full = await rpc.ask<RawSite>('bud_bnsResolveFull', name); if (full?.content && !full.is_expired) sites.add(name); } return { address, name: first ? plainOf(first) : list[0] ?? null, list, sites }; }));
    store.whole(() => { for (const { address, name, list, sites } of said) { store.run('UPDATE wallets SET name = ? WHERE address = ?', name, address); store.run('DELETE FROM names WHERE address = ?', address); for (const one of list) store.run('INSERT INTO names (name, address, site, at) VALUES (?, ?, ?, ?) ON CONFLICT (name) DO UPDATE SET address = excluded.address, site = excluded.site', one, address, sites.has(one) ? 1 : 0, now); } });
  }

  /** NFTs: the new ones, and for those that changed hands, from whom to whom. The chain says who sent one and not which, so the owner before and after tell it. */
  private async show(all = false): Promise<void> {
    const { store, rpc } = this; const feed = await rpc.ask<RawNft[] | null>('bud_socialGetFeed', 100) ?? []; const found = new Map(feed.map((one) => [Number(one.id), one])); const last = store.one<{ id: number | null }>('SELECT max(id) AS id FROM nfts')?.id ?? 0; const least = Math.min(...found.keys(), Infinity);
    const missing = Number.isFinite(least) ? Array.from({ length: Math.max(0, Math.min(least - 1 - last, 2000)) }, (_, i) => last + 1 + i) : []; const from = Number(store.note('things') ?? '-1');
    const moved = store.all<{ id: number }>(all ? 'SELECT id FROM nfts WHERE gone = 0' : `SELECT DISTINCT n.id FROM nfts n JOIN transfers t ON t.sender = n.owner WHERE t.kind = 'nft' AND t.block > ${Number.isInteger(from) ? from : -1} AND n.gone = 0`).map((one) => one.id).filter((id) => !found.has(id)); const gone: number[] = [];
    await Promise.all([...missing, ...moved].map(async (id) => { const one = await rpc.ask<RawNft | null>('bud_socialGetPost', id); if (one) found.set(id, one); else gone.push(id); }));
    store.whole(() => {
      for (const [id, one] of [...found].sort(([a], [b]) => a - b)) {
        const owner = bare(one.owner); const object = bare(one.object); if (!owner || !object || !Number.isSafeInteger(id)) continue; store.meet(owner); const had = store.one<{ owner: string }>('SELECT owner FROM nfts WHERE id = ?', id);
        if (!had) {
          const born = store.one<{ hash: string; block: number; at: number; id: number }>(`SELECT id, hash, block, at FROM transfers WHERE kind = 'nft' AND sender = ? AND nft IS NULL ORDER BY id LIMIT 1`, owner); const title = textOf(one.bud?.name, 80) || `NFT ${id}`; const tags = (Array.isArray(one.bud?.tags) ? one.bud.tags : []).map((tag) => textOf(tag, 24)).filter(Boolean).slice(0, 6); const at = born?.at ?? Date.now();
          store.run('INSERT INTO nfts (id, title, plain, tags, owner, author, at, object, open) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', id, title, plainOf(`${title} ${tags.join(' ')}`), JSON.stringify(tags), owner, owner, at, object, /public|open/i.test(one.visibility) ? 1 : 0); store.run('INSERT INTO steps (nft, place, sender, receiver, at, block, hash) VALUES (?, 0, NULL, ?, ?, ?, ?)', id, owner, at, born?.block ?? this.height, born?.hash ?? object); if (born) store.run('UPDATE transfers SET nft = ? WHERE id = ?', String(id), born.id); continue;
        }
        if (had.owner === owner) continue; const went = store.one<{ hash: string; block: number; at: number; id: number }>(`SELECT id, hash, block, at FROM transfers WHERE kind = 'nft' AND sender = ? AND receiver = ? AND nft IS NULL ORDER BY id DESC LIMIT 1`, had.owner, owner); const place = (store.one<{ place: number }>('SELECT max(place) AS place FROM steps WHERE nft = ?', id)?.place ?? 0) + 1;
        store.run('UPDATE nfts SET owner = ?, gone = 0 WHERE id = ?', owner, id); if (went) { store.run('UPDATE transfers SET nft = ? WHERE id = ?', String(id), went.id); store.run('INSERT INTO steps (nft, place, sender, receiver, at, block, hash) VALUES (?, ?, ?, ?, ?, ?, ?)', id, place, had.owner, owner, went.at, went.block, went.hash); }
      }
      for (const id of gone) store.run('UPDATE nfts SET gone = 1 WHERE id = ?', id); store.write('things', String(this.height));
    });
  }

  /** Everybody whose cube has a flower, and which. */
  private flowers(): Map<string, string> { return new Map(this.store.all<{ address: string; role: string }>(`SELECT address, role FROM wallets WHERE role <> 'person'`).map(({ address, role }) => [address, role])); }
  /** Validators, applications, and the roles that come from both. Whose role is another one now. */
  private async seldom(): Promise<string[]> {
    const { store, rpc } = this; const before = this.flowers(); const [{ validators }, apps] = await Promise.all([rpc.ask<RawValidators>('bud_validatorList'), this.pages()]);
    store.whole(() => {
      store.run(`UPDATE wallets SET role = 'person', stake = 0 WHERE role <> 'person' OR stake <> 0`);
      for (const one of validators ?? []) { const who = bare(one.address); if (!who || who === NOBODY) continue; store.meet(who); const stake = numberOf(one.selfStake ?? one.stake); store.run(`UPDATE wallets SET role = ?, stake = ? WHERE address = ?`, one.active || one.registeredValidatorRole ? 'validator' : 'person', stake, who); }
      const ids = new Set<string>(); for (const one of apps) {
        const developer = bare(one.developer); const id = String(one.id); const name = textOf(one.name, 60); if (!name || !/^\d{1,18}$/.test(id)) continue; ids.add(id); const had = store.one<{ x: number }>('SELECT x FROM apps WHERE id = ?', id); const category = CATEGORIES[one.category] ?? 'other'; if (developer && developer !== NOBODY) { store.meet(developer); store.run(`UPDATE wallets SET role = 'developer' WHERE address = ?`, developer); }
        if (had) store.run('UPDATE apps SET name = ?, category = ?, developer = ?, url = ?, verified = ?, attested = ? WHERE id = ?', name, category, developer, linkOf(one.website_url), one.verified ? 1 : 0, one.developer_attested ? 1 : 0, id);
        else { const { x, y } = this.stall(id); store.run('INSERT INTO apps (id, name, category, developer, url, verified, attested, x, y) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', id, name, category, developer, linkOf(one.website_url), one.verified ? 1 : 0, one.developer_attested ? 1 : 0, x, y); }
      }
      for (const { id } of store.all<{ id: string }>('SELECT id FROM apps')) if (!ids.has(id)) store.run('DELETE FROM apps WHERE id = ?', id);
    });
    if (this.turns === 0) await this.show(); const now = this.flowers(); return [...new Set([...before.keys(), ...now.keys()])].filter((one) => before.get(one) !== now.get(one));
  }
  private async pages(): Promise<RawApp[]> { const out: RawApp[] = []; for (let from = 0; from < 2000; from += 100) { const page = await this.rpc.ask<RawApp[] | null>('bud_hubGetApps', from, 100) ?? []; out.push(...page); if (page.length < 100) break; } return out; }
  /** An application stands on four cubes beside each other; its number says where. */
  private stall(id: string): Place { const word = createHash('sha256').update(`app ${id}`).digest('hex'); return placeFor(word, ({ x, y }) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([dx = 0, dy = 0]) => canTake({ x: x + dx, y: y + dy }) && this.store.free({ x: x + dx, y: y + dy }))); }

  /** How many consensuses confirmed what is not yet confirmed by all. */
  private async confirm(settled: number): Promise<void> {
    const { store, rpc } = this; const { height } = this; const now = Date.now(); store.run(`UPDATE transfers SET grade = 'final' WHERE grade = 'block' AND block <= ?`, settled); store.run(`UPDATE blocks SET grade = 'final' WHERE grade = 'block' AND height <= ?`, settled);
    const open = store.all<{ hash: string; block: number; grade: Grade }>(`SELECT hash, block, grade FROM transfers WHERE grade <> 'triple' AND block > ? AND asked < ? ORDER BY asked, block DESC LIMIT ?`, height - OPEN, now - SLOT * 2, OPEN_AT_ONCE); if (!open.length) return;
    const said = await Promise.all(open.map(async (one) => ({ ...one, now: gradeOf(await rpc.ask<RawReceipt>('bud_getTransactionReceipt', `0x${one.hash}`)) })));
    store.whole(() => { for (const one of said) { const grade = higher(one.now, one.grade) ? one.now : one.grade; store.run('UPDATE transfers SET grade = ?, asked = ? WHERE hash = ?', grade, now, one.hash); const block = store.one<{ grade: Grade }>('SELECT grade FROM blocks WHERE height = ?', one.block); if (block && higher(grade, block.grade)) store.run('UPDATE blocks SET grade = ? WHERE height = ?', grade, one.block); } });
  }
}
/** Nothing can be done about it from here: it is another chain. */
export class WrongChain extends Error { constructor(says: string) { super(says); this.name = 'WrongChain'; } }
