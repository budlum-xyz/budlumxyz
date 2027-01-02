/**
 * The Garden app beside this server: `garden-node` from the repository of
 * budlum.com, a validator of the testnet like every phone, without a window.
 * It is asked what every page of budlum.xyz may ask the app of its visitor, and
 * nothing else. Who stands where it says ready, for every phone comes to the
 * same; the rest the node behind it answers. The other way round goes only what
 * somebody took on the page: one file for each, which the app brings to the
 * chain.
 */
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Claim, Role } from '../../shared/types.ts';
import { type Asks, NodeError, type Reads } from './rpc.ts';

const LONG = 10_000; /** So many questions go together. */ const TOGETHER = 64;
/** How the app says it (garden/ffi/src/land.rs and out.rs there). */
type Lot = [address: string, x: number, y: number, role: 'p' | 'v' | 'd', called: string | null, own: 0 | 1, sum: string, many: number];
const ROLES: Readonly<Record<Lot[3], Role>> = { p: 'person', v: 'validator', d: 'developer' };
/** Somebody on the land, as the chain has them. */
export type Stands = { address: string; x: number; y: number; role: Role; called: string | null; claimed: boolean };
/** Which chain it is on, and the month that is of. `door` is the key that gives everybody their first coins: it is nobody's wallet. */
export type Month = { chain: string; month: string; door: string | null };
type Waits = { method: Reads; params: unknown[]; go: (what: unknown) => void; no: (error: unknown) => void };

export class Door implements Asks {
  private readonly url: string; private readonly places: string | null; private waits: Waits[] = []; private soon: NodeJS.Immediate | null = null;
  constructor(url: string, places: string | null = null) { this.url = `${url.replace(/\/+$/, '')}/v1/net`; this.places = places; if (places) mkdirSync(places, { recursive: true }); }

  private async say<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const answer = await fetch(this.url, { method: 'POST', signal: AbortSignal.timeout(LONG), headers: { 'content-type': 'application/json', origin: 'https://budlum.xyz' }, body: JSON.stringify({ method, params }) }).catch((error: unknown) => { throw new NodeError(`${method}: ${error instanceof Error ? error.message : 'no answer'}`, true); });
    const said = await answer.json().catch(() => null) as { result?: T; error?: { code?: string } } | null; if (answer.ok && said?.result !== undefined) return said.result; throw new NodeError(`${method}: ${said?.error?.code ?? answer.status}`, true);
  }
  /** What the node is asked. All questions of one moment go together. */
  ask<T>(method: Reads, ...params: unknown[]): Promise<T> { return new Promise<T>((go, no) => { this.waits.push({ method, params, go: go as (what: unknown) => void, no }); this.soon ??= setImmediate(() => { this.soon = null; for (const all = this.waits.splice(0); all.length;) void this.send(all.splice(0, TOGETHER)); }); }); }
  private async send(all: Waits[]): Promise<void> {
    try { const { answers } = await this.say<{ answers: { result?: unknown; error?: string }[] }>('net.ask', { asks: all.map(({ method, params }) => [method, params]) }); all.forEach(({ method, go, no }, i) => { const said = answers[i]; if (said && 'result' in said) go(said.result); else { const why = said?.error ?? 'no answer'; no(new NodeError(`${method}: ${why}`, /^node:|too many|rate|busy|timeout|timed out/i.test(why))); } }); } catch (error) { for (const { no } of all) no(error); }
  }
  /** As long as the app is only joining there is no chain yet: then one asks again. */
  async month(): Promise<Month> { const { chain_id, month, height, door } = await this.say<{ chain_id: string; month: string; height: number | null; door?: string | null }>('net.status'); if (height === null) throw new NodeError('the app has no chain yet', true); return { chain: chain_id, month, door: door ?? null }; }
  /** Everybody, in the order they came. */
  async stands(): Promise<Stands[]> { const all: Stands[] = []; for (;;) { const { wallets, total } = await this.say<{ wallets: Lot[]; total: number }>('net.wallets', { from: all.length }); for (const [address, x, y, role, called, own] of wallets) all.push({ address, x, y, role: ROLES[role] ?? 'person', called, claimed: own === 1 }); if (!wallets.length || all.length >= total) return all; } }
  /** The app brings it to the chain. It is written under another name first, so that nobody reads half of it. */
  hand({ address, x, y, at, proof }: Claim): boolean { if (!this.places) return false; const file = join(this.places, `${address}.json`); writeFileSync(`${file}.new`, JSON.stringify({ whose: address, at: [x, y], when: at, proof })); renameSync(`${file}.new`, file); return true; }
}
