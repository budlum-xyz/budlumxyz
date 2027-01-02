/**
 * Goes after the chain, block by block, and writes down what happened. When
 * the node takes blocks back, they are taken back here as well. What a block
 * does not say (what is in a wallet, its name, who owns an NFT) is asked for
 * those it touched. Whom that is, is written down with the block and crossed
 * out with the answer: a node that does not answer, or a server that ends in
 * between, leaves nobody with what they had before.
 */
import { createHash } from 'node:crypto';
import { plainOf } from '../../shared/asked.ts';
import { BUD } from '../../shared/amounts.ts';
import { appOf, bare, gradeOf, kindOf, linkOf, NOBODY, saysPlace, thingOf, type RawApp, type RawNft } from '../../shared/chain.ts';
import { stallFor } from '../../shared/land.ts';
import { GRADES, type Grade, type Kind, type Live, type Place } from '../../shared/types.ts';
import type { Stands } from './door.ts';
import { type Asks, BESIDE, NodeError, numberOf, type RawBlock, type RawName, type RawReceipt, type RawSite, type RawStatus, type RawTransaction, type RawValidators } from './rpc.ts';
import { type Store, WENT, wentOf, type WentRow } from './store.ts';

/** Milliseconds from block to block. */
export const SLOT = 3000;
/** So many blocks are read at once while there is something to catch up with. */
const AT_ONCE = 24;
/** Blocks that were told to nobody because they are long past. */
const NEWS = 12;
/** How far back a transfer is still asked whether more consensuses confirmed it, and how many are asked in one turn. The older it is, the less often: after an eighth of its age. */
const OPEN = 1200; const OPEN_AT_ONCE = 40; const LESS = SLOT / 8;
/** So many wallets, and so many NFTs, are asked for in one turn. */
const WHO = 600; const THINGS = 240; /** Stands among them for those that nobody here has seen yet. */ const NEW = -1;
/** What changes without a block saying so is read again after so many turns, and so many wallets and NFTs with it, one after the other. */
const SELDOM = 20; const ROUND = 6;

export { gradeOf, kindOf, linkOf };
const higher = (a: Grade, b: Grade) => GRADES.indexOf(a) > GRADES.indexOf(b);
/** A few beside each other. When one fails nothing more is begun, and what is on its way comes to its end first: nothing is written behind somebody's back. */
async function each<T>(all: readonly T[], work: (one: T) => Promise<void>): Promise<void> {
  let next = 0; const wrong: unknown[] = []; const go = async () => { while (!wrong.length && next < all.length) { const one = all[next] as T; next += 1; await work(one).catch((error: unknown) => { wrong.push(error); }); } };
  await Promise.all(Array.from({ length: BESIDE }, go)); if (wrong.length) throw wrong[0];
}

type Went = { hash: string; from: string; to: string; amount: bigint; fee: bigint; at: number; kind: Kind; word: string };
type Read = { height: number; hash: string; parent: string; producer: string | null; at: number; went: Went[] };
function readBlock(raw: RawBlock, seen: number): Read {
  const height = Number(numberOf(raw.number)); const hash = bare(raw.hash); const parent = bare(raw.parentHash); if (!hash || !parent) throw new NodeError(`block ${height} has no hash`, false);
  // A chain of one's own may begin at the year 0; then the moment it was seen is nearer to the truth.
  const said = Number(numberOf(raw.timestamp)); const at = said > 1_500_000_000_000 ? said : seen; const producer = bare(raw.producer);
  const went = (raw.transactions ?? []).flatMap((one: RawTransaction): Went[] => {
    const [own, from, to] = [bare(one.hash), bare(one.from), bare(one.to)]; if (!own || !from || !to || (from === NOBODY && to === NOBODY)) return []; /** It moves nothing and only says something of the land. */ const kind = from === to && one.type === 'Transfer' && saysPlace(one.data) ? 'place' : kindOf(one.type); const when = Number(numberOf(one.timestamp));
    return [{ hash: own, from, to: to === NOBODY ? from : to, amount: numberOf(one.amount), fee: numberOf(one.fee), at: said > 1_500_000_000_000 ? at : when > 1_500_000_000_000 ? when : at, kind, word: /^[A-Za-z]+/.exec(one.type)?.[0] ?? '' }];
  });
  return { height, hash, parent, producer: producer === NOBODY ? null : producer, at, went };
}

export class Follower {
  private readonly store: Store; private readonly rpc: Asks; private readonly say: (text: string) => void; private readonly watchers = new Set<(live: Live) => void>(); private timer: NodeJS.Timeout | null = null; private stopped = false; private turns = 0; private waits = 0; /** Blocks nobody was told of yet. */ private news: Live[] = []; /** Somebody staked or registered an application, and nobody looked yet what became of them. */ private roles = false; private readonly noes = new Set<string>();
  /** What the node said last. */ status: RawStatus | null = null; /** When it last answered. */ heard = 0;
  private readonly first: readonly string[]; private readonly chain: number | null; /** Where everybody stands, when somebody else says it. */ private readonly stands: (() => Promise<Stands[]>) | null; /** Who stands in transactions and is no wallet. */ private readonly nobody: ReadonlySet<string>; private moves = true;
  constructor(store: Store, rpc: Asks, { first = [], chain = null, say = () => undefined, stands = null, nobody = [] }: { first?: readonly string[]; chain?: number | null; say?: (text: string) => void; stands?: (() => Promise<Stands[]>) | null; nobody?: readonly string[] } = {}) { this.store = store; this.rpc = rpc; this.first = first; this.chain = chain; this.say = say; this.stands = stands; this.nobody = new Set([NOBODY, ...nobody]); }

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
    this.status = { blockNumber: head, finalizedHeight: settled, chainId: chain }; this.heard = Date.now(); const last = this.height;
    // The applications come first: what goes to one counts as a use of it.
    if (this.turns === 0) { this.begin(last < 0); await this.seldom(); }
    // The node has fewer blocks than there are here, or it has rested a while: it may have changed its mind.
    if (last > head || (last === head && this.turns % SELDOM === SELDOM - 1)) await this.back(head, last);
    const to = Math.min(head, last + AT_ONCE); if (to > last) {
      const now = Date.now(); const raw = await Promise.all(Array.from({ length: to - last }, (_, i) => rpc.ask<RawBlock | null>('bud_getBlockByNumber', last + 1 + i))); let before = last >= 0 ? store.one<{ hash: string }>('SELECT hash FROM blocks WHERE height = ?', last)?.hash ?? null : null;
      if (!raw[0]) throw new NodeError(`block ${last + 1} is not there`, true);
      for (const [i, one] of raw.entries()) {
        if (!one) break; const read = readBlock(one, now - (head - last - 1 - i) * SLOT);
        if (before !== null && read.parent !== before) { if (i > 0) break; if (await this.back(head, last)) return true; throw new NodeError(`block ${read.height} does not follow the one before it`, true); } before = read.hash;
        store.whole(() => { this.write(read); }); if (read.went.some(({ kind, word }) => kind === 'stake' || /^Budlumxyz/.test(word))) this.roles = true; if (head - read.height < NEWS) this.news.push({ block: read.height, at: read.at, producer: read.producer, transfers: store.all<WentRow>(`SELECT ${WENT} FROM transfers t WHERE t.block = ? ORDER BY t.id`, read.height).map(wentOf) });
      }
    }
    // The node answers for its last block, whichever was read here: whoever is in many blocks is asked for once, when all of them are read.
    const caught = this.height >= head; if (caught) this.led(await this.seat()); const owes = () => store.one('SELECT 1 FROM owed') !== undefined; if (caught || this.turns % 8 === 0) {
      await each(store.all<{ who: string; name: number }>('SELECT who, name FROM owed LIMIT ?', WHO), ({ who, name }) => this.weigh(who, name === 1)); await this.show();
      if (!owes()) {
        // Whoever became a validator or registered an application is seen with the block in which it happened.
        if (this.roles && caught) { const turned = await this.seldom(); this.roles = false; const newest = this.news.at(-1); if (newest && turned.length) newest.turned = [...newest.turned ?? [], ...turned]; else this.turned(turned); }
        for (const live of this.news.splice(0)) if (this.height - live.block < NEWS) for (const tell of this.watchers) tell(live);
      }
      if (this.turns > 0 && caught && this.turns % SELDOM === 0) { this.turned(await this.seldom()); this.round(); } await this.confirm(settled);
    }
    this.turns += 1; return !caught || owes() || store.one('SELECT 1 FROM doubts') !== undefined;
  }
  /** Where everybody stands now, when something happened that may have changed it: it is said by the same phone the blocks come from. Whoever is new to it and not there yet is asked for once more. */
  private async seat(): Promise<string[]> { if (!this.stands || !(this.moves || this.store.one('SELECT 1 FROM wallets WHERE x < -2000000'))) return []; const all = await this.unless(this.stands()); this.moves = false; return all ? this.store.stand(all) : []; }
  private led(turned: string[]): void { const newest = this.news.at(-1); if (turned.length && newest) newest.turned = [...new Set([...newest.turned ?? [], ...turned])]; else this.turned(turned); }
  /** Whose cube has another flower now, when no new block says so: told with the last one, and nothing went in it. */
  private turned(turned: string[]): void { const last = turned.length ? this.store.one<{ height: number; at: number }>('SELECT height, at FROM blocks ORDER BY height DESC LIMIT 1') : null; if (last) for (const tell of this.watchers) tell({ block: last.height, at: last.at, producer: null, transfers: [], turned }); }
  /** A few after the others everybody comes round once more. So a name that ran out is found, a reward no transfer tells of, and what the node said when it was at a block that it took back before anybody read it. */
  private round(): void {
    const { store } = this; store.whole(() => {
      const who = store.all<{ address: string }>('SELECT address FROM wallets WHERE address > ? ORDER BY address LIMIT ?', store.note('round') ?? '', ROUND); for (const { address } of who) this.owe(address, true); store.write('round', who.length < ROUND ? '' : who.at(-1)?.address ?? '');
      const nfts = store.all<{ id: number }>('SELECT id FROM nfts WHERE id > ? ORDER BY id LIMIT ?', Number(store.note('round of nfts') ?? -1), ROUND); for (const { id } of nfts) store.run('INSERT OR IGNORE INTO doubts (nft) VALUES (?)', id); store.write('round of nfts', String(nfts.length < ROUND ? -1 : nfts.at(-1)?.id ?? -1));
    });
  }
  /** What the node will never answer is left out, and the rest goes on without it. For everything else one waits and asks again. */
  private async unless<T>(asked: Promise<T>): Promise<T | undefined> { return asked.catch((error: unknown) => { if (!(error instanceof NodeError) || error.later) throw error; if (this.noes.size < 50 && !this.noes.has(error.message)) { this.noes.add(error.message); this.say(error.message); } return undefined; }); }

  /** Back to the last block that the node has as well: what came after it never happened. Whether there was any. A node that has fewer blocks, and all of them the same, is only behind. */
  private async back(head: number, last: number): Promise<boolean> {
    const { store, rpc } = this; const top = Math.min(last, head); let at = top; const own = (height: number) => store.one<{ hash: string }>('SELECT hash FROM blocks WHERE height = ?', height)?.hash;
    for (; at >= 0; at -= 1) { const one = await rpc.ask<RawBlock | null>('bud_getBlockByNumber', at); if (one && bare(one.hash) === own(at)) break; if (last - at > 5000) throw new WrongChain('the node has another history than what is kept here'); }
    if (at < 0) throw new WrongChain('the node has another first block than what is kept here'); if (at === top) return false; this.say(`${last - at} blocks were taken back, from ${at + 1} on`); this.news = this.news.filter((live) => live.block <= at);
    store.whole(() => {
      store.run('INSERT INTO owed (who, name) SELECT sender, 1 FROM transfers WHERE block > ?1 UNION SELECT receiver, 1 FROM transfers WHERE block > ?1 UNION SELECT producer, 1 FROM blocks WHERE height > ?1 AND producer IS NOT NULL ON CONFLICT (who) DO UPDATE SET name = 1', at); store.run('INSERT OR IGNORE INTO doubts (nft) SELECT ? UNION SELECT id FROM nfts WHERE owner IN (SELECT who FROM owed)', NEW);
      // An NFT goes back to whoever had it then, so that the same sale is seen when it happens again; and one that was made since was never made: its number may be another one's.
      store.run('UPDATE nfts SET owner = (SELECT s.sender FROM steps s WHERE s.nft = nfts.id AND s.place > 0 AND s.block > ?1 ORDER BY s.place LIMIT 1) WHERE id IN (SELECT nft FROM steps WHERE place > 0 AND block > ?1)', at);
      const first = store.one<{ id: number | null }>('SELECT min(nft) AS id FROM steps WHERE place = 0 AND block > ?', at)?.id ?? null; if (first !== null) { store.write('seen', String(Math.min(this.seen, first - 1))); store.run('DELETE FROM nfts WHERE id IN (SELECT nft FROM steps WHERE place = 0 AND block > ?)', at); store.run('DELETE FROM steps WHERE nft NOT IN (SELECT id FROM nfts)'); }
      store.run('DELETE FROM steps WHERE block > ? AND place > 0', at); store.run('DELETE FROM transfers WHERE block > ?', at); store.run('DELETE FROM blocks WHERE height > ?', at);
    }); return true;
  }
  /** Those the first block gave something to are there from the beginning; and what is new among the NFTs is looked for once. */
  private begin(fresh: boolean): void { const { store } = this; store.whole(() => { if (fresh) for (const one of this.first) this.meet(one); store.run('INSERT OR IGNORE INTO doubts (nft) VALUES (?)', NEW); }); }

  /** Somebody of whom one has to know what is in the wallet, and the names where they may be others than before. */
  private owe(who: string, named: boolean): void { this.store.run('INSERT INTO owed (who, name) VALUES (?, ?) ON CONFLICT (who) DO UPDATE SET name = max(name, excluded.name)', who, named ? 1 : 0); }
  /** Whoever is seen for the first time is asked for everything. */
  private meet(who: string): void { if (!this.nobody.has(who) && this.store.meet(who)) this.owe(who, true); }
  /** A block and what is in it. */
  private write({ height, hash, parent, producer, at, went }: Read): void {
    const { store } = this; if (went.length) this.moves = true; const touch = (who: string | null, named = false) => { if (who && !this.nobody.has(who)) { const fresh = store.meet(who); this.owe(who, fresh || named); } }; store.run('INSERT INTO blocks (height, hash, parent, at, producer) VALUES (?, ?, ?, ?, ?)', height, hash, parent, at, producer); touch(producer);
    for (const one of went) {
      touch(one.from, one.kind === 'name'); /** Somebody says something of the land, or becomes a validator: nothing goes anywhere. */ if (one.kind === 'place' || (one.from === one.to && one.amount === 0n && (one.kind === 'stake' || one.kind === 'other'))) continue; touch(one.to, one.kind === 'name'); if (one.kind === 'nft') store.run('INSERT OR IGNORE INTO doubts (nft) SELECT ? UNION SELECT id FROM nfts WHERE owner = ? AND gone = 0', NEW, one.from);
      const app = one.kind === 'app' || one.kind === 'send' ? store.one<{ id: string }>('SELECT id FROM apps WHERE developer = ? ORDER BY id LIMIT 1', one.to)?.id ?? null : null; const kind: Kind = app ? 'app' : one.kind; /** Only one that is made or sent is one hand of its way; for the others it stays empty which NFT it was. */ const nft = one.kind === 'nft' && !/^Nft(Mint|Transfer)$/.test(one.word) ? '' : null;
      store.run('INSERT OR IGNORE INTO transfers (hash, block, at, kind, sender, receiver, token, amount, fee, app, nft) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', one.hash, height, one.at, kind, one.from, one.to, BUD, one.amount, one.fee, app, nft);
    }
  }
  /** What is in this wallet now, and what it is called where that may have changed. */
  private async weigh(who: string, named: boolean): Promise<void> {
    const { store, rpc } = this; const [has, said] = await Promise.all([this.unless(rpc.ask<string>('bud_getBalance', who).then(numberOf)), named ? this.unless(this.call(who)) : undefined]);
    store.whole(() => {
      if (has !== undefined) store.run('UPDATE wallets SET balance = ? WHERE address = ?', has, who);
      if (said) { const now = Date.now(); store.run('UPDATE wallets SET name = ? WHERE address = ?', said.name, who); store.run('DELETE FROM names WHERE address = ? AND name NOT IN (SELECT value FROM json_each(?))', who, JSON.stringify(said.list)); for (const one of said.list) store.run('INSERT INTO names (name, address, site, at) VALUES (?, ?, ?, ?) ON CONFLICT (name) DO UPDATE SET address = excluded.address, site = excluded.site, at = iif(address = excluded.address, at, excluded.at)', one, who, said.sites.has(one) ? 1 : 0, now); }
      store.run('DELETE FROM owed WHERE who = ?', who);
    });
  }
  /** Its names, and whether a site stands under one. */
  private async call(who: string): Promise<{ name: string | null; list: string[]; sites: Set<string> }> {
    const { rpc } = this; const [first, all] = await Promise.all([rpc.ask<string | null>('bud_bnsReverseResolve', who), rpc.ask<RawName[] | { names?: RawName[] } | null>('bud_bnsListNamesByOwner', who)]); const list = (Array.isArray(all) ? all : all?.names ?? []).filter((one) => !one.is_expired).map((one) => plainOf(one.name)).filter((one) => /^[a-z0-9.-]{1,80}\.bud$/.test(one));
    const sites = new Set<string>(); for (const name of list.slice(0, 20)) { const full = await rpc.ask<RawSite>('bud_bnsResolveFull', name); if (full?.content && !full.is_expired) sites.add(name); } return { name: first ? plainOf(first) : list[0] ?? null, list, sites };
  }

  /** The highest number of an NFT that was looked for; the first one has the number 0. */
  private get seen(): number { return Number(this.store.note('seen') ?? -1); }
  /** NFTs: those that may have changed hands, and then the new ones, the oldest first: however many there are, none is left out. What is not there yet after this turn comes in the next. */
  private async show(): Promise<void> {
    const { store, rpc } = this; const post = (id: number) => this.unless(rpc.ask<RawNft | null>('bud_socialGetPost', id));
    await each(store.all<{ id: number }>('SELECT nft AS id FROM doubts WHERE nft >= 0 ORDER BY nft LIMIT ?', THINGS), async ({ id }) => { const one = await post(id); store.whole(() => { if (one) this.hang(id, one); else if (one === null) store.run('UPDATE nfts SET gone = 1 WHERE id = ?', id); store.run('DELETE FROM doubts WHERE nft = ?', id); }); });
    if (!store.one('SELECT 1 FROM doubts WHERE nft = ?', NEW)) return; const feed = (await this.unless(rpc.ask<RawNft[] | null>('bud_socialGetFeed', 100)) ?? []).filter(({ id }) => Number.isSafeInteger(id) && id >= 0).sort((a, b) => a.id - b.id); let { seen } = this; const least = feed[0]?.id ?? 0;
    for (const end = Math.min(least - 1, seen + THINGS); seen < end;) { const ids = Array.from({ length: Math.min(AT_ONCE, end - seen) }, (_, i) => seen + 1 + i); const some = await Promise.all(ids.map(post)); seen += ids.length; store.whole(() => { some.forEach((one, i) => { if (one) this.hang(ids[i] ?? -1, one); }); store.write('seen', String(seen)); }); }
    if (seen >= least - 1) store.whole(() => { for (const one of feed) this.hang(one.id, one); store.write('seen', String(Math.max(seen, feed.at(-1)?.id ?? -1))); store.run('DELETE FROM doubts WHERE nft = ?', NEW); });
  }
  /** What the node says of one NFT. The chain says who sent one and not which, so the owner before and after tell it. */
  private hang(id: number, one: RawNft): void {
    const { store } = this; const thing = thingOf(id, one); if (!thing) return; const { owner, object, title, tags, open } = thing; this.meet(owner); const had = store.one<{ owner: string }>('SELECT owner FROM nfts WHERE id = ?', id);
    const looks = [title, plainOf(`${title} ${tags.join(' ')}`), JSON.stringify(tags), object, open ? 1 : 0, owner] as const; type Went = { hash: string; block: number; at: number; id: number };
    if (!had) {
      const born = store.one<Went>(`SELECT id, hash, block, at FROM transfers WHERE kind = 'nft' AND sender = ?1 AND receiver = ?1 AND nft IS NULL ORDER BY id LIMIT 1`, owner); const at = born?.at ?? Date.now(); store.run('INSERT INTO nfts (title, plain, tags, object, open, owner, id, author, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', ...looks, id, owner, at);
      store.run('INSERT INTO steps (nft, place, sender, receiver, at, block, hash) VALUES (?, 0, NULL, ?, ?, ?, ?)', id, owner, at, born?.block ?? this.height, born?.hash ?? object); if (born) store.run('UPDATE transfers SET nft = ? WHERE id = ?', String(id), born.id); return;
    }
    store.run('UPDATE nfts SET title = ?, plain = ?, tags = ?, object = ?, open = ?, owner = ?, gone = 0 WHERE id = ?', ...looks, id); if (had.owner === owner) return; const went = store.one<Went>(`SELECT id, hash, block, at FROM transfers WHERE kind = 'nft' AND sender = ? AND receiver = ? AND nft IS NULL ORDER BY id DESC LIMIT 1`, had.owner, owner); if (!went) return;
    const place = (store.one<{ place: number }>('SELECT max(place) AS place FROM steps WHERE nft = ?', id)?.place ?? 0) + 1; store.run('UPDATE transfers SET nft = ? WHERE id = ?', String(id), went.id); store.run('INSERT INTO steps (nft, place, sender, receiver, at, block, hash) VALUES (?, ?, ?, ?, ?, ?, ?)', id, place, had.owner, owner, went.at, went.block, went.hash);
  }

  /** Everybody whose cube has a flower, and which. */
  private flowers(): Map<string, string> { return new Map(this.store.all<{ address: string; role: string }>(`SELECT address, role FROM wallets WHERE role <> 'person'`).map(({ address, role }) => [address, role])); }
  /** Validators, applications, and the roles that come from both. A list the node does not have stays as it was. Whose role is another one now. */
  private async seldom(): Promise<string[]> {
    const { store, rpc } = this; const [said, apps] = await Promise.all([this.unless(rpc.ask<RawValidators>('bud_validatorList')), this.unless(this.pages())]);
    return store.whole(() => {
      const before = this.flowers(); /** Who is a validator and who made something is said with where they stand, where that is told. */ const led = this.stands !== null; if (said) store.run(led ? 'UPDATE wallets SET stake = 0 WHERE stake <> 0' : `UPDATE wallets SET role = 'person', stake = 0 WHERE role = 'validator' OR stake <> 0`);
      for (const one of said?.validators ?? []) { const who = bare(one.address); if (!who || who === NOBODY) continue; this.meet(who); const stake = numberOf(one.selfStake ?? one.stake); if (led) store.run('UPDATE wallets SET stake = ? WHERE address = ?', stake, who); else store.run(`UPDATE wallets SET role = ?, stake = ? WHERE address = ?`, one.active || one.registeredValidatorRole ? 'validator' : 'person', stake, who); }
      const ids = new Set<string>(); for (const raw of apps ?? []) {
        const app = appOf(raw); if (!app) continue; const { id, name, category, developer, url, verified, attested } = app; ids.add(id); const had = store.one<{ x: number; y: number }>('SELECT x, y FROM apps WHERE id = ?', id); if (developer) this.meet(developer);
        if (had) store.run('UPDATE apps SET name = ?, category = ?, developer = ?, url = ?, verified = ?, attested = ? WHERE id = ?', name, category, developer, url, verified ? 1 : 0, attested ? 1 : 0, id);
        else store.run('INSERT INTO apps (id, name, category, developer, url, verified, attested, x, y) VALUES (?, ?, ?, ?, ?, ?, ?, -3000000, ?)', id, name, category, developer, url, verified ? 1 : 0, attested ? 1 : 0, Number(id));
        /** Whoever takes a cube there has it: then the application goes on to the next free ground. */ if (!had || store.one('SELECT 1 FROM wallets WHERE x BETWEEN ? AND ? AND y BETWEEN ? AND ?', had.x, had.x + 1, had.y, had.y + 1)) { const { x, y } = this.stall(id); store.run('UPDATE apps SET x = ?, y = ? WHERE id = ?', x, y, id); }
      }
      if (apps) for (const { id } of store.all<{ id: string }>('SELECT id FROM apps')) if (!ids.has(id)) store.run('DELETE FROM apps WHERE id = ?', id);
      const made = `address IN (SELECT developer FROM apps WHERE developer IS NOT NULL)`; if (!led) { store.run(`UPDATE wallets SET role = 'person' WHERE role = 'developer' AND NOT ${made}`); store.run(`UPDATE wallets SET role = 'developer' WHERE ${made}`); }
      const now = this.flowers(); return [...new Set([...before.keys(), ...now.keys()])].filter((one) => before.get(one) !== now.get(one));
    });
  }
  private async pages(): Promise<RawApp[]> { const out: RawApp[] = []; for (let from = 0; from < 2000; from += 100) { const page = await this.rpc.ask<RawApp[] | null>('bud_hubGetApps', from, 100) ?? []; out.push(...page); if (page.length < 100) break; } return out; }
  /** An application stands on four cubes beside each other; its number says where. */
  private stall(id: string): Place { const word = createHash('sha256').update(`app ${id}`).digest('hex'); return stallFor(word, (at) => this.store.free(at)); }

  /** How many consensuses confirmed what is not yet confirmed by all. */
  private async confirm(settled: number): Promise<void> {
    const { store, rpc } = this; const { height } = this; const now = Date.now(); store.run(`UPDATE transfers SET grade = 'final' WHERE grade = 'block' AND block <= ?`, settled); store.run(`UPDATE blocks SET grade = 'final' WHERE grade = 'block' AND height <= ?`, settled);
    const open = store.all<{ hash: string; block: number; grade: Grade }>(`SELECT hash, block, grade FROM transfers WHERE grade <> 'triple' AND block > ? AND asked < ? - (? - block) * ? ORDER BY asked, block DESC LIMIT ?`, height - OPEN, now - SLOT * 2, height, LESS, OPEN_AT_ONCE);
    await each(open, async (one) => {
      const said = gradeOf(await this.unless(rpc.ask<RawReceipt>('bud_getTransactionReceipt', `0x${one.hash}`)) ?? null); const grade = higher(said, one.grade) ? said : one.grade;
      store.whole(() => { store.run('UPDATE transfers SET grade = ?, asked = ? WHERE hash = ?', grade, now, one.hash); const block = store.one<{ grade: Grade }>('SELECT grade FROM blocks WHERE height = ?', one.block); if (block && higher(grade, block.grade)) store.run('UPDATE blocks SET grade = ? WHERE height = ?', grade, one.block); });
    });
  }
}
/** Nothing can be done about it from here: it is another chain. */
export class WrongChain extends Error { constructor(says: string) { super(says); this.name = 'WrongChain'; } }
