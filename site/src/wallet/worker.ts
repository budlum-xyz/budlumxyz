/**
 * The wallet is opened here, beside the page, so that nothing stands still
 * while its keys are made. The keys never leave this place, and it is closed
 * as soon as the place on the land is signed.
 */
import init, { Opened, others, placed } from './pkg/wallet.js';
import wasm from './pkg/wallet.wasm?url';

export type Ask = { id: number } & ({ do: 'fresh' } | { do: 'known'; words: string } | { do: 'place'; chain: number; x: number; y: number; at: number });
export type Told = { id: number } & ({ ok: true; words?: string; others?: string; address?: string; proof?: string } | { ok: false });
let opened: Opened | null = null; const random = (many: number) => crypto.getRandomValues(new Uint8Array(many)); const ready = init({ module_or_path: wasm });
const text = (bytes: Uint8Array) => { let out = ''; for (let i = 0; i < bytes.length; i += 4096) out += String.fromCharCode(...bytes.subarray(i, i + 4096)); return btoa(out); };
self.addEventListener('message', (event: MessageEvent<Ask>) => {
  const ask = event.data; const tell = (told: Told) => self.postMessage(told);
  void ready.then(() => {
    if (ask.do === 'fresh') { opened?.free(); const bytes = random(32); opened = Opened.fresh(bytes); bytes.fill(0); tell({ id: ask.id, ok: true, words: opened.words(), others: others(random(32)), address: opened.address() }); return; }
    if (ask.do === 'known') { opened?.free(); opened = null; opened = Opened.known(ask.words.trim().toLowerCase().split(/\s+/).join(' ')); tell({ id: ask.id, ok: true, address: opened.address() }); return; }
    if (!opened) { tell({ id: ask.id, ok: false }); return; } const proof = opened.place(ask.chain, ask.x, ask.y, ask.at, random(32)); tell({ id: ask.id, ok: placed(opened.address(), ask.chain, ask.x, ask.y, ask.at, proof), address: opened.address(), proof: text(proof) } as Told);
  }).catch(() => tell({ id: ask.id, ok: false }));
});
