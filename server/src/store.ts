/**
 * Everything that is kept, in one SQLite file. What came from the chain can be
 * read again from the chain; only `claims` cannot, the places people took and
 * the proofs with which they took them.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import { canTake, keyOf, placeFor, TEAM } from '../../shared/land.ts';
import type { Cube, Grade, Kind, Place, Role, Tile, Transfer } from '../../shared/types.ts';

const TABLES = `
CREATE TABLE IF NOT EXISTS notes (name TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS blocks (height INTEGER PRIMARY KEY, hash TEXT NOT NULL, parent TEXT NOT NULL, at INTEGER NOT NULL, producer TEXT, grade TEXT NOT NULL DEFAULT 'block');
CREATE TABLE IF NOT EXISTS transfers (
  id INTEGER PRIMARY KEY, hash TEXT NOT NULL UNIQUE, block INTEGER NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, sender TEXT NOT NULL, receiver TEXT NOT NULL,
  token TEXT NOT NULL, amount INTEGER NOT NULL, fee INTEGER NOT NULL, app TEXT, nft TEXT, grade TEXT NOT NULL DEFAULT 'block', asked INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS transfers_block ON transfers (block);
CREATE INDEX IF NOT EXISTS transfers_sender ON transfers (sender, id);
CREATE INDEX IF NOT EXISTS transfers_receiver ON transfers (receiver, id);
CREATE INDEX IF NOT EXISTS transfers_open ON transfers (block) WHERE grade <> 'triple';
CREATE INDEX IF NOT EXISTS transfers_app ON transfers (app, sender) WHERE app IS NOT NULL;
CREATE INDEX IF NOT EXISTS transfers_uses ON transfers (sender, app, at) WHERE app IS NOT NULL;
CREATE TABLE IF NOT EXISTS wallets (address TEXT PRIMARY KEY, x INTEGER NOT NULL, y INTEGER NOT NULL, claimed INTEGER NOT NULL DEFAULT 0, name TEXT, role TEXT NOT NULL DEFAULT 'person', balance INTEGER NOT NULL DEFAULT 0, stake INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS wallets_place ON wallets (x, y);
CREATE INDEX IF NOT EXISTS wallets_name ON wallets (name) WHERE name IS NOT NULL;
CREATE INDEX IF NOT EXISTS wallets_balance ON wallets (balance);
CREATE TABLE IF NOT EXISTS names (name TEXT PRIMARY KEY, address TEXT NOT NULL, site INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS names_address ON names (address);
CREATE TABLE IF NOT EXISTS claims (address TEXT PRIMARY KEY, x INTEGER NOT NULL, y INTEGER NOT NULL, at INTEGER NOT NULL, proof BLOB NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS apps (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, developer TEXT, url TEXT, verified INTEGER NOT NULL, attested INTEGER NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS apps_developer ON apps (developer);
CREATE TABLE IF NOT EXISTS nfts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, plain TEXT NOT NULL, tags TEXT NOT NULL, owner TEXT NOT NULL, author TEXT NOT NULL, at INTEGER NOT NULL, object TEXT NOT NULL, open INTEGER NOT NULL, gone INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS nfts_owner ON nfts (owner);
CREATE TABLE IF NOT EXISTS steps (nft INTEGER NOT NULL, place INTEGER NOT NULL, sender TEXT, receiver TEXT NOT NULL, at INTEGER NOT NULL, block INTEGER NOT NULL, hash TEXT NOT NULL, PRIMARY KEY (nft, place)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS owed (who TEXT PRIMARY KEY, name INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS doubts (nft INTEGER PRIMARY KEY);
`;

export type Row = Record<string, string | number | bigint | null | Uint8Array>;
export class Store {
  private readonly db: DatabaseSync; private readonly known = new Map<string, StatementSync>();
  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true }); this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 4000; PRAGMA temp_store = MEMORY;'); this.db.exec(TABLES);
  }
  close(): void { this.known.clear(); this.db.close(); }

  private said(sql: string): StatementSync { let had = this.known.get(sql); if (!had) { had = this.db.prepare(sql); this.known.set(sql, had); } return had; }
  one<T = Row>(sql: string, ...values: SQLInputValue[]): T | undefined { return this.said(sql).get(...values) as T | undefined; }
  all<T = Row>(sql: string, ...values: SQLInputValue[]): T[] { return this.said(sql).all(...values) as T[]; }
  run(sql: string, ...values: SQLInputValue[]): number { return Number(this.said(sql).run(...values).changes); }
  /** All of it or nothing. */
  whole<T>(work: () => T): T { this.db.exec('BEGIN IMMEDIATE'); try { const out = work(); this.db.exec('COMMIT'); return out; } catch (error) { this.db.exec('ROLLBACK'); throw error; } }
  note(name: string): string | null { return this.one<{ value: string }>('SELECT value FROM notes WHERE name = ?', name)?.value ?? null; }
  write(name: string, value: string): void { this.run('INSERT INTO notes (name, value) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET value = excluded.value', name, value); }

  // The land.
  /** Whether a cube is free: nobody stands on it, no application does, and it is not on the team's screen. */
  free({ x, y }: Place): boolean {
    return canTake({ x, y }) && !this.one('SELECT 1 FROM wallets WHERE x = ? AND y = ?', x, y) && !this.one('SELECT 1 FROM apps WHERE ? BETWEEN x AND x + 1 AND ? BETWEEN y AND y + 1', x, y);
  }
  /** Somebody is seen on the chain for the first time, and stands where their address says. */
  meet(address: string): boolean {
    if (this.one('SELECT 1 FROM wallets WHERE address = ?', address)) return false;
    const { x, y } = placeFor(address, (place) => this.free(place)); this.run('INSERT INTO wallets (address, x, y) VALUES (?, ?, ?)', address, x, y); return true;
  }
  /** The team stands on its own cubes, in the order it was named in. */
  settle(team: readonly string[]): void {
    team.slice(0, TEAM.length).forEach((address, i) => {
      const spot = TEAM[i]; if (!spot) return; this.run('UPDATE wallets SET x = -9000000 - ?, y = 0 WHERE x = ? AND y = ? AND address <> ?', i, spot.x, spot.y, address);
      this.run('INSERT INTO wallets (address, x, y, claimed) VALUES (?, ?, ?, 1) ON CONFLICT (address) DO UPDATE SET x = excluded.x, y = excluded.y, claimed = 1', address, spot.x, spot.y);
    });
    for (const { address } of this.all<{ address: string }>('SELECT address FROM wallets WHERE x <= -9000000')) { this.run('DELETE FROM wallets WHERE address = ?', address); this.meet(address); }
  }
}

/** A wallet as the page wants it. `e.held` says whether it owns an NFT. */
export const CUBE = `w.address, w.x, w.y, w.claimed, w.name, w.role, (w.balance = 0 AND w.stake = 0 AND NOT EXISTS (SELECT 1 FROM nfts n WHERE n.owner = w.address AND n.gone = 0)) AS empty`;
export type CubeRow = { address: string; x: number; y: number; claimed: number; name: string | null; role: Role; empty: number };
export const cubeOf = (row: CubeRow): Cube => ({ address: row.address, x: row.x, y: row.y, claimed: row.claimed === 1, name: row.name, role: row.role, empty: row.empty === 1 });
/** The amount is read as text: a sum may be larger than a number holds exactly. */
export const WENT = `t.id, t.hash, t.block, t.at, t.kind, t.sender, t.receiver, t.token, CAST(t.amount AS TEXT) AS amount, CAST(t.fee AS TEXT) AS fee, t.app, t.nft, t.grade`;
export type WentRow = { id: number; hash: string; block: number; at: number; kind: Kind; sender: string; receiver: string; token: string; amount: string; fee: string; app: string | null; nft: string | null; grade: Grade };
export const wentOf = (row: WentRow): Transfer => ({ hash: row.hash, block: row.block, at: row.at, kind: row.kind, from: row.sender, to: row.receiver, token: row.token, amount: row.amount, fee: row.fee, app: row.app, nft: row.nft || null, grade: row.grade });

/** The team's cubes that no wallet stands on yet: they are the team's all the same. */
export function teamLeft(taken: ReadonlySet<number>): Cube[] { return TEAM.filter(({ x, y }) => !taken.has(keyOf(x, y))).map(({ x, y, role }) => ({ address: '', name: null, x, y, role, empty: false, claimed: true })); }
export type { Tile };
