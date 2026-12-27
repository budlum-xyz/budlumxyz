/** The page's side of the wallet that is being opened. */
import type { Ask, Told } from './worker.ts';

type Bare<T> = T extends unknown ? Omit<T, 'id'> : never;
export class Opening {
  private readonly worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); private readonly waits = new Map<number, (told: Told) => void>(); private next = 1;
  constructor() { this.worker.addEventListener('message', (event: MessageEvent<Told>) => { this.waits.get(event.data.id)?.(event.data); this.waits.delete(event.data.id); }); this.worker.addEventListener('error', () => { for (const [id, tell] of this.waits) tell({ id, ok: false }); this.waits.clear(); }); }
  private ask(ask: Bare<Ask>): Promise<Told> { const id = this.next++; return new Promise((tell) => { this.waits.set(id, tell); this.worker.postMessage({ ...ask, id }); }); }
  async fresh(): Promise<{ words: string[]; others: string[]; address: string } | null> { const told = await this.ask({ do: 'fresh' }); return told.ok && told.words && told.others && told.address ? { words: told.words.split(' '), others: told.others.split(' '), address: told.address } : null; }
  async known(words: string): Promise<string | null> { const told = await this.ask({ do: 'known', words }); return told.ok ? told.address ?? null : null; }
  async place(chain: number, x: number, y: number, at: number): Promise<string | null> { const told = await this.ask({ do: 'place', chain, x, y, at }); return told.ok ? told.proof ?? null : null; }
  /** The keys are forgotten. */
  close() { this.worker.terminate(); this.waits.clear(); }
}
