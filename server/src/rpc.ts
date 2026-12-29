/**
 * The node, asked over JSON-RPC. It only ever reads: there is no method here
 * that sends something to the chain.
 */
const LONG = 10_000;
/** How many questions are on their way at once. */
export const BESIDE = 6;

/** The node said no. `later` where the same question may be answered in a moment. */
export class NodeError extends Error { readonly later: boolean; constructor(says: string, later: boolean) { super(says); this.name = 'NodeError'; this.later = later; } }

type Reads =
  | 'bud_getStatus' | 'bud_getBlockByNumber' | 'bud_getTransactionReceipt' | 'bud_getBalance' | 'bud_validatorList' | 'bud_hubGetApps'
  | 'bud_socialGetFeed' | 'bud_socialGetPost' | 'bud_bnsReverseResolve' | 'bud_bnsListNamesByOwner' | 'bud_bnsResolveFull';

export class Rpc {
  private id = 0; private free = BESIDE; private readonly waiting: (() => void)[] = []; private readonly url: string; private readonly key: string | null;
  constructor(url: string, key: string | null = null) { this.url = url; this.key = key; }

  private async turn(): Promise<void> { if (this.free > 0) { this.free -= 1; return; } await new Promise<void>((go) => { this.waiting.push(go); }); }
  private done(): void { const next = this.waiting.shift(); if (next) next(); else this.free += 1; }

  async ask<T>(method: Reads, ...params: unknown[]): Promise<T> {
    await this.turn();
    try {
      this.id += 1;
      const answer = await fetch(this.url, {
        method: 'POST', signal: AbortSignal.timeout(LONG), headers: { 'content-type': 'application/json', ...(this.key ? { 'x-api-key': this.key } : {}) },
        body: JSON.stringify({ jsonrpc: '2.0', id: this.id, method, params }),
      }).catch((error: unknown) => { throw new NodeError(`${method}: ${error instanceof Error ? error.message : 'no answer'}`, true); });
      if (!answer.ok) throw new NodeError(`${method}: ${answer.status}`, answer.status === 429 || answer.status >= 500);
      const said = await answer.json().catch(() => null) as { result?: T; error?: { code?: number; message?: string } } | null;
      if (!said) throw new NodeError(`${method}: not JSON`, true);
      if (said.error) { const { message = 'refused' } = said.error; throw new NodeError(`${method}: ${message}`, /too many|rate|busy|timeout/i.test(message)); }
      return said.result as T;
    } finally { this.done(); }
  }
}

// What it answers, and how that is read.
export type RawStatus = { blockNumber: number; finalizedHeight: number; chainId: number };
export type RawTransaction = { hash: string; from: string; to: string; amount: string; fee: string; timestamp: string; type: string };
export type RawBlock = { number: string; hash: string; parentHash: string; producer: string | null; timestamp: string; transactions: RawTransaction[] };
export type RawReceipt = { finality: string | null; grade: string | null } | null;
export type RawValidators = { validators: { address: string; active: boolean; registeredValidatorRole?: boolean; stake: number; selfStake?: number }[] };
export type RawApp = { id: number; name: string; developer: string; category: string; website_url: string; developer_attested: boolean; verified: boolean };
export type RawNft = { id: number; owner: string; author: string | null; object: string; visibility: string; bud?: { name?: unknown; tags?: unknown } | null };
export type RawName = { name: string; is_expired?: boolean };
export type RawSite = { name: string; content?: unknown; is_expired?: boolean } | null;

export const NOBODY = '0'.repeat(64);
/** Without `0x`, in small letters; `null` when it is no address. */
export const bare = (text: unknown): string | null => { if (typeof text !== 'string') return null; const hex = text.replace(/^0x/, '').toLowerCase(); return /^[0-9a-f]{64}$/.test(hex) ? hex : null; };
/** Numbers come as hex text or as they are. */
export function numberOf(said: unknown): bigint {
  if (typeof said === 'number' && Number.isInteger(said) && said >= 0) return BigInt(said);
  if (typeof said === 'string' && /^(0x[0-9a-f]+|\d+)$/i.test(said)) return BigInt(said); throw new NodeError(`not a number: ${String(said).slice(0, 40)}`, false);
}
