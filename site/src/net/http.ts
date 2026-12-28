/** The network as the server of budlum.xyz tells it. Its answers have the words of shared/types.ts, so nothing is translated here. */
import type { Address, App, Block, Box, Claim, Cube, Found, Holders, Land, Live, Nft, Page, Source, Status, Taken, Tie, Token, Transfer, Wallet, Way } from '../../../shared/types.ts';

const LONG = 12_000;
export class Http implements Source {
  readonly example = false; private readonly base: string; constructor(base: string) { this.base = base.replace(/\/+$/, ''); }
  private async ask<T>(path: string, ask: Record<string, string | number | undefined> = {}): Promise<T> {
    const more = new URLSearchParams(); for (const [name, value] of Object.entries(ask)) if (value !== undefined && value !== '') more.set(name, String(value)); const said = more.toString();
    const answer = await fetch(`${this.base}/v1/${path}${said ? `?${said}` : ''}`, { signal: AbortSignal.timeout(LONG), headers: { accept: 'application/json' }, credentials: 'omit' }); if (!answer.ok) throw Object.assign(new Error(`${answer.status}`), { status: answer.status }); return answer.json() as Promise<T>;
  }
  /** What is not there is `null`, and nothing went wrong. */
  private async maybe<T>(path: string): Promise<T | null> { try { return await this.ask<T>(path); } catch (error) { if ((error as { status?: number }).status === 404) return null; throw error; } }
  status = () => this.ask<Status>('status'); tokens = () => this.ask<Token[]>('tokens'); apps = () => this.ask<App[]>('apps'); ways = () => this.ask<Way[]>('ways');
  land = (box: Box) => this.ask<Land>('land', box); /** Whoever keeps very many of them asks for them in parts. */ cubes = async (who: readonly Address[]): Promise<Cube[]> => { const parts: Promise<Cube[]>[] = []; for (let i = 0; i < who.length; i += 60) parts.push(this.ask<Cube[]>('cubes', { who: who.slice(i, i + 60).join(',') })); return (await Promise.all(parts)).flat(); };
  wallet = (who: string) => this.maybe<Wallet>(`wallets/${encodeURIComponent(who)}`); ties = (who: string) => this.ask<Tie[]>(`wallets/${encodeURIComponent(who)}/ties`); holders = (token: string) => this.maybe<Holders>(`tokens/${encodeURIComponent(token)}/holders`);
  transfers = (ask: { who?: string; other?: string; token?: string; before?: string }) => this.ask<Page<Transfer>>('transfers', ask); nfts = (ask: { owner?: string; words?: string; before?: string }) => this.ask<Page<Nft>>('nfts', ask);
  way = (nft: string) => this.maybe<Way>(`nfts/${encodeURIComponent(nft)}/way`); search = (words: string) => this.ask<Found[]>('search', { words }); block = (height: number) => this.maybe<Block>(`blocks/${height}`); transfer = (hash: string) => this.maybe<Transfer>(`transfers/${encodeURIComponent(hash)}`);
  async take(claim: Claim): Promise<Taken> { try { const answer = await fetch(`${this.base}/v1/places`, { method: 'POST', signal: AbortSignal.timeout(LONG), headers: { 'content-type': 'application/json' }, credentials: 'omit', body: JSON.stringify(claim) }); return await answer.json() as Taken; } catch { return { ok: false, why: 'away' }; } }
  watch(tell: (live: Live) => void): () => void { const stream = new EventSource(`${this.base}/v1/live`); stream.addEventListener('block', (event) => { try { tell(JSON.parse((event as MessageEvent<string>).data) as Live); } catch { /* The next one comes in three seconds. */ } }); return () => stream.close(); }
}
