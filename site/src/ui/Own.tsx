/**
 * One's own place. The key has turned, whoever stood on the ground is gone,
 * and only what one keeps is there: the wallets one after another with their
 * names, and the apps beside the key.
 */
import { useEffect, useMemo } from 'react';
import type { Cube, Place, Tile } from '../../../shared/types.ts';
import { shortOf } from '../../../shared/amounts.ts';
import { useAsk, useNetwork } from '../net/network.ts';
import { learn, useApps } from '../net/known.ts';
import { Sign } from '../own/Sign.tsx';
import { go, nextFree, useKept, useView, type View } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { Cut, useFrame } from './bits.tsx';
import { Names } from './Names.tsx';
import type { Frame } from '../world/frame.ts';
import { useMenu } from './menu.ts';
import { planOf } from './plan.ts';

/** Where they stand: in one column, in more of them when there are many, every second cube, their names on the right. */
function laid(many: number, frame: Frame): Place[] {
  const high = Math.max(3, Math.floor((frame.rows - 20) / 2)); const columns = Math.min(frame.phone ? 2 : 4, Math.ceil(many / high)); const rows = Math.max(high, Math.ceil(many / Math.max(1, columns))); const tall = Math.min(rows, many); const wide = frame.phone ? 8 : 12; const from = frame.phone && columns < 2 ? 6 : 4;
  return Array.from({ length: many }, (_, i) => ({ x: Math.round((Math.floor(i / rows) - (columns - 1) / 2) * wide) - from, y: tall - (i % rows) * 2 }));
}
/** The apps beside the key: on the right of it as far as the page goes, on a phone on its left as well, and then above. */
function tileAt(i: number, frame: Frame): Place { const right = Math.max(1, Math.floor((frame.columns / 2 - 4) / 3)); const line = frame.phone ? [3, 6, -5, -8] : Array.from({ length: right }, (_, n) => 3 + n * 3); return { x: line[i % line.length], y: -Math.floor(frame.rows / 2) + 2 + Math.floor(i / line.length) * 3 }; }
/** Whether the page shows one's own place, or something that was opened from there. */
const ownAt = (view: View) => view.at === 'own' || (view.at === 'known' && view.x === null);
export function useOwn() {
  const view = useView(); const { wallets, apps: ids } = useKept(); const { source, status } = useNetwork(); const frame = useFrame(); const inside = view.at === 'wallet' && stage.now().which === 'own' && wallets.some((one) => one.address === view.who || one.name === view.who); const open = ownAt(view) || inside; const all = wallets.map((one) => one.address); const fresh = useAsk(all.length && source ? `own ${all.join()}` : null, (from) => from.cubes(all), Math.floor((status?.block ?? 0) / 2));
  useEffect(() => { if (fresh.value) learn(fresh.value); }, [fresh.value]); const places = useMemo(() => (frame ? laid(wallets.length, frame) : []), [frame, wallets.length]);
  const cubes = useMemo(() => wallets.map((one, i): Cube => { const now = fresh.value?.find((cube) => cube.address === one.address); return { address: one.address, name: now?.name ?? one.name, role: now?.role ?? one.role, empty: now?.empty ?? true, claimed: true, ...(places[i] ?? { x: 0, y: 0 }) }; }), [wallets, fresh.value, places]);
  const tiles = useMemo((): Tile[] => (frame ? ids.map((app, i) => ({ app, ...tileAt(i, frame) })) : []), [ids, frame]);
  useEffect(() => { stage.turn(open ? 'own' : 'land', open ? cubes : [], open ? tiles : []); }, [open, cubes, tiles]);
  // On the land one's own cubes stand where one took them, also when the network does not know them.
  useEffect(() => { stage.keep(wallets.filter((one) => one.mine).map((one) => { const now = fresh.value?.find((cube) => cube.address === one.address); return now ?? { address: one.address, name: one.name, role: one.role, x: one.x, y: one.y, empty: true, claimed: true }; })); }, [wallets, fresh.value, source]);
  return { cubes };
}
export function Own({ cubes }: { cubes: readonly Cube[] }) {
  const frame = useFrame(); const { t } = useWords(); const apps = useApps(); const { apps: ids } = useKept(); const menu = useMenu(); const view = useView(); if (!frame) return null; const over = view.at === 'own' ? null : planOf(frame, menu).panel; const mid = frame.columns / 2; const half = Math.floor(frame.rows / 2); const low = cubes.length ? -Math.min(...cubes.map((one) => one.y)) : 0; const wide = frame.phone ? 14 : Math.max(12, Math.ceil(330 / frame.cell)); const line = frame.phone ? 2 : Math.ceil(38 / frame.cell);
  if (!cubes.length && !ids.length) { const high = Math.ceil(210 / frame.cell); return <Cut at={[mid - wide / 2, half - Math.ceil(high / 2) - 1, wide, high]} className="own-empty comes"><h2>{t('ownEmpty')}</h2><p>{t('ownEmptySays')}</p><div className="does is-column"><button type="button" className="button" onClick={() => go({ at: 'known', x: null, y: null })}>{t('haveOne')}</button><button type="button" className="button is-line" onClick={() => { const place = nextFree(); go({ at: 'place', ...place }); }}>{t('openNew')}</button></div></Cut>; }
  const names = cubes.map((cube) => ({ x: cube.x, y: cube.y, name: cube.name ?? shortOf(cube.address), more: cube.empty ? t('empty') : '', onPress: () => go({ at: 'wallet', who: cube.name ?? cube.address, part: 'all' }) }));
  const add = [mid - 4 - (frame.phone ? 2 : 0), Math.min(frame.rows - (frame.low ? 5 : 7), half + low + 2), wide, line] as const; const free = !over || add[0] + add[2] <= over[0] || add[1] >= over[1] + over[3];
  return <><Names all={names} side={over ? frame.columns - over[0] : 0} under={over} />{free && <Cut at={add} className="own-add comes"><button type="button" onClick={() => go({ at: 'known', x: null, y: null })}><Sign name="plus" size={16} /><span>{t('addWallet')}</span></button><button type="button" onClick={() => go({ at: 'place', ...nextFree() })}><Sign name="flower" size={16} /><span>{t('openNew')}</span></button></Cut>}<span className="hush">{ids.map((id) => apps.find((one) => one.id === id)?.name).join(', ')}</span></>;
}
