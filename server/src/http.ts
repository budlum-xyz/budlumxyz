/** The questions of the page, over HTTP: every path, what may stand in it, and how often somebody may ask. */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Live, Taken } from '../../shared/types.ts';
import { FAR } from '../../shared/land.ts';
import type { Answers } from './answer.ts';
import { type Places, readClaim } from './places.ts';

/** So many questions at once and so many a second; for taking places so many an hour. */
const BURST = 160; const EACH = 40; const CLAIMS = 12;
/** Pages that listen: altogether, and from one address. */
const LISTEN = 4000; const LISTEN_EACH = 12;
const BODY = 16_384; const WIDE = 400;

class Bad extends Error { readonly code: number; constructor(code: number, says: string) { super(says); this.code = code; } }
/** `//` is a path as well, and not the beginning of a name. */
const urlOf = (said: string): URL => { try { return new URL(said.startsWith('/') ? `http://land${said}` : said, 'http://land'); } catch { throw new Bad(400, 'the path cannot be read'); } };
/** Drops that fill up again: whoever asks takes one. */
class Buckets {
  private readonly all = new Map<string, { left: number; at: number }>(); private readonly most: number; private readonly each: number; constructor(most: number, perSecond: number) { this.most = most; this.each = perSecond; }
  take(who: string, now = Date.now()): boolean { const had = this.all.get(who) ?? { left: this.most, at: now }; had.left = Math.min(this.most, had.left + ((now - had.at) / 1000) * this.each); had.at = now; const ok = had.left >= 1; if (ok) had.left -= 1; this.all.set(who, had); return ok; }
  sweep(now = Date.now()): void { for (const [who, { left, at }] of this.all) if (left + ((now - at) / 1000) * this.each >= this.most) this.all.delete(who); }
}

/** What is answered out of is read anew for each question: every month it is another. */
export type Serves = { /** `null` as long as there is no chain to answer out of. */ answers: Answers | null; places: Places | null; watch: (tell: (live: Live) => void) => () => void; /** Whether the node still answers. */ well: () => { ok: boolean; block: number; heard: number }; proxies?: number; say?: (text: string) => void };
export function serve(now_: Serves): { server: Server; close: () => Promise<void> } {
  const { watch, well, proxies = 0, say = () => undefined } = now_;
  const asks = new Buckets(BURST, EACH); const claims = new Buckets(CLAIMS, CLAIMS / 3600); const listeners = new Map<ServerResponse, string>();
  // Behind a proxy the last address it wrote is the one that asked; whatever stands before it anybody could have written.
  const whoAsks = (request: IncomingMessage) => { const own = request.socket.remoteAddress ?? ''; if (!proxies) return own; const said = String(request.headers['x-forwarded-for'] ?? '').split(',').map((one) => one.trim()).filter(Boolean); return said.at(-proxies) ?? own; };
  const heads = (response: ServerResponse, more: Record<string, string> = {}) => { for (const [name, value] of Object.entries({ 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'", 'cross-origin-resource-policy': 'cross-origin', ...more })) response.setHeader(name, value); };
  const tell = (response: ServerResponse, code: number, what: unknown, keep = 'no-store') => { const text = JSON.stringify(what); heads(response, { 'content-type': 'application/json; charset=utf-8', 'cache-control': keep, 'content-length': String(Buffer.byteLength(text)) }); response.writeHead(code).end(text); };

  function look(path: readonly string[], ask: URLSearchParams): { what: unknown; keep: string } {
    const text = (name: string, most = 120) => { const said = ask.get(name); if (said === null || said === '') return undefined; if (said.length > most) throw new Bad(400, `${name} is too long`); return said; };
    const number = (name: string) => { const said = ask.get(name); if (said === null || !/^-?\d{1,8}$/.test(said)) throw new Bad(400, `${name} has to be a whole number`); return Number(said); };
    const found = (what: unknown, keep = 'public, max-age=2') => { if (what === null) throw new Bad(404, 'there is no such thing'); return { what, keep }; };
    const [at, one, two] = path; const long = path.length; const { answers } = now_; if (!answers) throw new Bad(503, 'there is no chain yet');
    if (long === 1) switch (at) {
      case 'status': return found(answers.status(), 'public, max-age=1');
      case 'tokens': return found(answers.tokens(), 'public, max-age=5'); case 'apps': return found(answers.apps(), 'public, max-age=15'); case 'ways': return found(answers.ways(), 'public, max-age=5');
      case 'land': { const box = { left: number('left'), right: number('right'), low: number('low'), high: number('high') }; if (box.right < box.left || box.high < box.low || box.right - box.left > WIDE || box.high - box.low > WIDE || Math.max(...Object.values(box).map(Math.abs)) > FAR + WIDE) throw new Bad(400, `the land is told in pieces of at most ${WIDE}`); return found(answers.land(box)); }
      case 'cubes': { const who = (text('who', 13_000) ?? '').split(',').filter((address) => /^[0-9a-f]{64}$/.test(address)); if (who.length > 200) throw new Bad(400, 'at most 200 at once'); return found(answers.cubes(who)); }
      case 'transfers': return found(answers.transfers({ who: text('who'), other: text('other'), token: text('token', 24), before: text('before', 16) }), 'public, max-age=1');
      case 'nfts': return found(answers.nfts({ owner: text('owner'), words: text('words'), before: text('before', 16) })); case 'search': return found(answers.search(text('words') ?? ''));
      default: throw new Bad(404, 'there is no such path');
    }
    if (long === 2 && one) switch (at) { case 'wallets': return found(answers.wallet(one), 'public, max-age=1'); case 'transfers': return found(answers.transfer(one)); case 'blocks': return found(/^\d{1,12}$/.test(one) ? answers.block(Number(one)) : null); default: throw new Bad(404, 'there is no such path'); }
    if (long === 3 && one) { if (at === 'wallets' && two === 'ties') return found(answers.ties(one)); if (at === 'tokens' && two === 'holders') return found(answers.holders(one), 'public, max-age=5'); if (at === 'nfts' && two === 'way') return found(answers.way(one)); } throw new Bad(404, 'there is no such path');
  }
  const bodyOf = (request: IncomingMessage) => new Promise<unknown>((go, no) => {
    // Whoever sends too much is told so: the rest is read and forgotten, for a while.
    const all: Buffer[] = []; let long = 0; request.on('data', (part: Buffer) => { long += part.length; if (long <= BODY) { all.push(part); return; } all.length = 0; no(new Bad(413, 'too much')); if (long > BODY * 64) request.destroy(); });
    request.on('end', () => { try { go(JSON.parse(Buffer.concat(all).toString('utf8'))); } catch { no(new Bad(400, 'not JSON')); } }); request.on('error', () => no(new Bad(400, 'cut off')));
  });
  const listen = (request: IncomingMessage, response: ServerResponse, who: string) => {
    if (listeners.size >= LISTEN || [...listeners.values()].filter((one) => one === who).length >= LISTEN_EACH) throw new Bad(503, 'too many listen already');
    heads(response, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); response.writeHead(200); if (request.method === 'HEAD') { response.end(); return; } response.write('retry: 4000\n\n'); listeners.set(response, who); response.on('close', () => listeners.delete(response));
  };

  const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000, maxHeaderSize: 16_384 }, (request, response) => {
    void (async () => {
      const who = whoAsks(request); const { pathname, searchParams } = urlOf(request.url ?? '/'); const path = pathname.split('/').filter(Boolean).map((part) => { try { return decodeURIComponent(part); } catch { throw new Bad(400, 'the path cannot be read'); } }); if (pathname.length > 400) throw new Bad(414, 'the path is too long');
      if (request.method === 'OPTIONS') { heads(response, { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' }); response.writeHead(204).end(); return; }
      if (path[0] === 'health' && path.length === 1) { const now = well(); tell(response, now.ok ? 200 : 503, now); return; } if (path.shift() !== 'v1') throw new Bad(404, 'there is no such path'); if (!asks.take(who)) throw new Bad(429, 'too often');
      if (request.method === 'POST' && path.length === 1 && path[0] === 'places') {
        if (!/^application\/json\b/.test(request.headers['content-type'] ?? '')) throw new Bad(415, 'JSON is needed'); const claim = readClaim(await bodyOf(request)); if (!claim) throw new Bad(400, 'that is no claim'); if (!claims.take(who)) { tell(response, 429, { ok: false, why: 'often' }); return; }
        const taken: Taken = await (now_.places?.take(claim) ?? { ok: false, why: 'away' }); tell(response, taken.ok ? 200 : 409, taken); return;
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') throw new Bad(405, 'only read'); if (path[0] === 'live' && path.length === 1) { listen(request, response, who); return; } const { what, keep } = look(path, searchParams); tell(response, 200, what, keep);
    })().catch((error: unknown) => {
      if (response.headersSent) { response.end(); return; } if (error instanceof Bad) { if (error.code === 429) response.setHeader('retry-after', '2'); if (error.code === 413) response.setHeader('connection', 'close'); tell(response, error.code, { error: error.message }); return; } say(error instanceof Error ? error.stack ?? error.message : String(error)); tell(response, 500, { error: 'something went wrong here' });
    });
  });
  const stop = watch((live) => { const text = `event: block\nid: ${live.block}\ndata: ${JSON.stringify(live)}\n\n`; for (const response of listeners.keys()) if (!response.write(text) && response.writableLength > 1_000_000) response.destroy(); });
  const beat = setInterval(() => { for (const response of listeners.keys()) response.write(': still here\n\n'); asks.sweep(); claims.sweep(); }, 20_000); beat.unref();
  return { server, close: () => new Promise((go) => { stop(); clearInterval(beat); for (const response of listeners.keys()) response.end(); listeners.clear(); server.close(() => go()); server.closeAllConnections(); }) };
}
