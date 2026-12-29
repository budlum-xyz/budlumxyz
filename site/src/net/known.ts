/** What is asked for once and used in many places: the tokens, the apps, and whose cube an address is. */
import { useEffect, useSyncExternalStore } from 'react';
import type { Address, App, Cube, Token } from '../../../shared/types.ts';
import { AGAIN, network, useSource } from './network.ts';

type Known = { tokens: readonly Token[]; apps: readonly App[]; cubes: ReadonlyMap<Address, Cube | null>; /** Whether the apps were told, also when there are none. */ told: boolean };
let known: Known = { tokens: [], apps: [], cubes: new Map(), told: false }; const watchers = new Set<() => void>(); const say = (next: Partial<Known>) => { known = { ...known, ...next }; watchers.forEach((tell) => tell()); };
const watch = (tell: () => void) => { watchers.add(tell); return () => { watchers.delete(tell); }; };
const asked = new Set<Address>(); let waits: Address[] = []; let timer = 0; const last = { tokens: 0, apps: 0 };
/** Whoever is not answered asks again, each time a little later. */
let misses = 0; const later = (ask: () => void) => { window.setTimeout(ask, AGAIN * 2 ** Math.min(4, misses)); misses += 1; };
function refresh(what: 'tokens' | 'apps') { const { source } = network(); if (!source || Date.now() - last[what] < 45_000) return; last[what] = Date.now(); void (what === 'tokens' ? source.tokens().then((tokens) => say({ tokens })) : source.apps().then((apps) => say({ apps, told: true }))).then(() => { misses = 0; }, () => { last[what] = 0; later(() => refresh(what)); }); }
export function useTokens(): readonly Token[] { const source = useSource(); useEffect(() => { refresh('tokens'); }, [source]); return useSyncExternalStore(watch, () => known.tokens, () => known.tokens); }
export function useApps(): readonly App[] { const source = useSource(); useEffect(() => { refresh('apps'); }, [source]); return useSyncExternalStore(watch, () => known.apps, () => known.apps); }
/** These are asked for together with everybody else who is missed in the same moment. */
function wish(all: readonly Address[]) {
  for (const one of all) if (one && !known.cubes.has(one) && !asked.has(one)) { asked.add(one); waits.push(one); } if (!waits.length || timer) return;
  timer = window.setTimeout(() => { timer = 0; const { source } = network(); const now = waits.splice(0, 60); if (!source) { now.forEach((one) => asked.delete(one)); return; } void source.cubes(now).then((cubes) => { misses = 0; learn(cubes, now); }, () => { now.forEach((one) => asked.delete(one)); later(() => wish(now)); }); if (waits.length) wish([]); }, 12);
}
export function learn(cubes: readonly Cube[], wished: readonly Address[] = []) { const next = new Map(known.cubes); for (const one of wished) next.set(one, null); for (const cube of cubes) next.set(cube.address, cube); say({ cubes: next }); }
/** Whose cubes these are; whoever is not known yet comes a moment later. */
export function useCubes(all: readonly Address[]): (address: Address) => Pick<Cube, 'address' | 'name' | 'role' | 'empty'> & Partial<Cube> { const key = all.join(); const source = useSource(); useEffect(() => { wish(key ? key.split(',') : []); }, [key, source]); const cubes = useSyncExternalStore(watch, () => known.cubes, () => known.cubes); return (address) => cubes.get(address) ?? { address, name: null, role: 'person', empty: false }; }
/** Everything is forgotten when the page shows another network. */
export function forget() { known = { tokens: [], apps: [], cubes: new Map(), told: false }; asked.clear(); waits = []; last.tokens = 0; last.apps = 0; watchers.forEach((tell) => tell()); }
