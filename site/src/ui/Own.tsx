/**
 * One's own place. The key has turned, whoever stood on the ground is gone,
 * and only what one keeps is there: the wallets one after another with their
 * names, and the apps beside the key.
 */
import { useEffect, useMemo } from 'react';
import type { Cube, Tile } from '../../../shared/types.ts';
import { shortOf } from '../../../shared/amounts.ts';
import { useAsk, useNetwork } from '../net/network.ts';
import { learn, useApps } from '../net/known.ts';
import { Sign } from '../own/Sign.tsx';
import { go, useKept, useView, type View } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { Cut, useFrame } from './bits.tsx';
import { Names } from './Names.tsx';
import type { Frame } from '../world/frame.ts';

/** Where they stand: in one column, in two when there are many, every second cube, their names on the right. */
function laid(many: number, frame: Frame) { const high = Math.max(3, Math.floor((frame.rows - 20) / 2)); const columns = Math.min(frame.phone ? 1 : 4, Math.ceil(many / high)); const wide = frame.phone ? 0 : 12; return Array.from({ length: many }, (_, i) => { const column = Math.floor(i / high) % columns; const inColumn = Math.min(high, many - column * high); return { x: Math.round((column - (columns - 1) / 2) * wide) - (frame.phone ? 6 : 4), y: inColumn - 1 - (i % high) * 2 + 1 }; }); }
/** Whether the page shows one's own place, or something that was opened from there. */
const ownAt = (view: View) => view.at === 'own' || (view.at === 'known' && view.x === null);
export function useOwn() {
  const view = useView(); const { wallets, apps: ids } = useKept(); const { source } = useNetwork(); const frame = useFrame(); const inside = view.at === 'wallet' && stage.now().which === 'own' && wallets.some((one) => one.address === view.who || one.name === view.who); const open = ownAt(view) || inside; const all = wallets.map((one) => one.address); const fresh = useAsk(all.length && source ? `own ${all.join()}` : null, (from) => from.cubes(all));
  useEffect(() => { if (fresh.value) learn(fresh.value); }, [fresh.value]); const places = useMemo(() => (frame ? laid(wallets.length, frame) : []), [frame, wallets.length]);
  const cubes = useMemo(() => wallets.map((one, i): Cube => { const now = fresh.value?.find((cube) => cube.address === one.address); return { address: one.address, name: now?.name ?? one.name, role: now?.role ?? one.role, empty: now?.empty ?? true, claimed: true, ...(places[i] ?? { x: 0, y: 0 }) }; }), [wallets, fresh.value, places]);
  const tiles = useMemo((): Tile[] => (frame ? ids.map((app, i) => ({ app, x: 3 + i * 3, y: -Math.floor(frame.rows / 2) + 2 })) : []), [ids, frame]);
  useEffect(() => { stage.turn(open ? 'own' : 'land', open ? cubes : [], open ? tiles : []); }, [open, cubes, tiles]);
  // On the land one's own cubes stand where one took them, also when the network does not know them.
  useEffect(() => { stage.keep(wallets.filter((one) => one.mine).map((one) => { const now = fresh.value?.find((cube) => cube.address === one.address); return now ?? { address: one.address, name: one.name, role: one.role, x: one.x, y: one.y, empty: true, claimed: true }; })); }, [wallets, fresh.value, source]);
  return { cubes };
}
export function Own({ cubes }: { cubes: readonly Cube[] }) {
  const frame = useFrame(); const { t } = useWords(); const apps = useApps(); const { apps: ids } = useKept(); if (!frame) return null; const mid = frame.columns / 2; const half = Math.floor(frame.rows / 2); const low = cubes.length ? -Math.min(...cubes.map((one) => one.y)) : 0; const wide = frame.phone ? 14 : Math.max(12, Math.ceil(330 / frame.cell)); const line = frame.phone ? 2 : Math.ceil(38 / frame.cell);
  if (!cubes.length && !ids.length) { const high = Math.ceil(210 / frame.cell); return <Cut at={[mid - wide / 2, half - Math.ceil(high / 2) - 1, wide, high]} className="own-empty comes"><h2>{t('ownEmpty')}</h2><p>{t('ownEmptySays')}</p><div className="does is-column"><button type="button" className="button" onClick={() => go({ at: 'known', x: null, y: null })}>{t('haveOne')}</button><button type="button" className="button is-line" onClick={() => { const place = nextFree(); go({ at: 'place', ...place }); }}>{t('openNew')}</button></div></Cut>; }
  const names = cubes.map((cube) => ({ x: cube.x, y: cube.y, name: cube.name ?? shortOf(cube.address), more: cube.empty ? t('empty') : '', onPress: () => go({ at: 'wallet', who: cube.name ?? cube.address, part: 'all' }) }));
  return <><Names all={names} /><Cut at={[mid - 4 - (frame.phone ? 2 : 0), Math.min(frame.rows - (frame.low ? 5 : 7), half + low + 2), wide, line]} className="own-add comes"><button type="button" onClick={() => go({ at: 'known', x: null, y: null })}><Sign name="plus" size={16} /><span>{t('addWallet')}</span></button><button type="button" onClick={() => go({ at: 'place', ...nextFree() })}><Sign name="flower" size={16} /><span>{t('openNew')}</span></button></Cut><span className="hush">{ids.map((id) => apps.find((one) => one.id === id)?.name).join(', ')}</span></>;
}
/** Somewhere not far from the first screen where nobody stands yet. */
export function nextFree() { const turn = Math.random() * Math.PI * 2; const far = 44 + Math.random() * 60; return { x: Math.round(Math.cos(turn) * far * 1.2), y: Math.round(Math.sin(turn) * far * 0.8) }; }
