/**
 * One's own ground. The key has turned, whoever stood there is swept away, and
 * what one keeps comes from where it stood: the wallets side by side, and the
 * apps beside the key. The petals after the last one bring another.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Cube } from '../../../shared/types.ts';
import { learn, useApps } from '../net/known.ts';
import { useAsk, useNetwork } from '../net/network.ts';
import { calm } from '../own/paint.ts';
import { GARDEN, nameOf, signOf } from '../pictures.ts';
import { go, useKept, type Kept } from '../store.ts';
import { placeText, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { holesOf, pointOf, type Hole } from '../world/frame.ts';
import { letters, Petals, place, Press, Rolls, Say, useFrame, useHoles, useLeaving, useLight, Who } from './bits.tsx';

type Spot = { x: number; y: number; s: number };
/** So many rows have room. From the next one on they are moved. */
const ROWS = 3;
/** Where `many` of them stand: x and y of each, and how large it is. */
function spots(many: number, phone: boolean): Spot[] {
  if (phone) { const across = many > 6 ? 3 : 2; const down = Math.ceil(many / across); const s = across === 3 ? 144 : 216; const wide = across === 3 ? 360 : 504; const high = down > 2 ? 360 : 432; const top = down > 2 ? 360 : 504; const left = 540 - ((across - 1) * wide + s) / 2; return Array.from({ length: many }, (_, i) => ({ x: many === 1 ? 432 : left + (i % across) * wide, y: many === 1 ? 648 : top + Math.floor(i / across) * high, s })); }
  const across = Math.min(6, Math.max(4, Math.ceil(many / 3))); const down = Math.min(ROWS, Math.ceil(many / across)); return Array.from({ length: many }, (_, i) => { const row = Math.floor(i / across); const here = Math.min(across, many - row * across); return { x: 1860 - (here - 1) * 180 + (i % across) * 360 - (here - 1) % 1, y: 900 - (down - 1) * 210 + row * 420, s: 180 }; });
}
export function OwnSheet() {
  const frame = useFrame(); const leaving = useLeaving(); const { t } = useWords(); const { source } = useNetwork(); const { wallets, apps: ids } = useKept(); const apps = useApps(); const phone = frame?.phone ?? false; const shown = wallets; const at = useMemo(() => spots(shown.length + 1, phone), [shown.length, phone]); const step = phone ? 360 : 420; const rows = Math.ceil(at.length / (phone ? 3 : 6)); const stops = Math.max(1, rows - ROWS + 1); const [first, setFirst] = useState(0); const from_ = Math.min(first, stops - 1); const all = shown.map((one) => one.address); const fresh = useAsk(all.length ? `own ${all.join()}` : null, (from) => from.cubes(all)); useEffect(() => { if (fresh.value) learn(fresh.value); }, [fresh.value]); void source;
  const hold = frame?.phone; useLayoutEffect(() => { const at = stage.now().frame; if (leaving || !at) { stage.turn('land'); return; } stage.turn('own', pointOf(at, 'bc', hold ? 540 : 1920, hold ? 2160 : 2040)); }, [leaving, hold]); const kept = ids.flatMap((id) => apps.find((one) => one.id === id) ?? (id === GARDEN.id ? GARDEN : [])).slice(0, phone ? 1 : 4); const c = phone ? 72 : 60; const cell = (v: number) => Math.round(phone ? (v - 36) / 72 + 1 : v / 60);
  const top = at[0].y; useHoles('own', [['mc', at.slice(0, shown.length).flatMap(({ x, y: y_, s }, i): Hole[] => { const more = Math.max(0, Math.ceil((nameOf(shown[i], 4).length * (phone ? 27 : 22.5) - s) / c / 2 - 0.1)); const y = y_ - from_ * step; const row = Math.round((y - top) / step); return stops > 1 && (row < 0 || row > ROWS) ? [] : row === ROWS && stops > 1 ? [[cell(x), Math.round(y / c), s / c, 1]] : [[cell(x), Math.round(y / c), s / c, s / c], [cell(x) - more, Math.round((y + s) / c), s / c + more * 2, 2]]; })], ...(kept.length ? [['bc', phone ? [[10, 29, 5, 2]] : [[33, 33, 1 + kept.length * 5, 2]]] as ['bc', Hole[]]] : [])]); useLight('own', phone ? { hold: 'bc', x: 540, y: 2140, rx: 900, ry: 1300 } : { hold: 'bc', x: 1873, y: 1999, rx: 1700, ry: 1500 }); const add = at[shown.length]; useLayoutEffect(() => { if (!frame || leaving) return; stage.keepOff('add', holesOf(frame, 'mc', [[cell(add.x), Math.round((add.y - from_ * step) / c), add.s / c, add.s / c]])); return () => stage.keepOff('add', null); }, [frame, leaving, add, from_]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!frame) return null; const [, high] = pointOf(frame, 'mc', 0, top); const u = frame.unit;
  return <><Rolls way="y" step={step * u} stops={stops} clip={[high - (c / 2) * u, 0, frame.height - high - (ROWS * step + c) * u, 0]} onAt={setFirst}><ul className="kept">{shown.map((one, i) => <Mine key={one.address} kept={one} cube={fresh.value?.find((had) => had.address === one.address) ?? null} at={at[i]} i={i} phone={phone} />)}</ul>
    <Press hold="mc" x={add.x} y={add.y} w={add.s} h={add.s} className={`adds comes${shown.length ? '' : ' is-first'}`} style={{ '--late': `${0.3 + Math.min(12, shown.length) * 0.05}s` } as CSSProperties} aria-label={t('add')} onClick={() => go({ at: 'known', x: null, y: null })}><Petals /></Press></Rolls>
    {kept.map((app, i) => <Press key={app.id} hold="bc" {...(phone ? { x: 684, y: 2088, w: 330, h: 144 } : { x: 1980 + i * 300, y: 1980, w: 280, h: 120 })} className="comes" style={{ '--late': '.5s' } as CSSProperties} aria-label={app.name} onClick={() => go({ at: 'ecosystem', open: false })}><span className="app-line"><i style={{ backgroundImage: `url(${signOf(app) ?? ''})` }} /><span className="say">{app.name}</span></span></Press>)}</>;
}
/** One of them: its cube comes over from where it stood, and turns on the way. */
function Mine({ kept, cube, at, i, phone }: { kept: Kept; cube: Cube | null; at: Spot; i: number; phone: boolean }) {
  const frame = useFrame(); const leaving = useLeaving(); const box = useRef<HTMLSpanElement>(null); const from = useRef(stage.cornerOf(kept));
  useLayoutEffect(() => { const one = box.current; const parent = one?.offsetParent as HTMLElement | null; if (!one || !parent || !frame || calm()) return; const [x, y] = leaving ? stage.cornerOf(kept) : from.current; const seen = x > -frame.cell && y > -frame.cell && x < frame.width && y < frame.height; const k = frame.cell / one.offsetWidth; const here = parent.getBoundingClientRect(); const away = seen ? `translate(${x - here.left}px, ${y - here.top}px) scale(${k}) rotateY(-180deg)` : `translate(${(here.left < frame.width / 2 ? -1 : 1) * frame.cell * 5}px, 0) scale(.3) rotateY(-180deg)`; const move = leaving ? one.animate([{ transform: 'none', opacity: 1 }, { transform: away, opacity: 0.2 }], { duration: 440, easing: 'cubic-bezier(.5,0,.1,1)', fill: 'forwards' }) : one.animate([{ transform: away, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 640, delay: 60 + Math.min(i, 12) * 50, easing: 'cubic-bezier(.5,0,.1,1)', fill: 'backwards' }); return () => { if (!leaving) move.finish(); }; }, [leaving]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!frame) return null; const u = frame.unit; const mid = (at.s / 2) * u; const who = { ...(cube ?? kept), empty: false }; return <li><Press hold="mc" x={at.x} y={at.y} w={at.s} h={at.s * (phone ? 1.6 : 1.7)} className="mine" onClick={() => go({ at: 'wallet', who: kept.name ?? kept.address, part: 'all' })}>
    <span ref={box} className="mine-who" style={{ width: at.s * u, height: at.s * u }}><Who cube={who} className="fills" /></span><span className="put say is-bold is-middle fades" style={{ left: mid, top: (at.s + (phone ? 14 : 24)) * u, fontSize: letters(frame, phone ? 48 : 40), '--late': `${0.42 + Math.min(i, 12) * 0.05}s` } as CSSProperties}>{nameOf({ name: kept.name, address: kept.address }, 4)}</span><span className="put say tone-0 is-middle fades" style={{ left: mid, top: (at.s + (phone ? 74 : 76)) * u, fontSize: letters(frame, phone ? 36 : 30), '--late': `${0.46 + Math.min(i, 12) * 0.05}s` } as CSSProperties}>{placeText(who.x, who.y)}</span></Press></li>;
}
export { place, Say };
