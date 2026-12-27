/**
 * Somebody takes a cube. The proof is made by the wallet and holds without the
 * server: it is signed with both keys of the account, says which chain, which
 * cube and when, and can be checked by anybody with wallet/src/lib.rs.
 */
import { readFileSync } from 'node:fs';
import { inside, HOME, onLand } from '../../shared/land.ts';
import type { Claim, Taken } from '../../shared/types.ts';
import { initSync, placed } from '../../site/src/wallet/pkg/wallet.js';
import { CUBE, cubeOf, type CubeRow, type Store } from './store.ts';

/** How long the proof is, how old it may be, and how long one stays before one moves again. */
const LONG = 7380; const OLD = 10 * 60_000; const STAYS = 60 * 60_000;
let ready = false;
function begin(): void { if (ready) return; initSync({ module: readFileSync(new URL('../../site/src/wallet/pkg/wallet.wasm', import.meta.url)) }); ready = true; }

/** What came in is a claim, or it is `null`. */
export function readClaim(said: unknown): Claim | null {
  if (typeof said !== 'object' || said === null) return null; const { address, x, y, at, proof } = said as Record<string, unknown>;
  if (typeof address !== 'string' || !/^[0-9a-f]{64}$/.test(address) || typeof x !== 'number' || typeof y !== 'number' || !Number.isInteger(x) || !Number.isInteger(y) || typeof at !== 'number' || !Number.isSafeInteger(at) || at <= 0) return null;
  return typeof proof === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(proof) && proof.length === Math.ceil(LONG / 3) * 4 ? { address, x, y, at, proof } : null;
}
export class Places {
  private readonly store: Store; private readonly now: () => number;
  constructor(store: Store, now: () => number = Date.now) { this.store = store; this.now = now; begin(); }
  take({ address, x, y, at, proof }: Claim): Taken {
    const { store } = this; const now = this.now(); const chain = Number(store.note('chain') ?? 0); if (!chain) return { ok: false, why: 'away' }; if (!onLand({ x, y }) || inside({ x, y }, HOME)) return { ok: false, why: 'land' }; if (Math.abs(now - at) > OLD) return { ok: false, why: 'late' };
    const said = Buffer.from(proof, 'base64'); if (said.length !== LONG) return { ok: false, why: 'proof' };
    const had = store.one<{ x: number; y: number; at: number }>('SELECT x, y, at FROM claims WHERE address = ?', address); const same = had?.x === x && had.y === y; if (had && !same && now - had.at < STAYS) return { ok: false, why: 'often' }; if (had && at <= had.at && !same) return { ok: false, why: 'late' };
    const own = store.one<{ x: number; y: number }>('SELECT x, y FROM wallets WHERE address = ?', address); if (!(own?.x === x && own.y === y) && !store.free({ x, y })) return { ok: false, why: 'taken' }; if (store.one('SELECT 1 FROM wallets WHERE address = ? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ?', address, HOME.left, HOME.right, HOME.low, HOME.high)) return { ok: false, why: 'land' };
    if (!placed(address, chain, x, y, at, said)) return { ok: false, why: 'proof' };
    store.whole(() => {
      store.run('INSERT INTO claims (address, x, y, at, proof) VALUES (?, ?, ?, ?, ?) ON CONFLICT (address) DO UPDATE SET x = excluded.x, y = excluded.y, at = excluded.at, proof = excluded.proof', address, x, y, at, said);
      store.run('INSERT INTO wallets (address, x, y, claimed) VALUES (?, ?, ?, 1) ON CONFLICT (address) DO UPDATE SET x = excluded.x, y = excluded.y, claimed = 1', address, x, y);
    });
    const row = store.one<CubeRow>(`SELECT ${CUBE} FROM wallets w WHERE w.address = ?`, address); return row ? { ok: true, cube: cubeOf(row) } : { ok: false, why: 'away' };
  }
}
