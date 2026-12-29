/**
 * Which network the page shows. config.json names the servers it may ask; the
 * first that answers is taken. As long as none does, the page shows the
 * example network, which is made here in the page, and says so.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Live, Source, Status } from '../../../shared/types.ts';
import { kept } from '../store.ts';
import { Http } from './http.ts';

type Network = { source: Source | null; status: Status | null };
let state: Network = { source: null, status: null }; const watchers = new Set<() => void>(); const say = (next: Partial<Network>) => { state = { ...state, ...next }; watchers.forEach((tell) => tell()); };
export const network = () => state;
const join = (tell: () => void) => { watchers.add(tell); return () => { watchers.delete(tell); }; };
export const useNetwork = () => useSyncExternalStore(join, network, network);
/** Only whom one asks: whoever needs no more is not drawn again with every block. */
const from = () => state.source; export const useSource = () => useSyncExternalStore(join, from, from);
const listeners = new Set<(live: Live) => void>(); export const onLive = (tell: (live: Live) => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };

async function servers(): Promise<string[]> { try { const answer = await fetch('/config.json', { cache: 'no-cache', signal: AbortSignal.timeout(4000) }); const said = await answer.json() as { api?: unknown }; return Array.isArray(said.api) ? said.api.filter((one): one is string => typeof one === 'string' && /^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)|\/)/.test(one)) : []; } catch { return []; } }
async function answers(base: string): Promise<{ source: Source; status: Status } | null> { const source = new Http(base); try { const status = await Promise.race([source.status(), new Promise<never>((_, no) => { window.setTimeout(() => no(new Error('late')), 4000); })]); return Number.isInteger(status.block) ? { source, status } : null; } catch { return null; } }
let started: Promise<void> | null = null;
/** Once, when the page begins. */
export function begin(): Promise<void> {
  started ??= (async () => {
    const all = await servers(); let found: { source: Source; status: Status } | null = null; for (const base of all) { found = await answers(base); if (found) break; }
    if (!found) { const { Example } = await import('../../../shared/example/network.ts'); const source = new Example(); for (const { address, x, y, mine, garden } of kept().wallets) if (mine && !garden) await source.take({ address, x, y, at: 0, proof: '' }); found = { source, status: await source.status() }; } say(found);
    found.source.watch((live) => { const { status } = state; if (status && live.block >= status.block) say({ status: { ...status, final: status.final + (live.block - status.block), block: live.block, at: live.at, transfers: status.transfers + live.transfers.length } }); listeners.forEach((tell) => tell(live)); });
    if (!found.source.example) window.setInterval(() => { if (document.visibilityState !== 'hidden') void state.source?.status().then((status) => say({ status }), () => undefined); }, 30_000);
  })(); return started;
}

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
