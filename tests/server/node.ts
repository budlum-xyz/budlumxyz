/** A node for the tests: it answers with what a real devnet node of Budlum said (tests/fixtures), and can be made to change its mind. */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gunzipSync } from 'node:zlib';
import type { RawApp, RawBlock, RawNft, RawReceipt, RawStatus, RawTransaction, RawValidators } from '../../server/src/rpc.ts';

type Said = { status: RawStatus; blocks: RawBlock[]; receipts: Record<string, RawReceipt>; balances: Record<string, string>; validators: RawValidators };
export const said = JSON.parse(gunzipSync(readFileSync(new URL('../fixtures/node.json.gz', import.meta.url))).toString('utf8')) as Said;
export const word = (n: number) => n.toString(16).padStart(64, '0');
/** `no` is meant; everything else may be answered in a moment. */
export type Trouble = 'often' | 'down' | 'cut' | 'rubbish' | 'busy' | 'no';

export class FakeNode {
  chain = 45262; settled = 0; blocks: RawBlock[]; receipts: Record<string, RawReceipt>; balances: Record<string, string>; validators: RawValidators = structuredClone(said.validators); apps: RawApp[] = []; nfts: RawNft[] = []; names: Record<string, string[]> = {}; sites = new Set<string>(); /** Says no to everything. */ away = false; asked = 0; url = '';
  /** What goes wrong with a question, or nothing: too many of them, no answer, a line that is cut, something that is no answer, or a no in words. */ trouble: ((method: string, params: unknown[]) => Trouble | null) | null = null;
  private readonly server = createServer((request, response) => {
    let text = ''; request.on('data', (part: Buffer) => { text += part.toString('utf8'); }); request.on('end', () => {
      this.asked += 1; if (this.away) { response.writeHead(503).end(); return; } const { id, method, params } = JSON.parse(text) as { id: number; method: string; params: unknown[] };
      const trouble = this.trouble?.(method, params) ?? null; if (trouble === 'cut') { request.socket.destroy(); return; } if (trouble === 'often') { response.writeHead(429).end(); return; } if (trouble === 'down') { response.writeHead(502).end('<html>bad gateway</html>'); return; } if (trouble === 'rubbish') { response.end('<html>'); return; } if (trouble === 'busy') { response.end(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32005, message: 'Too many requests' } })); return; } if (trouble === 'no') { response.end(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: `${method} is not known` } })); return; }
      const result = this.answer(method, params);
      response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(result === undefined ? { jsonrpc: '2.0', id, error: { code: -32601, message: `${method} is not known` } } : { jsonrpc: '2.0', id, result }));
    });
  });
  constructor(many = said.blocks.length) { this.blocks = structuredClone(said.blocks.slice(0, many)); this.receipts = structuredClone(said.receipts); this.balances = { ...said.balances }; }
  async open(): Promise<this> { await new Promise<void>((go) => { this.server.listen(0, '127.0.0.1', go); }); this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`; return this; }
  async close(): Promise<void> { this.server.closeAllConnections(); await new Promise<void>((go) => { this.server.close(() => go()); }); }

  private answer(method: string, params: unknown[]): unknown {
    const who = String(params[0] ?? '').replace(/^0x/, '');
    switch (method) {
      case 'bud_getStatus': return { blockNumber: this.blocks.length - 1, chainId: this.chain, finalizedHeight: this.settled, mempoolSize: 0, baseFee: 1 };
      case 'bud_getBlockByNumber': return this.blocks[Number(params[0])] ?? null; case 'bud_getTransactionReceipt': return this.receipts[String(params[0])] ?? null; case 'bud_getBalance': return this.balances[who] ?? '0x0'; case 'bud_validatorList': return this.validators;
      case 'bud_hubGetApps': return this.apps.slice(Number(params[0]), Number(params[0]) + Number(params[1])); case 'bud_socialGetFeed': return this.nfts.slice(-Number(params[0])).reverse(); case 'bud_socialGetPost': return this.nfts.find((one) => one.id === params[0]) ?? null;
      case 'bud_bnsReverseResolve': return this.names[who]?.[0] ?? null; case 'bud_bnsListNamesByOwner': return (this.names[who] ?? []).map((name) => ({ name, is_expired: false })); case 'bud_bnsResolveFull': return { name: params[0], content: this.sites.has(String(params[0])) ? { digest: '0x1' } : null, is_expired: false }; default: return undefined;
    }
  }
  /** One more block, with these in it. */
  make(went: (Partial<RawTransaction> & { from: string; to: string })[] = [], salt = 0): RawBlock {
    const height = this.blocks.length; const last = this.blocks.at(-1); const block: RawBlock = {
      number: `0x${height.toString(16)}`, hash: `0x${word(height * 1000 + 7 + salt)}`, parentHash: last?.hash ?? `0x${word(0)}`, producer: last?.producer ?? null, timestamp: `0x${(1_798_360_000_000 + height * 3000).toString(16)}`,
      transactions: went.map((one, i) => ({ hash: `0x${word(height * 100_000 + i * 10 + salt + 1)}`, amount: '0xf4240', fee: '0x1', timestamp: `0x${(1_798_360_000_000 + height * 3000).toString(16)}`, type: 'Transfer', ...one })),
    }; this.blocks.push(block); return block;
  }
}
