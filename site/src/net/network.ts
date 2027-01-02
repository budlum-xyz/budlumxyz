/**
 * Which network the page shows. The land is the testnet's, and the visitor's
 * own Garden tells it: every phone and computer with Garden carries the chain.
 * Whoever has none reads it from one of the servers config.json names, the one
 * that answers first. Where none does, the land, the team's cubes and the
 * example wallets are there, and the page says that it does not reach the
 * network. What is an example says so itself, whoever else is there.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Example } from '../../../shared/example/network.ts';
import type { Address, Claim, Live, Source, Status, Taken } from '../../../shared/types.ts';
import { kept, keepWallet } from '../store.ts';
import { Both } from './both.ts';
import { hasMet, mayAsk, meets } from './garden.ts';
import { Http } from './http.ts';
import { forget, learn } from './known.ts';

/** `looks` while nobody knows yet whether a network answers; `none` where none does. */
export type Reach = 'looks' | 'here' | 'none';
type Network = { source: Source | null; status: Status | null; reach: Reach };
let state: Network = { source: null, status: null, reach: 'looks' }; const watchers = new Set<() => void>(); const say = (next: Partial<Network>) => { state = { ...state, ...next }; watchers.forEach((tell) => tell()); };
export const network = () => state;
const join = (tell: () => void) => { watchers.add(tell); return () => { watchers.delete(tell); }; };
export const useNetwork = () => useSyncExternalStore(join, network, network);
/** Only whom one asks: whoever needs no more is not drawn again with every block. */
const from = () => state.source; export const useSource = () => useSyncExternalStore(join, from, from); const reaches = () => state.reach; export const useReach = () => useSyncExternalStore(join, reaches, reaches);
const listeners = new Set<(live: Live) => void>(); export const onLive = (tell: (live: Live) => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };

type Config = { api: readonly string[]; /** The team's own wallets, in the order their cubes stand in on the first screen. */ team: readonly Address[] };
const words = (said: unknown, form: RegExp) => (Array.isArray(said) ? said.filter((one): one is string => typeof one === 'string' && form.test(one)) : []);
async function read(): Promise<Config> { try { const answer = await fetch('/config.json', { cache: 'no-cache', signal: AbortSignal.timeout(4000) }); const said = await answer.json() as { api?: unknown; team?: unknown }; return { api: words(said.api, /^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)|\/)/), team: words(said.team, /^[0-9a-f]{64}$/) }; } catch { return { api: [], team: [] }; } }
let asked: Promise<Config> | null = null; const config = () => (asked ??= read());

type Found = { source: Source; status: Status };
const within = <T,>(long: number, work: Promise<T>) => Promise.race([work, new Promise<never>((_, no) => { window.setTimeout(() => no(new Error('late')), long); })]);
async function answers(base: string): Promise<Found> { const source = new Http(base); const status = await within(4000, source.status()); if (!Number.isInteger(status.block)) throw new Error('no server of this land'); return { source, status }; }
/** The first of them that answers. */
const server = async (): Promise<Found | null> => Promise.any((await config()).api.map(answers)).catch(() => null);
/** What somebody takes goes to the chain by whichever server brings it there. An app only tells. */
async function pass(claim: Claim): Promise<Taken> { let said: Taken = { ok: false, why: 'away' }; for (const base of (await config()).api) { said = await new Http(base).take(claim); if (said.ok || said.why !== 'away') return said; } return said; }
/** The Garden on this device answered while this page is open: then it is asked again without another word, when the month is over or it was away. */
let answered = false;
/** The Garden on this device, as long as it may be asked. */
async function near(long: number): Promise<Found | null> { const { Own } = await import('./own.ts'); const source = await Own.open(pass, long); answered = true; return source && { source, status: await source.status() }; }
const mine = async (): Promise<Found | null> => { const may = answered ? 'granted' : await mayAsk(); return may === 'granted' || (may === 'unsupported' && hasMet()) ? near(3000).catch(() => null) : null; };
/** One's own goes before a server, as long as it does not keep anybody waiting. */
async function find(): Promise<Found | null> { const own = mine(); const theirs = server(); return await Promise.race([own, new Promise<null>((late) => { window.setTimeout(() => late(null), 1500); })]) ?? await theirs ?? own; }

let made: Example | null = null; let ends: (() => void) | null = null;
/** From now on the page shows this network, or none. As long as it is only looked for, the land and the examples are there already. */
async function shows(what: Found | null | Promise<Found | null>): Promise<void> {
  made ??= new (await import('../../../shared/example/network.ts')).Example(); const looks_ = what instanceof Promise; const found = looks_ ? null : what; const team = found ? (await config()).team : []; ends?.(); ends = null; const source = new Both(made, looks_ ? what.then((one) => one?.source ?? null) : found?.source ?? null, team); forget(); say({ source, status: found?.status ?? null, reach: looks_ ? 'looks' : found ? 'here' : 'none' }); if (!found) return;
  ends = source.watch((live) => { const { status } = state; if (status && live.block >= status.block) say({ status: { ...status, final: Math.max(status.final, status.final + live.block - status.block), block: live.block, at: live.at, transfers: status.transfers + live.transfers.length } }); listeners.forEach((tell) => tell(live)); }); void bring();
}
/** Whoever took a cube while no network could be reached has the proof of it here: it is handed on as soon as there is one. */
async function bring(): Promise<void> {
  for (const one of kept().wallets) {
    const { claim, ...rest } = one; const { source } = state; if (!claim || !source) continue; /** Their own Garden may have brought it there meanwhile. */ const has = (await source.wallet(one.address).catch(() => null))?.cube; if (has?.claimed) { learn([has]); keepWallet({ ...rest, x: has.x, y: has.y, role: has.role, claim: undefined }); continue; }
    const taken = await source.take(claim).catch((): Taken => ({ ok: false, why: 'away' })); if (!taken.ok && (taken.why === 'away' || taken.why === 'often')) continue; /** Somebody stood there first: then the wallet stands where the network has it. */ const cube = taken.ok ? taken.cube : has; if (cube) learn([cube]); keepWallet({ ...rest, ...(cube ? { name: cube.name, x: cube.x, y: cube.y, role: cube.role } : {}), claim: undefined });
  }
}
/** Whether the network is still there, and still the same one: every month another chain begins, and the page goes over to it. */
const EACH = 10_000; const SEEKS = 45_000; let misses = 0; let busy = false; let sought = 0;
async function looks(): Promise<void> {
  if (busy || document.visibilityState === 'hidden') return; busy = true;
  try {
    const { source } = state; const real = source instanceof Both ? source.real : null; if (real === undefined) return; if (real === null) { if (Date.now() - sought < SEEKS) return; sought = Date.now(); const found = await find(); if (found) await shows(found); return; }
    try { const status = await real.status(); misses = 0; if (status.chain !== real.chain) { await shows(await find()); return; } say({ status }); } catch (error) { misses += 1; if (misses < 3 && !(error instanceof Error && error.name === 'Another')) return; misses = 0; const found = await find(); sought = Date.now(); await shows(found); }
  } finally { busy = false; }
}
let started: Promise<void> | null = null;
/** Once, when the page begins. */
export function begin(): Promise<void> {
  started ??= (async () => {
    const found = find(); await shows(found); await shows(await found); sought = Date.now(); window.setInterval(() => void looks(), EACH); const now_ = () => { sought = 0; void looks(); }; window.addEventListener('online', now_); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') now_(); });
  })(); return started;
}
/** The visitor pressed: now their device may be asked, and the browser asks them whether it may. Whether their Garden is there. */
export async function connects(): Promise<boolean> { try { const found = await near(60_000); if (!found) return false; meets(true); await begin(); await shows(found); return true; } catch { meets(false); return false; } }

/** Asked for, and what came: `undefined` while it is on its way. It is asked for again when `key` changes, and quietly when `fresh` does. */
export type Asked<T> = { value: T | undefined; failed: boolean; again: () => void };
/** When the network did not answer it is asked again, as long as somebody waits for it. */
export const AGAIN = 3000;
export function useAsk<T>(key: string | null, ask: (source: Source) => Promise<T>, fresh: unknown = null): Asked<T> {
  const source = useSource(); const [had, setHad] = useState<{ key: string; value: T } | null>(null); const [failed, setFailed] = useState(false); const [turn, setTurn] = useState(0); const latest = useRef(ask); latest.current = ask;
  useEffect(() => { if (!source || key === null) return; let here = true; setFailed(false); let later = 0; latest.current(source).then((value) => { if (here) setHad({ key, value }); }, () => { if (!here) return; setFailed(true); later = window.setTimeout(() => setTurn((n) => n + 1), AGAIN); }); return () => { here = false; window.clearTimeout(later); }; }, [source, key, turn, fresh]);
  return { value: had && had.key === key ? had.value : undefined, failed: failed && had?.key !== key, again: () => setTurn((n) => n + 1) };
}
/** A number that goes on when something happened to one of these wallets: for whatever shows them. */
export function useNews(who: string | null): number { const [news, setNews] = useState(0); useEffect(() => { if (!who) return; return onLive(({ transfers }) => { if (transfers.some((one) => one.from === who || one.to === who)) setNews((n) => n + 1); }); }, [who]); return news; }
/** What came anew is laid before what one has already. When nothing of it is known, too much has happened since: then it begins with the new page. */
export function joined<T>(had: { list: readonly T[]; next: string | null } | null, page: { list: readonly T[]; next: string | null }, idOf: (one: T) => string): { list: T[]; next: string | null } {
  const here = new Set(page.list.map(idOf)); if (!had || !had.list.some((one) => here.has(idOf(one)))) return { list: [...page.list], next: page.next }; return { list: [...page.list, ...had.list.filter((one) => !here.has(idOf(one)))], next: had.next };
}
/** Page after page, as long as there are more. When the first one is asked for again, nothing falls out between it and the others. */
export function usePages<T>(key: string | null, ask: (source: Source, before?: string) => Promise<{ list: T[]; next: string | null; total?: number | null }>, idOf: (one: T) => string, fresh: unknown = null): Asked<T[]> & { next: (() => void) | null; total: number | null; busy: boolean } {
  const first = useAsk(key, (source) => ask(source), fresh); const source = useSource(); const [all, setAll] = useState<{ key: string; list: T[]; next: string | null } | null>(null); const [busy, setBusy] = useState(false); const names = useRef(idOf); names.current = idOf;
  useEffect(() => { const page = first.value; if (page && key !== null) setAll((had) => ({ key, ...joined(had?.key === key ? had : null, page, names.current) })); }, [first.value, key]);
  const own = all && all.key === key ? all : null; const next = own ? own.next : first.value?.next ?? null;
  /** It did not answer: then it is asked again after a while, as long as this list is the one that is seen. */
  const here = useRef<string | null>(null); useEffect(() => { here.current = key; return () => { here.current = null; }; }, [key, source]);
  const go = () => {
    if (!source || !next || busy || key === null) return; setBusy(true); const more = (): Promise<void> => ask(source, next).then((page) => setAll((had) => { if (had?.key !== key) return had; const known = new Set(had.list.map(names.current)); return { key, list: [...had.list, ...page.list.filter((one) => !known.has(names.current(one)))], next: page.next }; }), async () => { await new Promise((later) => { window.setTimeout(later, AGAIN); }); if (here.current === key) await more(); });
    void more().finally(() => setBusy(false));
  };
  return { value: own ? own.list : first.value && [...first.value.list], failed: first.failed, again: first.again, next: next ? go : null, total: first.value?.total ?? null, busy };
}
