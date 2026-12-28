/**
 * What stands on every screen, always in the same place: the name, the
 * sparkle with the three grounds, the four words and the key. The cubes are
 * gone where they stand. As long as the network is an example, it says so.
 */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { GROUNDS, putOn, snap, STEP, useLook } from '../look/look.ts';
import { useNetwork } from '../net/network.ts';
import { go, useView, type View } from '../store.ts';
import { useWords, type Word } from '../words.ts';
import { stage } from '../world/stage.ts';
import { holesOf, type Hole } from '../world/frame.ts';
import { letters, Mark, Press, Put, Say, tightOf, useFrame, useHoles, useStage, Written } from './bits.tsx';

const PLACES = [['go', { at: 'go' }], ['market', { at: 'market', price: false }], ['ecosystem', { at: 'ecosystem', open: false }], ['participation', { at: 'participation' }]] as const satisfies readonly (readonly [string, View])[];
/** Where the four words stand: x, y, how wide and how high they can be pressed. */
const WIDE = { go: [182, 1740, 120, 60], market: [182, 1800, 240, 60], ecosystem: [182, 1860, 330, 60], participation: [182, 1920, 430, 60] } as const;
const PHONE = { go: [48, 1656, 160, 72], market: [480, 1656, 280, 72], ecosystem: [48, 1800, 400, 72], participation: [480, 1800, 540, 72] } as const;
const HOLES = { wide: [['bl', [[3, 29, 2, 1], [3, 30, 4, 1], [3, 31, 5, 1], [3, 32, 7, 1]]], ['tr', [[61, 1, 2, 2]]]], phone: [['tc', [[4, 2, 8, 1]]], ['tr', [[13, 2, 2, 2]]], ['bl', [[1, 23, 2, 1], [7, 23, 4, 1], [1, 25, 6, 1], [7, 25, 8, 1]]]] } as const;
/** The cubes of the key: they turn with it. */
const LOCK = { wide: [[30, 33, 4, 2]], phone: [[5, 29, 6, 2]] } as const; const TURNED = { wide: [[30, 32, 2, 4]], phone: [[7, 28, 2, 4]] } as const;
const NAMES: Record<(typeof GROUNDS)[number], Word> = { dark: 'black', colored: 'green', light: 'white' };

export function Top() {
  const { source } = useNetwork(); const frame = useFrame(); const view = useView(); const { t } = useWords(); const phone = frame?.phone ?? false; const own = view.at === 'own'; const tight = tightOf(frame); const away = useStage((shown) => shown.finds || shown.writes) && phone; const gives = useStage((shown) => shown.gives); useHoles('top', gives ? null : phone ? (away ? HOLES.phone.slice(0, 2) : HOLES.phone) : [['tc', [[21 + tight, 3, 22 - tight * 2, 1]]], ...HOLES.wide]); useHoles('lock', gives ? null : [['bc', (own ? TURNED : LOCK)[phone ? 'phone' : 'wide']]]);
  // On a phone the words, the field and the key step aside now and then. The flower does not take their place meanwhile.
  useEffect(() => { if (!frame?.phone) return; stage.keepOff('stands', [...holesOf(frame, 'bl', [...HOLES.phone[2][1], [1, 27, 14, 1]]), ...holesOf(frame, 'bc', LOCK.phone)]); return () => stage.keepOff('stands', null); }, [frame]); if (!frame) return null; const words = phone ? PHONE : WIDE; const here = PLACES.find(([, one]) => one.at === view.at)?.[0]; const said = { fontSize: letters(frame, phone ? 44 : 38) };
 return <><div className="stands is-up">
    <Press hold="tc" {...(phone ? { x: 342, y: 156, w: 396, h: 48 } : { x: 1689, y: 62, w: 462, h: 56 })} className="name" aria-label={t('home')} onClick={() => { go({ at: 'land' }); stage.home(); }}><i className="logo" /></Press>
    <Grounds /></div><div className="stands is-down">
    <nav className={`places${here ? ' has-one' : ''}${away ? ' is-away' : ''}`} inert={away} aria-label={t('menu')}>{PLACES.map(([name, to]) => { const [x, y, w, h] = words[name]; return <Press key={name} hold="bl" x={x} y={y} w={w} h={h} className={here === name ? 'is-here' : ''} aria-label={name} aria-current={here === name ? 'page' : undefined} onClick={() => go(here === name ? { at: 'land' } : to)}><Written word={name} /></Press>; })}</nav>
    {source?.example && <Say hold={phone ? 'bl' : 'br'} x={phone ? 48 : 3780} y={phone ? 2160 : 2039} size={phone ? 34 : 30} tone={3} className={`tells${phone ? '' : ' is-right'}`}>{t('example')}</Say>}
    <Press hold="bc" {...(phone ? { x: 432, y: 2108, w: 216, h: 104 } : { x: 1830, y: 1996, w: 180, h: 87 })} className={`lock${own ? ' is-open' : ''}`} aria-label={t('own')} aria-pressed={own} onClick={() => go(own ? { at: 'land' } : { at: 'own' })}><Mark name="key" />{!own && <span className="says is-right" style={said}>{t('own')}</span>}</Press></div>
  </>;
}

/** The sparkle turns, and beside it lie the three grounds; on the coloured one the ring beside them turns its hue. On a phone it stands under them, and what is open there steps back for it. */
function Grounds() {
  const frame = useFrame(); const [open, setOpen] = useState(false); const place = useRef<HTMLDivElement>(null); const { ground, hue } = useLook(); const { t } = useWords(); const view = useView(); const phone = frame?.phone ?? false; const ring = open && ground === 'colored'; const three: readonly Hole[] = phone ? [[9, 3, 4, 1]] : [[57, 2, 3, 1]]; const round: readonly Hole[] = phone ? [[10, 4, 2, 1], [9, 5, 4, 2], [10, 7, 2, 1]] : [[53, 1, 3, 3]];
  useHoles('grounds', open ? [['tr', ring ? [...three, ...round] : three]] : null); useEffect(() => { setOpen(false); }, [view]); useEffect(() => { if (open) stage.prepares(hue); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!open) return; const press = (event: Event) => { if (event.target instanceof Node && !place.current?.contains(event.target)) setOpen(false); }; const key = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); } }; document.addEventListener('pointerdown', press); document.addEventListener('keydown', key, true); return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key, true); }; }, [open]);
  if (!frame) return null; const at = phone ? { x: 612, y: 216, s: 72, gap: 96 } : { x: 3420, y: 120, s: 60, gap: 60 };
  return <div ref={place}>
    {open && <div className="grounds" role="group" aria-label={t('ground')}>{GROUNDS.map((one, i) => <Press key={one} hold="tr" x={at.x + i * at.gap} y={at.y} w={at.s} h={at.s} style={{ '--i': 2 - i } as CSSProperties} aria-label={t(NAMES[one])} aria-pressed={ground === one} onClick={() => putOn({ ground: one })}><i className={`put ground is-${one}`} style={{ inset: 0 }} /></Press>)}</div>}
    {ring && <Ring hue={hue} phone={phone} label={t('ring')} />}
    <Press hold="tr" {...(phone ? { x: 912, y: 156, w: 120, h: 120 } : { x: 3660, y: 60, w: 120, h: 120 })} className={`turns${open ? ' is-on' : ''}`} aria-label={t('ground')} aria-expanded={open} onClick={() => setOpen((had) => !had)}><Mark name="sparkle" /><Mark name="sparkle-open" />{!open && <span className="says is-left" style={{ fontSize: letters(frame, 38) }}>{t('ground')}</span>}</Press>
  </div>;
}
function Ring({ hue, phone, label }: { hue: number; phone: boolean; label: string }) {
  const held = useRef(false); const point = (event: PointerEvent<HTMLDivElement>) => { const { left, top, width, height } = event.currentTarget.getBoundingClientRect(); putOn({ hue: snap((Math.atan2(event.clientX - left - width / 2, top + height / 2 - event.clientY) * 180) / Math.PI + 270) }); };
  const key = (event: KeyboardEvent) => { const by = ({ ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP } as Record<string, number>)[event.key]; if (by) { event.preventDefault(); putOn({ hue: snap(hue + by) }); } };
  return <Put hold="tr" {...(phone ? { x: 616, y: 300, w: 280, h: 280 } : { x: 3180, y: 60, w: 180, h: 180 })} className="ring" style={{ '--at': `${hue + 90}deg` } as CSSProperties} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={348} aria-valuenow={hue} onKeyDown={key} onPointerDown={(event) => { held.current = true; event.currentTarget.setPointerCapture(event.pointerId); point(event); }} onPointerMove={(event) => { if (held.current) point(event); }} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }} />;
}
