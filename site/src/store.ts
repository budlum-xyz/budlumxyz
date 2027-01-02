/**
 * What is open on the page, and what somebody keeps. Everything that can be
 * open has an address, behind the `#`, so that it can be sent to somebody and
 * the way back works. What is kept, stays in this browser.
 */
import { useSyncExternalStore } from 'react';
import { readAsked } from '../../shared/asked.ts';
import { FAR, heardOf, onLand, saidOf } from '../../shared/land.ts';
import type { Claim, Cube } from '../../shared/types.ts';

/** The games: each has the land for itself, and its own address. */
export const PLAYED = ['game', 'tetris', 'mines'] as const; export type Played = (typeof PLAYED)[number]; export const isPlayed = (at: string): at is Played => (PLAYED as readonly string[]).includes(at);
export type Part = 'all' | 'tokens' | 'nfts' | 'transfers'; const PARTS: readonly string[] = ['tokens', 'nfts', 'transfers'];
/** One stone on the way behind the ground: whose it is, and which one before it led there. */
export type Hand = { who: string; from: number };
/** Everybody one went through, as soon as there is more than the one that is open. `near` is always the open one. */
type Went = { near: string | null; way?: readonly Hand[] };
export type View =
  | { at: 'land' } | { at: 'wallet'; who: string; part: Part } | { at: 'transfer'; hash: string; who: string | null } | ({ at: 'map'; who: string } & Went) | ({ at: 'token'; token: string } & Went)
  | { at: 'found'; words: string }
  | { at: 'place'; x: number; y: number } | { at: 'open'; x: number; y: number } | { at: 'known'; x: number | null; y: number | null }
  | { at: 'go'; /** Whose way is shown. */ id: string | null } | { at: 'market'; price: boolean } | { at: 'ecosystem' } | { at: 'participation' } | { at: 'own' } | { at: Played };

const safe = encodeURIComponent; /** Behind the end of the land there is no place. */ const whole = (word: string | undefined) => { const n = word !== undefined && /^-?\d{1,7}$/.test(word) ? heardOf(Number(word)) : null; return n !== null && Math.abs(n) <= FAR ? n : null; }; const spot = (x: number, y: number) => `${saidOf(x)},${saidOf(y)}`;
/** The way in an address: one after the other, `2:` before whoever did not come from the last one but from the second, and `@1` when it is not the last one that is open. */
export const wayOf = ({ near, way }: Went): readonly Hand[] => (near === null ? [] : way ?? [{ who: near, from: -1 }]);
function saidWay(view: Went): string { const all = wayOf(view); const open = all.findIndex(({ who }) => who === view.near); return all.map(({ who, from }, i) => `/${from === i - 1 ? '' : `${from + 1}:`}${safe(who)}`).join('') + (open < all.length - 1 ? `/@${open + 1}` : ''); }
const MOST = 200;
function readWay(parts: readonly string[]): Went {
  const way: Hand[] = []; let open = -1; for (const part of parts) { if (way.length >= MOST) break; const at = /^@(\d+)$/.exec(part); if (at) { open = Number(at[1]) - 1; break; } const [, from, said] = /^(?:(\d+):)?(.*)$/.exec(part) ?? []; const who = heard(said ?? ''); const before = from === undefined ? way.length - 1 : Number(from) - 1; if (!who || before >= way.length || way.some((had) => had.who === who)) break; way.push({ who, from: before }); }
  const near = (way[open] ?? way[way.length - 1])?.who ?? null; return way.length > 1 ? { near, way } : { near };
}
/** On to a stone: to one that was opened before, or to a new one that hangs on the open one. */
export function onTo({ near, way }: Went, who: string): Went { const all = wayOf({ near, way }); const next = all.some((had) => had.who === who) ? all : [...all, { who, from: all.findIndex((had) => had.who === near) }]; return next.length > 1 ? { near: who, way: next } : { near: who, way: undefined }; }
export function addressOf(view: View): string {
  switch (view.at) {
    case 'land': return ''; case 'wallet': return `wallet/${safe(view.who)}${view.part === 'all' ? '' : `/${view.part}`}`; case 'transfer': return `transfer/${safe(view.hash)}${view.who ? `/${safe(view.who)}` : ''}`; case 'map': return `map/${safe(view.who)}${saidWay(view)}`; case 'token': return `token/${safe(view.token)}${saidWay(view)}`;
    case 'found': return `search/${safe(view.words)}`; case 'go': return view.id ? `go/${safe(view.id)}` : 'go';
    case 'place': return `at/${spot(view.x, view.y)}`; case 'open': return `open/${spot(view.x, view.y)}`; case 'known': return view.x === null || view.y === null ? 'known' : `known/${spot(view.x, view.y)}`; case 'market': return view.price ? 'market/price' : 'market'; default: return view.at;
  }
}
/** Nothing that has a name is longer than this, and the server is asked for nothing longer. */ const LONG = 120;
const heard = (part: string) => { try { const said = decodeURIComponent(part); return said.length > LONG ? '' : said; } catch { return ''; } };
export function readAddress(hash: string): View {
  const said = hash.replace(/^#?\/?/, '').split('/'); const [at, ...rest] = said.map(heard); const [one, two] = rest; const [x, y] = (one ?? '').split(',').map(whole); const land: View = { at: 'land' };
  switch (at) {
    case 'wallet': return one ? { at, who: one, part: PARTS.includes(two) ? (two as Part) : 'all' } : land; case 'transfer': return one ? { at, hash: one, who: two || null } : land; case 'map': return one ? { at, who: one, ...readWay(said.slice(2)) } : land; case 'token': return one ? { at, token: one, ...readWay(said.slice(2)) } : land;
    // What was written on the way in earlier versions of the page still leads somewhere.
    case 'transfers': return one ? { at: 'wallet', who: one, part: 'transfers' } : land; case 'nfts': return one ? { at: 'wallet', who: one, part: 'nfts' } : { at: 'go', id: null }; case 'nft': return { at: 'go', id: one || null };
    case 'search': return one ? { at: 'found', words: one } : land;
    case 'at': return x !== null && y !== null && x !== undefined && y !== undefined ? { at: 'place', x, y } : land; case 'open': return x !== null && y !== null && x !== undefined && y !== undefined ? { at, x, y } : land; case 'known': return x !== null && y !== null && x !== undefined && y !== undefined ? { at, x, y } : { at, x: null, y: null };
    case 'go': return { at, id: one || null }; case 'participation': case 'own': case 'game': case 'tetris': case 'mines': case 'ecosystem': return { at }; case 'market': return { at, price: one === 'price' }; default: return land;
  }
}
/** Back to whoever led to the open one; the way stays. From the first of them to what all of it hangs on. */
function stepOut({ near, way }: Went): Went { const all = wayOf({ near, way }); const from = all[all.findIndex(({ who }) => who === near)]?.from ?? -1; return from < 0 ? { near: null, way: undefined } : { near: all[from].who, way }; }
/** Where the cross leads when nothing was open before: one step back towards the land. */
export function outOf(view: View): View {
  switch (view.at) {
    case 'wallet': return view.part === 'all' ? { at: 'land' } : { ...view, part: 'all' }; case 'transfer': return view.who ? { at: 'wallet', who: view.who, part: 'transfers' } : { at: 'land' }; case 'map': return view.near ? { ...view, ...stepOut(view) } : { at: 'wallet', who: view.who, part: 'all' }; case 'token': return view.near ? { ...view, ...stepOut(view) } : { at: 'land' };
    case 'open': return { at: 'place', x: view.x, y: view.y }; case 'known': return view.x === null || view.y === null ? { at: 'own' } : { at: 'place', x: view.x, y: view.y }; case 'market': return view.price ? { at: 'market', price: false } : { at: 'land' }; default: return { at: 'land' };
  }
}
/** `budlum.xyz/papatya.bud` is a wallet as well: whatever stands there is looked for. */
const start = (): View => { if (typeof window === 'undefined') return { at: 'land' }; const { hash, pathname } = window.location; if (hash.length > 1) return readAddress(hash); let word = ''; try { word = decodeURIComponent(pathname.replace(/^\/|\/$/g, '')); } catch { /* Nothing that can be read. */ } if (!word || /^(index|404)\.html$/.test(word)) return { at: 'land' }; const { name } = readAsked(word); return name ? { at: 'wallet', who: name, part: 'all' } : { at: 'found', words: word.slice(0, LONG) }; };
let view = start(); const watchers = new Set<() => void>(); const leavers = new Set<() => void>(); /** Told before anything else is shown: whatever goes on to the next page is still where it was. */ export const onLeave = (one: () => void) => { leavers.add(one); return () => { leavers.delete(one); }; }; const tell = () => { leavers.forEach((one) => one()); watchers.forEach((one) => one()); }; /** What was open before this. */ let before: View = view; export const was = () => before;
/** How many steps one has made in this page: as long as there is one, the cross goes back over it. */
type Step = { deep?: number; /** What was open before. */ from?: string };
const step = (): Step => (typeof window === 'undefined' ? {} : (window.history.state as Step | null) ?? {}); const deep = () => Number(step().deep ?? 0);
/** The browser makes a step back a moment later. What is wanted until then waits for it: so two steps at once are two and never lead out of the page, and whoever goes on meanwhile gets there. */
let steps = 0; let then: (() => void) | null = null; const made = () => { const one = then; window.clearTimeout(steps); steps = 0; then = null; return one; };
const stepBack = () => { steps = window.setTimeout(() => made()?.(), 600); window.history.back(); };
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { const one = made(); before = view; view = start(); tell(); one?.(); });
export function go(next: View, { instead = false }: { /** The last one is not kept for the way back. */ instead?: boolean } = {}) {
  if (steps) { then = () => go(next, { instead }); return; } const said = addressOf(next); const here = addressOf(view); if (said === here && next.at === view.at) return; const url = `/${window.location.search}${said ? `#${said}` : ''}`;
  // Where one was a moment ago is a step back, not a step on: the way back never goes round in circles.
  if (!instead && deep() > 0 && step().from === said) { stepBack(); return; } before = view; view = next; try { if (instead) window.history.replaceState(step(), '', url); else window.history.pushState({ deep: deep() + 1, from: here } satisfies Step, '', url); } catch { /* A browser lets the address change only so often. What is open is open all the same. */ } tell();
}
/** One step back, always. Only out of a game one gets onto the land, wherever one came from. */
export function back() { if (steps) { then = back; return; } if (view.at === 'land') return; if (isPlayed(view.at)) { go({ at: 'land' }); return; } if (deep() > 0) stepBack(); else go(outOf(view), { instead: true }); }
export const now = () => view;
export const useView = () => useSyncExternalStore((one) => { watchers.add(one); return () => { watchers.delete(one); }; }, () => view, () => view);

/** A wallet somebody keeps: its address, and where it stood when it was taken along. */
export type Kept = Pick<Cube, 'address' | 'name' | 'x' | 'y' | 'role' | 'example'> & { /** It is one's own; everybody else is only kept. */ mine: boolean; /** It lives in Garden: what is in it is known once the network knows it. */ garden?: boolean; /** What Garden said is in it, in the units of BUD, and when. */ told?: { amount: string; at: number }; /** It was opened while no network could be reached: what it signed for its cube waits here until one can. */ claim?: Claim };
type Keeps = { wallets: Kept[]; /** Which of one's own is shown first. */ first: string | null; /** What one has on one's own ground, and what of it lies beside the key. */ apps: string[]; dock: string[] };
const NAME = 'budlum.kept'; const NONE: Keeps = { wallets: [], first: null, apps: [], dock: [] };
const listed = (all: unknown): unknown[] => (Array.isArray(all) ? all : []); const names = (all: unknown) => listed(all).filter((one): one is string => typeof one === 'string');
/** One wallet as it was kept, or none where that cannot be read: nobody else goes with it. */
const readWallet = (said: unknown): Kept[] => { const { told, address, name, x, y, role, mine, garden, claim, example } = (said ?? {}) as Partial<Kept>; return typeof address === 'string' && /^[0-9a-f]{64}$/.test(address) && x !== undefined && y !== undefined && onLand({ x, y }) ? [{ address, name: typeof name === 'string' ? name : null, x, y, role: role === 'validator' || role === 'developer' ? role : 'person', mine: mine === true, ...(example === true ? { example } : {}), ...(garden === true ? { garden } : {}), ...(told && /^\d{1,20}$/.test(told.amount) && Number.isFinite(told.at) ? { told } : {}), ...(claim && claim.address === address && claim.x === x && claim.y === y && Number.isSafeInteger(claim.at) && typeof claim.proof === 'string' ? { claim } : {}) }] : []; };
const readKept = (): Keeps => { try { const had = JSON.parse(window.localStorage.getItem(NAME) ?? '{}') as Partial<Keeps>; return { wallets: listed(had.wallets).flatMap(readWallet).filter((one, i, all) => all.findIndex(({ address }) => address === one.address) === i), first: typeof had.first === 'string' ? had.first : null, apps: names(had.apps), dock: names(had.dock) }; } catch { return NONE; } };
let keeps: Keeps = typeof window === 'undefined' ? NONE : readKept(); const keepers = new Set<() => void>();
function write(next: Keeps) { keeps = next; try { window.localStorage.setItem(NAME, JSON.stringify(next)); } catch { /* It is kept as long as the page is open. */ } keepers.forEach((one) => one()); }
if (typeof window !== 'undefined') window.addEventListener('storage', (event) => { if (event.key === NAME) { keeps = readKept(); keepers.forEach((one) => one()); } });
export const kept = () => keeps;
export const useKept = () => useSyncExternalStore((one) => { keepers.add(one); return () => { keepers.delete(one); }; }, () => keeps, () => keeps);
/** Whoever has it already does not lose that it is theirs. One's own that is new is the one that is shown. */
export const keepWallet = (one: Kept) => { const had = keeps.wallets.find((all) => all.address === one.address); const mine = one.mine || (had?.mine ?? false); write({ ...keeps, first: one.mine && !had?.mine ? one.address : keeps.first, wallets: [...keeps.wallets.filter((all) => all.address !== one.address), { ...one, mine, ...(one.garden || had?.garden ? { garden: true } : {}), .../** Only Garden itself says that nothing is known any more. */ ('told' in one ? {} : had?.told ? { told: had.told } : {}), ...('claim' in one ? {} : had?.claim ? { claim: had.claim } : {}) }] }); };
export const dropWallet = (address: string) => write({ ...keeps, first: keeps.first === address ? null : keeps.first, wallets: keeps.wallets.filter((had) => had.address !== address) });
/** One's own, the one that is shown first before the others. */
export function mineOf({ wallets, first }: Pick<Keeps, 'wallets' | 'first'>): Kept[] { const mine = wallets.filter((one) => one.mine); const at = mine.findIndex((one) => one.address === first); return at > 0 ? [mine[at], ...mine.filter((_, i) => i !== at)] : mine; }
export const showFirst = (address: string) => write({ ...keeps, first: address });
export const keepApp = (id: string) => { if (!keeps.apps.includes(id)) write({ ...keeps, apps: [...keeps.apps, id] }); };
/** An app goes beside the key, or back onto one's own ground. */
export const dockApp = (id: string, on: boolean) => write({ ...keeps, apps: keeps.apps.includes(id) ? keeps.apps : [...keeps.apps, id], dock: [...keeps.dock.filter((one) => one !== id), ...(on ? [id] : [])] });
/** Somewhere not far from the first screen to begin looking for a cube. */
export function nextFree() { const turn = Math.random() * Math.PI * 2; const far = 44 + Math.random() * 60; return { x: Math.round(Math.cos(turn) * far * 1.2), y: Math.round(Math.sin(turn) * far * 0.8) }; }
