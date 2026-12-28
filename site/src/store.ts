/**
 * What is open on the page, and what somebody keeps. Everything that can be
 * open has an address, behind the `#`, so that it can be sent to somebody and
 * the way back works. What is kept, stays in this browser.
 */
import { useSyncExternalStore } from 'react';
import { readAsked } from '../../shared/asked.ts';
import type { Cube } from '../../shared/types.ts';

export type Part = 'all' | 'tokens' | 'transfers';
export type View =
  | { at: 'land' } | { at: 'wallet'; who: string; part: Part } | { at: 'transfer'; hash: string; who: string | null } | { at: 'map'; who: string; near: string | null } | { at: 'token'; token: string; near: string | null }
  | { at: 'found'; words: string } | { at: 'nfts'; owner: string | null } | { at: 'nft'; id: string }
  | { at: 'place'; x: number; y: number } | { at: 'open'; x: number; y: number } | { at: 'known'; x: number | null; y: number | null }
  | { at: 'go' } | { at: 'market'; price: boolean } | { at: 'ecosystem'; open: boolean } | { at: 'participation' } | { at: 'own' };

const safe = encodeURIComponent; const whole = (word: string | undefined) => (word !== undefined && /^-?\d{1,7}$/.test(word) ? Number(word) : null);
export function addressOf(view: View): string {
  switch (view.at) {
    case 'land': return ''; case 'wallet': return `wallet/${safe(view.who)}${view.part === 'all' ? '' : `/${view.part}`}`; case 'transfer': return `transfer/${safe(view.hash)}${view.who ? `/${safe(view.who)}` : ''}`; case 'map': return `map/${safe(view.who)}${view.near ? `/${safe(view.near)}` : ''}`; case 'token': return `token/${safe(view.token)}${view.near ? `/${safe(view.near)}` : ''}`;
    case 'found': return `search/${safe(view.words)}`; case 'nfts': return view.owner ? `nfts/${safe(view.owner)}` : 'nfts'; case 'nft': return `nft/${safe(view.id)}`;
    case 'place': return `at/${view.x},${view.y}`; case 'open': return `open/${view.x},${view.y}`; case 'known': return view.x === null ? 'known' : `known/${view.x},${view.y}`; case 'market': return view.price ? 'market/price' : 'market'; case 'ecosystem': return view.open ? 'ecosystem/garden' : 'ecosystem'; default: return view.at;
  }
}
export function readAddress(hash: string): View {
  const [at, ...rest] = hash.replace(/^#?\/?/, '').split('/').map((part) => { try { return decodeURIComponent(part); } catch { return ''; } }); const [one, two] = rest; const [x, y] = (one ?? '').split(',').map(whole); const land: View = { at: 'land' };
  switch (at) {
    case 'wallet': return one ? { at, who: one, part: two === 'tokens' || two === 'transfers' ? two : 'all' } : land; case 'transfer': return one ? { at, hash: one, who: two || null } : land; case 'map': return one ? { at, who: one, near: two || null } : land; case 'token': return one ? { at, token: one, near: two || null } : land;
    // What was written on the way in the first version of the page still leads somewhere.
    case 'transfers': return one ? { at: 'wallet', who: one, part: 'transfers' } : land;
    case 'search': return one ? { at: 'found', words: one } : land; case 'nfts': return { at, owner: one || null }; case 'nft': return one ? { at, id: one } : land;
    case 'at': return x !== null && y !== null && x !== undefined && y !== undefined ? { at: 'place', x, y } : land; case 'open': return x !== null && y !== null && x !== undefined && y !== undefined ? { at, x, y } : land; case 'known': return { at, x: x ?? null, y: y ?? null };
    case 'go': case 'participation': case 'own': return { at }; case 'market': return { at, price: one === 'price' }; case 'ecosystem': return { at, open: one === 'garden' }; default: return land;
  }
}
/** Where the cross leads when nothing was open before: one step back towards the land. */
export function outOf(view: View): View {
  switch (view.at) {
    case 'wallet': return view.part === 'all' ? { at: 'land' } : { ...view, part: 'all' }; case 'transfer': return view.who ? { at: 'wallet', who: view.who, part: 'transfers' } : { at: 'land' }; case 'map': return view.near ? { ...view, near: null } : { at: 'wallet', who: view.who, part: 'all' }; case 'token': return view.near ? { ...view, near: null } : { at: 'land' };
    case 'nft': return { at: 'nfts', owner: null }; case 'open': return { at: 'place', x: view.x, y: view.y }; case 'known': return view.x === null || view.y === null ? { at: 'own' } : { at: 'place', x: view.x, y: view.y }; case 'market': return view.price ? { at: 'market', price: false } : { at: 'land' }; case 'ecosystem': return view.open ? { at: 'ecosystem', open: false } : { at: 'land' }; default: return { at: 'land' };
  }
}
/** `budlum.xyz/papatya.bud` is a wallet as well: whatever stands there is looked for. */
const start = (): View => { if (typeof window === 'undefined') return { at: 'land' }; const { hash, pathname } = window.location; if (hash.length > 1) return readAddress(hash); let word = ''; try { word = decodeURIComponent(pathname.replace(/^\/|\/$/g, '')); } catch { /* Nothing that can be read. */ } if (!word || /^(index|404)\.html$/.test(word)) return { at: 'land' }; const { name } = readAsked(word); return name ? { at: 'wallet', who: name, part: 'all' } : { at: 'found', words: word }; };
let view = start(); const watchers = new Set<() => void>(); const leavers = new Set<() => void>(); /** Told before anything else is shown: whatever goes on to the next page is still where it was. */ export const onLeave = (one: () => void) => { leavers.add(one); return () => { leavers.delete(one); }; }; const tell = () => { leavers.forEach((one) => one()); watchers.forEach((one) => one()); }; /** What was open before this. */ let before: View = view; export const was = () => before;
/** How many steps one has made in this page: as long as there is one, the cross goes back over it. */
type Step = { deep?: number; /** What was open before. */ from?: string };
const step = (): Step => (typeof window === 'undefined' ? {} : (window.history.state as Step | null) ?? {}); const deep = () => Number(step().deep ?? 0);
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { before = view; view = start(); tell(); });
export function go(next: View, { instead = false }: { /** The last one is not kept for the way back. */ instead?: boolean } = {}) {
  const said = addressOf(next); const here = addressOf(view); if (said === here && next.at === view.at) return; const url = `/${window.location.search}${said ? `#${said}` : ''}`;
  // Where one was a moment ago is a step back, not a step on: the way back never goes round in circles.
  if (!instead && deep() > 0 && step().from === said) { window.history.back(); return; } before = view; view = next; if (instead) window.history.replaceState(step(), '', url); else window.history.pushState({ deep: deep() + 1, from: here } satisfies Step, '', url); tell();
}
/** One step back, always. */
export function back() { if (view.at === 'land') return; if (deep() > 0) window.history.back(); else go(outOf(view), { instead: true }); }
export const now = () => view;
export const useView = () => useSyncExternalStore((one) => { watchers.add(one); return () => { watchers.delete(one); }; }, () => view, () => view);

/** A wallet somebody keeps: its address, and where it stood when it was taken along. */
export type Kept = Pick<Cube, 'address' | 'name' | 'x' | 'y' | 'role'> & { /** Its owner took the place here. */ mine: boolean };
type Keeps = { wallets: Kept[]; apps: string[] };
const NAME = 'budlum.kept';
const readKept = (): Keeps => { try { const had = JSON.parse(window.localStorage.getItem(NAME) ?? '{}') as Partial<Keeps>; return { wallets: (had.wallets ?? []).filter((one) => /^[0-9a-f]{64}$/.test(one.address) && Number.isInteger(one.x) && Number.isInteger(one.y)), apps: (had.apps ?? []).filter((one) => typeof one === 'string') }; } catch { return { wallets: [], apps: [] }; } };
let keeps: Keeps = typeof window === 'undefined' ? { wallets: [], apps: [] } : readKept(); const keepers = new Set<() => void>();
function write(next: Keeps) { keeps = next; try { window.localStorage.setItem(NAME, JSON.stringify(next)); } catch { /* It is kept as long as the page is open. */ } keepers.forEach((one) => one()); }
if (typeof window !== 'undefined') window.addEventListener('storage', (event) => { if (event.key === NAME) { keeps = readKept(); keepers.forEach((one) => one()); } });
export const kept = () => keeps;
export const useKept = () => useSyncExternalStore((one) => { keepers.add(one); return () => { keepers.delete(one); }; }, () => keeps, () => keeps);
export const keepWallet = (one: Kept) => write({ ...keeps, wallets: [...keeps.wallets.filter((had) => had.address !== one.address), one] });
export const dropWallet = (address: string) => write({ ...keeps, wallets: keeps.wallets.filter((had) => had.address !== address) });
export const toggleApp = (id: string) => write({ ...keeps, apps: keeps.apps.includes(id) ? keeps.apps.filter((one) => one !== id) : [...keeps.apps, id] });
/** Somewhere not far from the first screen to begin looking for a cube. */
export function nextFree() { const turn = Math.random() * Math.PI * 2; const far = 44 + Math.random() * 60; return { x: Math.round(Math.cos(turn) * far * 1.2), y: Math.round(Math.sin(turn) * far * 0.8) }; }
