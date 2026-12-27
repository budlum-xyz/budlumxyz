/**
 * What is open on the page, and what somebody keeps. Everything that can be
 * open has an address, behind the `#`, so that it can be sent to somebody and
 * the way back works. What is kept, stays in this browser.
 */
import { useSyncExternalStore } from 'react';
import { readAsked } from '../../shared/asked.ts';
import type { Category, Cube } from '../../shared/types.ts';

export type Part = 'all' | 'tokens' | 'nfts';
export type View =
  | { at: 'land' } | { at: 'wallet'; who: string; part: Part } | { at: 'map'; who: string; other: string | null } | { at: 'token'; token: string }
  | { at: 'found'; words: string } | { at: 'nfts'; words: string } | { at: 'nft'; id: string } | { at: 'transfers'; who: string | null } | { at: 'block'; block: number } | { at: 'transfer'; hash: string }
  | { at: 'place'; x: number; y: number } | { at: 'open'; x: number; y: number } | { at: 'known'; x: number | null; y: number | null }
  | { at: 'go'; way: string | null } | { at: 'market' } | { at: 'ecosystem'; of: Category | 'all' } | { at: 'participation' } | { at: 'own' };

const safe = encodeURIComponent; const whole = (word: string | undefined) => (word !== undefined && /^-?\d{1,7}$/.test(word) ? Number(word) : null);
export function addressOf(view: View): string {
  switch (view.at) {
    case 'land': return ''; case 'wallet': return `wallet/${safe(view.who)}${view.part === 'all' ? '' : `/${view.part}`}`; case 'map': return `map/${safe(view.who)}${view.other ? `/${safe(view.other)}` : ''}`; case 'token': return `token/${safe(view.token)}`;
    case 'found': return `search/${safe(view.words)}`; case 'nfts': return `nfts/${safe(view.words)}`; case 'nft': return `nft/${safe(view.id)}`; case 'transfers': return view.who ? `transfers/${safe(view.who)}` : 'transfers'; case 'block': return `block/${view.block}`; case 'transfer': return `transfer/${safe(view.hash)}`;
    case 'place': return `at/${view.x},${view.y}`; case 'open': return `open/${view.x},${view.y}`; case 'known': return view.x === null ? 'known' : `known/${view.x},${view.y}`; case 'go': return view.way ? `go/${safe(view.way)}` : 'go'; case 'ecosystem': return view.of === 'all' ? 'ecosystem' : `ecosystem/${view.of}`; default: return view.at;
  }
}
export function readAddress(hash: string): View {
  const [at, ...rest] = hash.replace(/^#?\/?/, '').split('/').map((part) => { try { return decodeURIComponent(part); } catch { return ''; } }); const one = rest[0]; const two = rest[1]; const [x, y] = (one ?? '').split(',').map(whole);
  switch (at) {
    case 'wallet': return one ? { at, who: one, part: two === 'tokens' || two === 'nfts' ? two : 'all' } : { at: 'land' }; case 'map': return one ? { at, who: one, other: two || null } : { at: 'land' }; case 'token': return one ? { at, token: one } : { at: 'land' };
    case 'search': return { at: 'found', words: one ?? '' }; case 'nfts': return { at, words: one ?? '' }; case 'nft': return one ? { at, id: one } : { at: 'land' }; case 'transfers': return { at, who: one || null }; case 'block': return whole(one) !== null || /^\d{1,12}$/.test(one ?? '') ? { at, block: Number(one) } : { at: 'land' }; case 'transfer': return one ? { at, hash: one } : { at: 'land' };
    case 'at': return x !== null && y !== null && x !== undefined && y !== undefined ? { at: 'place', x, y } : { at: 'land' }; case 'open': return x !== null && y !== null && x !== undefined && y !== undefined ? { at, x, y } : { at: 'land' }; case 'known': return { at, x: x ?? null, y: y ?? null };
    case 'go': return { at, way: one || null }; case 'market': case 'participation': case 'own': return { at }; case 'ecosystem': return { at, of: (one as Category) || 'all' }; default: return { at: 'land' };
  }
}
/** `budlum.xyz/papatya.bud` is a wallet as well: whatever stands there is looked for. */
const start = (): View => { if (typeof window === 'undefined') return { at: 'land' }; const { hash, pathname } = window.location; if (hash.length > 1) return readAddress(hash); let word = ''; try { word = decodeURIComponent(pathname.replace(/^\/|\/$/g, '')); } catch { /* Nothing that can be read. */ } if (!word || /^(index|404)\.html$/.test(word)) return { at: 'land' }; const { name } = readAsked(word); return name ? { at: 'wallet', who: name, part: 'all' } : { at: 'found', words: word }; };
let view = start(); const watchers = new Set<() => void>(); const tell = () => watchers.forEach((one) => one());
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { view = readAddress(window.location.hash); tell(); });
export function go(next: View, { instead = false }: { /** The last one is not kept for the way back. */ instead?: boolean } = {}) {
  if (addressOf(next) === addressOf(view) && next.at === view.at) return; view = next; const said = addressOf(next); const url = `/${window.location.search}${said ? `#${said}` : ''}`; if (instead) window.history.replaceState(null, '', url); else window.history.pushState(null, '', url); tell();
}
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

/** Whether somebody is here for the first time and has not done anything yet. */
const FRESH = 'budlum.known'; let fresh = (() => { try { return typeof window !== 'undefined' && !window.localStorage.getItem(FRESH); } catch { return false; } })(); const fresher = new Set<() => void>();
export const useFresh = () => useSyncExternalStore((one) => { fresher.add(one); return () => { fresher.delete(one); }; }, () => fresh, () => fresh);
export function begun() { if (!fresh) return; fresh = false; try { window.localStorage.setItem(FRESH, '1'); } catch { /* It is said once more next time. */ } fresher.forEach((one) => one()); }
