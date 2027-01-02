/**
 * Somebody takes a cube. The proof is made by the wallet and holds without the
 * server: it is signed with both keys of the account, says which cube and when,
 * and can be checked by anybody with wallet/src/lib.rs. It is for the land and
 * not for one of its chains. Beside a Garden app it goes to the chain, where
 * every phone checks it once more and brings it over to each new month; what is
 * kept here then is only what the chain has. Beside a node alone it is kept
 * here.
 */
import { readFileSync } from 'node:fs';
import { inside, HOME, LAND, onLand } from '../../shared/land.ts';
import type { Claim, Cube, Taken } from '../../shared/types.ts';
import { initSync, placed } from '../../site/src/wallet/pkg/wallet.js';
import { CUBE, cubeOf, type CubeRow, type Store } from './store.ts';

/** How long the proof is, how much a clock may go before this one, and how long one stays before one moves again. */
const LONG = 7380; const EARLY = 10 * 60_000; const STAYS = 60 * 60_000;
/** How long one waits until the chain shows it, and how often one looks. */
const SHOWS = 45_000; const LOOKS = 250;
let ready = false;
function begin(): void { if (ready) return; initSync({ module: readFileSync(new URL('../../site/src/wallet/pkg/wallet.wasm', import.meta.url)) }); ready = true; }

/** What came in is a claim, or it is `null`. */
export function readClaim(said: unknown): Claim | null {
  if (typeof said !== 'object' || said === null) return null; const { address, x, y, at, proof } = said as Record<string, unknown>;
  if (typeof address !== 'string' || !/^[0-9a-f]{64}$/.test(address) || typeof x !== 'number' || typeof y !== 'number' || !Number.isInteger(x) || !Number.isInteger(y) || typeof at !== 'number' || !Number.isSafeInteger(at) || at <= 0) return null;
  return typeof proof === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(proof) && proof.length === Math.ceil(LONG / 3) * 4 ? { address, x, y, at, proof } : null;
}
export class Places {
  private readonly store: Store; private readonly now: () => number; /** Hands it to the app beside this server; `null` where there is none. */ private readonly hand: ((claim: Claim) => boolean) | null;
  constructor(store: Store, now: () => number = Date.now, hand: ((claim: Claim) => boolean) | null = null) { this.store = store; this.now = now; this.hand = hand; begin(); }
  /** Where the chain is asked it takes until the next block. */
  async take(claim: Claim): Promise<Taken> {
    if (!this.hand) return this.keep(claim); const no = this.may(claim); if (no) return no; if (!this.hand(claim)) return { ok: false, why: 'away' }; const { address, x, y } = claim;
    for (const end = Date.now() + SHOWS; Date.now() < end;) { const cube = this.cube(address); if (cube && cube.x === x && cube.y === y && cube.claimed) { this.noted(claim); return { ok: true, cube }; } /** Somebody was there a block earlier. */ const now = this.may(claim); if (now) return now; await new Promise((later) => { setTimeout(later, LOOKS); }); } return { ok: false, why: 'away' };
  }
  /** When somebody chose their cube last, as far as it went through here. */
  private noted({ address, x, y, at, proof }: Claim): void { this.store.run('INSERT INTO claims (address, x, y, at, proof) VALUES (?, ?, ?, ?, ?) ON CONFLICT (address) DO UPDATE SET x = excluded.x, y = excluded.y, at = excluded.at, proof = excluded.proof', address, x, y, at, Buffer.from(proof, 'base64')); }
  private cube(address: string): Cube | null { const row = this.store.one<CubeRow>(`SELECT ${CUBE} FROM wallets w WHERE w.address = ?`, address); return row ? cubeOf(row) : null; }
  /** Why it cannot be, by what the chain has; the app beside this server knows the rest, when its owner moved last. */
  private may({ address, x, y, at, proof }: Claim): Taken | null {
    if (!this.store.note('chain')) return { ok: false, why: 'away' }; if (!onLand({ x, y }) || inside({ x, y }, HOME)) return { ok: false, why: 'land' }; if (at - this.now() > EARLY) return { ok: false, why: 'late' }; const there = this.store.one<{ address: string }>('SELECT address FROM wallets WHERE x = ? AND y = ? AND claimed = 1', x, y); if (there && there.address !== address) return { ok: false, why: 'taken' }; const had = this.store.one<{ x: number; y: number; at: number }>('SELECT x, y, at FROM claims WHERE address = ?', address); if (had && (had.x !== x || had.y !== y)) { if (at <= had.at) return { ok: false, why: 'late' }; if (at - had.at < STAYS) return { ok: false, why: 'often' }; }
    const said = Buffer.from(proof, 'base64'); return said.length === LONG && placed(address, LAND, x, y, at, said) ? null : { ok: false, why: 'proof' };
  }
  private keep({ address, x, y, at, proof }: Claim): Taken {
    const { store } = this; const now = this.now(); if (!store.note('chain')) return { ok: false, why: 'away' }; if (!onLand({ x, y }) || inside({ x, y }, HOME)) return { ok: false, why: 'land' }; if (at - now > EARLY) return { ok: false, why: 'late' };
    const said = Buffer.from(proof, 'base64'); if (said.length !== LONG) return { ok: false, why: 'proof' };
    const had = store.one<{ x: number; y: number; at: number }>('SELECT x, y, at FROM claims WHERE address = ?', address); const same = had?.x === x && had.y === y; if (had && at <= had.at && !same) return { ok: false, why: 'late' }; if (had && !same && now - had.at < STAYS) return { ok: false, why: 'often' };
    const own = store.one<{ x: number; y: number }>('SELECT x, y FROM wallets WHERE address = ?', address); if (!(own?.x === x && own.y === y) && !store.free({ x, y })) return { ok: false, why: 'taken' }; if (store.one('SELECT 1 FROM wallets WHERE address = ? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ?', address, HOME.left, HOME.right, HOME.low, HOME.high)) return { ok: false, why: 'land' };
    if (!placed(address, LAND, x, y, at, said)) return { ok: false, why: 'proof' };
    store.whole(() => {
      store.run('INSERT INTO claims (address, x, y, at, proof) VALUES (?, ?, ?, ?, ?) ON CONFLICT (address) DO UPDATE SET x = excluded.x, y = excluded.y, at = excluded.at, proof = excluded.proof', address, x, y, at, said);
      store.run('INSERT INTO wallets (address, x, y, claimed) VALUES (?, ?, ?, 1) ON CONFLICT (address) DO UPDATE SET x = excluded.x, y = excluded.y, claimed = 1', address, x, y);
    });
    const cube = this.cube(address); return cube ? { ok: true, cube } : { ok: false, why: 'away' };
  }
}
