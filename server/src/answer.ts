/** Answers the page out of what is kept, in the words of shared/types.ts. Nothing here asks the node. */
import { calledOf, plainOf, readAsked } from '../../shared/asked.ts';
import { BUD, BUD_DECIMALS } from '../../shared/amounts.ts';
import { HOME, inside, keyOf } from '../../shared/land.ts';
import type { App, Block, Box, Cube, Found, Holders, Land, Nft, Page, Site, Status, Step, Tie, Token, Transfer, Wallet, Way } from '../../shared/types.ts';
import { networkOf } from './config.ts';
import { SLOT } from './follow.ts';
import { CUBE, cubeOf, type CubeRow, type Store, teamLeft, WENT, wentOf, type WentRow } from './store.ts';

const PAGE = 30; const THINGS = 24; const MOST = 72; const ALL = 'SELECT count(*) AS n FROM transfers';
type NftRow = { id: number; title: string; tags: string; owner: string; author: string; at: number; object: string; open: number; gone: number };
/** What stands between two signs of LIKE is meant as it is written. */
const like = (text: string) => text.replace(/[\\%_]/g, (one) => `\\${one}`);
/** The next page begins after this one. */
const after = (before: string | undefined) => { const n = Number(before); return before !== undefined && /^\d{1,15}$/.test(before) && Number.isSafeInteger(n) ? n : null; };

export class Answers {
  private readonly store: Store; private readonly supply: string | null; private readonly gateway: string | null;
  /** Without a `supply` what everybody has and has put up is all there is. */
  constructor(store: Store, { supply = null, gateway = null }: { supply?: string | null; gateway?: string | null }) { this.store = store; this.supply = supply; this.gateway = gateway; }

  private readonly known = new Map<string, unknown>(); private written = -1;
  /** What is counted out of everything there is, is counted once, however many ask, until something else is written down. */
  private once<T>(name: string, make: () => T): T {
    const written = this.store.one<{ n: number }>('SELECT total_changes() AS n')?.n ?? 0; if (written !== this.written || this.known.size > 400) { this.known.clear(); this.written = written; }
    if (!this.known.has(name)) this.known.set(name, make()); return this.known.get(name) as T;
  }
  private count(sql: string): number { return this.once(sql, () => this.store.one<{ n: number }>(sql)?.n ?? 0); }

  /** By address, by name, or by the place it stands on. */
  find(who: string): Cube | null {
    const { address, name, place, plain } = readAsked(who); const from = `SELECT ${CUBE} FROM wallets w`;
    const row = address ? this.store.one<CubeRow>(`${from} WHERE w.address = ?`, address) : place ? this.store.one<CubeRow>(`${from} WHERE w.x = ? AND w.y = ?`, place.x, place.y) : this.store.one<CubeRow>(`${from} JOIN names n ON n.address = w.address WHERE n.name = ?`, name ?? `${plain}.bud`);
    return row ? cubeOf(row) : null;
  }
  cubes(who: readonly string[]): Cube[] { if (!who.length) return []; return this.store.all<CubeRow>(`SELECT ${CUBE} FROM wallets w WHERE w.address IN (SELECT value FROM json_each(?))`, JSON.stringify(who)).map(cubeOf); }

  status(): Status {
    const last = this.store.one<{ height: number; at: number }>('SELECT height, at FROM blocks ORDER BY height DESC LIMIT 1'); const final = this.store.one<{ height: number | null }>(`SELECT max(height) AS height FROM blocks WHERE grade <> 'block'`)?.height ?? 0; const chain = this.store.note('chain') ?? ''; /** As the app says it: to the last digit. */ const id = this.store.note('id'); const month = this.store.note('month');
    return { network: month ? 'testnet' : networkOf(Number(chain)), chain: id ?? chain, month, block: last?.height ?? 0, final, at: last?.at ?? 0, slot: SLOT, wallets: this.count('SELECT count(*) AS n FROM wallets'), validators: this.count(`SELECT count(*) AS n FROM wallets WHERE role = 'validator'`), transfers: this.count(ALL) };
  }
  land(box: Box): Land {
    const cubes = this.store.all<CubeRow>(`SELECT ${CUBE} FROM wallets w WHERE w.x BETWEEN ? AND ? AND w.y BETWEEN ? AND ? LIMIT 20000`, box.left, box.right, box.low, box.high).map(cubeOf);
    if (box.left <= HOME.right && box.right >= HOME.left && box.low <= HOME.high && box.high >= HOME.low) { const taken = new Set(cubes.filter((one) => inside(one, HOME)).map(({ x, y }) => keyOf(x, y))); cubes.push(...teamLeft(taken).filter((one) => inside(one, box))); }
    return { cubes, tiles: this.store.all<{ app: string; x: number; y: number }>('SELECT id AS app, x, y FROM apps WHERE x + 1 >= ? AND x <= ? AND y + 1 >= ? AND y <= ?', box.left, box.right, box.low, box.high).map(({ app, x, y }) => ({ app, x, y })) };
  }

  wallet(who: string): Wallet | null {
    const cube = this.find(who); if (!cube) return null; const { address } = cube; const { store } = this;
    const row = store.one<{ balance: string; stake: string }>('SELECT CAST(balance AS TEXT) AS balance, CAST(stake AS TEXT) AS stake FROM wallets WHERE address = ?', address); const out = store.one<{ n: number }>('SELECT count(*) AS n FROM transfers WHERE sender = ?', address); const got = store.one<{ n: number }>('SELECT count(*) AS n FROM transfers WHERE receiver = ? AND sender <> ?', address, address);
    // They are numbered as they came: the first and the last of each side are at the two ends of its index, and nobody has to read all of them.
    const ends = (order: 'ASC' | 'DESC') => (['sender', 'receiver'] as const).flatMap((side) => store.one<{ at: number }>(`SELECT at FROM transfers WHERE ${side} = ? ORDER BY id ${order} LIMIT 1`, address)?.at ?? []); const [first, last] = [ends('ASC'), ends('DESC')]; const names = store.all<{ name: string; site: number; at: number }>('SELECT name, site, at FROM names WHERE address = ? ORDER BY name', address); const wrote = store.one<{ at: number | null }>('SELECT max(at) AS at FROM nfts WHERE author = ? AND gone = 0', address)?.at ?? null;
    const sites: Site[] = names.filter((one) => one.site === 1).map((one) => this.site(one.name, address, one.at)); if (wrote && cube.name) sites.push({ name: cube.name, title: cube.name.replace(/\.bud$/, ''), kind: 'page', owner: address, at: wrote, url: null });
    return {
      cube, names: names.map((one) => one.name), holdings: row && row.balance !== '0' ? [{ token: BUD, amount: row.balance }] : [], nfts: store.one<{ n: number }>('SELECT count(*) AS n FROM nfts WHERE owner = ? AND gone = 0', address)?.n ?? 0, stake: row && row.stake !== '0' ? row.stake : null,
      since: first.length ? Math.min(...first) : null, last: last.length ? Math.max(...last) : null, sent: out?.n ?? 0, received: got?.n ?? 0, apps: store.all<{ app: string; uses: number; last: number }>('SELECT app, count(*) AS uses, max(at) AS last FROM transfers WHERE sender = ? AND app IS NOT NULL GROUP BY app ORDER BY last DESC LIMIT 12', address).map(({ app, uses, last: at }) => ({ app, uses, last: at })), sites,
    };
  }
  private site(name: string, owner: string, at: number): Site { return { name, title: name, kind: 'site', owner, at, url: this.gateway?.replace('{name}', encodeURIComponent(name.replace(/\.bud$/, ''))) ?? null }; }

  transfers({ who, other, token, before }: { who?: string; other?: string; token?: string; before?: string }): Page<Transfer> {
    const none: Page<Transfer> = { list: [], next: null, total: 0 }; const one = who ? this.find(who) : null; const two = other ? this.find(other) : null; if ((who && !one) || (other && !two)) return none; if (token && token.toUpperCase() !== BUD) return none; const from = after(before) ?? Number.MAX_SAFE_INTEGER;
    // Each side has its own index; both are read from the newest on and laid together.
    const { store } = this; let list: WentRow[]; let total: number;
    if (one && two) { const [a, b] = [one.address, two.address]; list = store.all(`SELECT ${WENT} FROM transfers t WHERE t.id < ? AND ((t.sender = ? AND t.receiver = ?) OR (t.sender = ? AND t.receiver = ?)) ORDER BY t.id DESC LIMIT ?`, from, a, b, b, a, PAGE + 1); total = store.one<{ n: number }>('SELECT count(*) AS n FROM transfers WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ? AND sender <> receiver)', a, b, b, a)?.n ?? 0; }
    else if (one) { const a = one.address; list = store.all(`SELECT * FROM (SELECT * FROM (SELECT ${WENT} FROM transfers t WHERE t.sender = ? AND t.id < ? ORDER BY t.id DESC LIMIT ?) UNION SELECT * FROM (SELECT ${WENT} FROM transfers t WHERE t.receiver = ? AND t.id < ? ORDER BY t.id DESC LIMIT ?)) ORDER BY id DESC LIMIT ?`, a, from, PAGE + 1, a, from, PAGE + 1, PAGE + 1); total = store.one<{ n: number }>('SELECT (SELECT count(*) FROM transfers WHERE sender = ?) + (SELECT count(*) FROM transfers WHERE receiver = ? AND sender <> ?) AS n', a, a, a)?.n ?? 0; }
    else { list = store.all(`SELECT ${WENT} FROM transfers t WHERE t.id < ? ORDER BY t.id DESC LIMIT ?`, from, PAGE + 1); total = this.count(ALL); }
    const more = list.length > PAGE; const page = list.slice(0, PAGE); return { list: page.map(wentOf), next: more ? String(page.at(-1)?.id ?? '') || null : null, total };
  }
  transfer(hash: string): Transfer | null { const bare = hash.replace(/^0x/, '').toLowerCase(); if (!/^[0-9a-f]{64}$/.test(bare)) return null; const row = this.store.one<WentRow>(`SELECT ${WENT} FROM transfers t WHERE t.hash = ?`, bare); return row ? wentOf(row) : null; }
  block(height: number): Block | null {
    const row = this.store.one<{ height: number; at: number; hash: string; producer: string | null; grade: Block['grade'] }>('SELECT height, at, hash, producer, grade FROM blocks WHERE height = ?', height); if (!row) return null;
    return { height: row.height, at: row.at, hash: row.hash, producer: row.producer, grade: row.grade, transfers: this.store.all<WentRow>(`SELECT ${WENT} FROM transfers t WHERE t.block = ? ORDER BY t.id LIMIT 500`, height).map(wentOf) };
  }
  /** Everybody it sent something to or got something from, those with most between them first. */
  ties(who: string): Tie[] { const one = this.find(who); return one ? this.once(`ties ${one.address}`, () => this.dealt(one)) : []; }
  private dealt(one: Cube): Tie[] {
    type Side = { who: string; app: string | null; n: number; much: string; last: number }; const found = new Map<string, Omit<Tie, 'who'> & { address: string }>();
    const out = this.store.all<Side>(`SELECT receiver AS who, app, count(*) AS n, CAST(sum(amount) AS TEXT) AS much, max(at) AS last FROM transfers WHERE sender = ? AND receiver <> sender GROUP BY receiver, app ORDER BY n DESC LIMIT 200`, one.address); const got = this.store.all<Side>(`SELECT sender AS who, NULL AS app, count(*) AS n, CAST(sum(amount) AS TEXT) AS much, max(at) AS last FROM transfers WHERE receiver = ? AND receiver <> sender GROUP BY sender ORDER BY n DESC LIMIT 200`, one.address);
    for (const [side, all] of [['out', out], ['in', got]] as const) for (const it of all) { const key = `${it.who} ${it.app ?? ''}`; const had = found.get(key) ?? { address: it.who, app: it.app, out: 0, in: 0, sent: '0', got: '0', last: 0 }; if (side === 'out') { had.out += it.n; had.sent = it.much; } else { had.in += it.n; had.got = it.much; } had.last = Math.max(had.last, it.last); found.set(key, had); }
    const list = [...found.values()].sort((a, b) => b.out + b.in - a.out - a.in || b.last - a.last).slice(0, 200); const cubes = new Map(this.cubes(list.map((it) => it.address)).map((cube) => [cube.address, cube])); return list.flatMap(({ address, ...rest }) => { const cube = cubes.get(address); return cube ? [{ who: cube, ...rest }] : []; });
  }

  tokens(): Token[] { const holders = this.count('SELECT count(*) AS n FROM wallets WHERE balance > 0'); const supply = this.supply ?? this.once('supply', () => this.store.one<{ much: string }>('SELECT CAST(coalesce(sum(balance + stake), 0) AS TEXT) AS much FROM wallets')?.much ?? '0'); /** Nobody has swapped it yet, and what is on a testnet is worth nothing: there is no price. */ return [{ id: BUD, symbol: BUD, name: 'Budlum', network: 'budlum', consensus: 'own', decimals: BUD_DECIMALS, supply, holders, price: null, week: null }]; }
  holders(token: string): Holders | null {
    const found = this.tokens().find((one) => one.id.toLowerCase() === token.toLowerCase()); if (!found) return null; const supply = BigInt(found.supply) || 1n;
    const rows = this.store.all<CubeRow & { much: string }>(`SELECT ${CUBE}, CAST(w.balance AS TEXT) AS much FROM wallets w WHERE w.balance > 0 ORDER BY w.balance DESC LIMIT ?`, MOST); const place = new Map(rows.map((one, i) => [one.address, i]));
    const ties = this.store.all<{ sender: string; receiver: string; n: number }>('SELECT sender, receiver, count(*) AS n FROM transfers WHERE sender IN (SELECT value FROM json_each(?1)) AND receiver IN (SELECT value FROM json_each(?1)) AND sender <> receiver AND app IS NULL GROUP BY sender, receiver', JSON.stringify([...place.keys()]));
    return { token: found, holders: rows.map((row) => ({ who: cubeOf(row), amount: row.much, share: Number((BigInt(row.much) * 1_000_000n) / supply) / 1e6 })), ties: ties.map(({ sender, receiver, n }) => [place.get(sender) ?? 0, place.get(receiver) ?? 0, n]) };
  }

  private nftOf(row: NftRow): Nft { return { id: String(row.id), title: row.title, tags: JSON.parse(row.tags) as string[], kind: 'post', owner: row.owner, author: row.author, at: row.at, object: row.object, open: row.open === 1, url: null }; }
  nfts({ owner, words, before }: { owner?: string; words?: string; before?: string }): Page<Nft> {
    const one = owner ? this.find(owner) : null; if (owner && !one) return { list: [], next: null, total: 0 }; const from = after(before) ?? Number.MAX_SAFE_INTEGER; const plain = words ? like(readAsked(words).plain) : ''; const what = `gone = 0 ${one ? 'AND owner = ?' : ''} ${plain ? `AND plain LIKE ? ESCAPE '\\'` : ''}`; const values = [...(one ? [one.address] : []), ...(plain ? [`%${plain}%`] : [])];
    const list = this.store.all<NftRow>(`SELECT * FROM nfts WHERE ${what} AND id < ? ORDER BY id DESC LIMIT ?`, ...values, from, THINGS + 1); const total = this.store.one<{ n: number }>(`SELECT count(*) AS n FROM nfts WHERE ${what}`, ...values)?.n ?? 0; const page = list.slice(0, THINGS); return { list: page.map((row) => this.nftOf(row)), next: list.length > THINGS ? String(page.at(-1)?.id) : null, total };
  }
  way(id: string): Way | null {
    if (!/^\d{1,15}$/.test(id)) return null; const row = this.store.one<NftRow>('SELECT * FROM nfts WHERE id = ?', Number(id)); if (!row) return null;
    const steps = this.store.all<{ sender: string | null; receiver: string; at: number; block: number; hash: string }>('SELECT sender, receiver, at, block, hash FROM steps WHERE nft = ? ORDER BY place', row.id).map(({ sender, receiver, at, block, hash }): Step => ({ from: sender, to: receiver, at, block, hash }));
    // Whoever has the goods in hand at the end gives the NFT back to the chain: then they arrived.
    return { nft: this.nftOf(row), steps, who: this.cubes([...new Set(steps.flatMap(({ from, to }) => (from ? [from, to] : [to])))]), arrived: row.gone === 1 };
  }
  /** What went through more than one hand, the last to move first. */
  ways(): Way[] { return this.once('ways', () => this.store.all<{ nft: number }>('SELECT nft, max(at) AS last FROM steps GROUP BY nft HAVING count(*) > 1 ORDER BY last DESC LIMIT 24').flatMap(({ nft }) => this.way(String(nft)) ?? [])); }
  apps(): App[] {
    return this.once('apps', () => this.store.all<{ id: string; name: string; category: App['category']; developer: string | null; url: string | null; verified: number; attested: number; uses: number; people: number }>('SELECT a.id, a.name, a.category, a.developer, a.url, a.verified, a.attested, count(t.id) AS uses, count(DISTINCT t.sender) AS people FROM apps a LEFT JOIN transfers t ON t.app = a.id GROUP BY a.id ORDER BY uses DESC, a.id LIMIT 500')
      .map((one) => ({ id: one.id, name: one.name, category: one.category, developer: one.developer, url: one.url, verified: one.verified === 1, attested: one.attested === 1, uses: one.uses, people: one.people, sign: null })));
  }

  search(words: string): Found[] {
    const { plain, address, place, block } = readAsked(words); if (!plain) return []; const { store } = this; const out: Found[] = [];
    if (address) { const who = this.find(address); if (who) return [{ kind: 'wallet', who }]; const went = this.transfer(address); return went ? [{ kind: 'transfer', transfer: went }] : []; }
    if (place) { const who = this.find(words); return [{ kind: 'place', place, who }]; }
    for (const token of this.tokens()) if (token.symbol.toLowerCase().startsWith(plain) || (plain.length > 2 && token.name.toLowerCase().includes(plain))) out.push({ kind: 'token', token });
    for (const app of this.apps()) if (readAsked(app.name).plain.includes(plain)) out.push({ kind: 'app', app });
    const bare = calledOf(plain); const form = bare.length > 2 ? `%${like(bare)}%` : `${like(bare)}%`;
    const named = store.all<CubeRow & { said: string; site: number; since: number }>(`SELECT ${CUBE}, n.name AS said, n.site, n.at AS since FROM names n JOIN wallets w ON w.address = n.address WHERE n.name LIKE ? ESCAPE '\\' ORDER BY n.name <> ?, length(n.name), n.name LIMIT 8`, form, `${bare}.bud`);
    for (const row of named) out.push({ kind: 'wallet', who: { ...cubeOf(row), name: row.said } });
    /** What somebody is called in the game is no name of theirs on the chain: whoever has one comes first. */ for (const row of this.once('called', () => store.all<CubeRow>(`SELECT ${CUBE} FROM wallets w WHERE w.called IS NOT NULL`)).filter(({ address, called }) => { const said = plainOf(called ?? ''); return !named.some((one) => one.address === address) && (said.startsWith(bare) || (bare.length > 2 && said.includes(bare))); }).slice(0, 8 - named.length)) out.push({ kind: 'wallet', who: cubeOf(row) }); for (const row of named) if (row.site === 1) out.push({ kind: 'site', site: this.site(row.said, row.address, row.since), who: cubeOf(row) });
    if (plain === 'nft' || plain.length > 2) for (const nft of this.nfts({ words: plain === 'nft' ? undefined : words }).list.slice(0, 12)) out.push({ kind: 'nft', nft });
    const hex = plain.replace(/^0x/, ''); if (/^[0-9a-f]{6,63}$/.test(hex)) for (const row of store.all<CubeRow>(`SELECT ${CUBE} FROM wallets w WHERE w.address >= ? AND w.address < ? LIMIT 8`, hex, `${hex}g`)) if (!out.some((one) => one.kind === 'wallet' && one.who.address === row.address)) out.push({ kind: 'wallet', who: cubeOf(row) });
    if (block !== null) { const row = store.one<{ at: number }>('SELECT at FROM blocks WHERE height = ?', block); if (row) out.push({ kind: 'block', block, at: row.at }); } return out;
  }
}
