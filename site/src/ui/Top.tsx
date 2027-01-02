/**
 * What stands on every screen: the name, the sparkle and the key. They lie on
 * the cubes, and none of them needs a place of its own. The sparkle opens the
 * menu: on one side of it are the colours, as Garden 1.2 has them, and under
 * it the four words. Where no network can be reached the page says so, and a
 * press connects it with the visitor's own Garden.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { MENU } from '../art/menu.ts';
import { CubesOf, Ring } from '../look/Choose.tsx';
import { putOn, useLook } from '../look/look.ts';
import { connects, useReach } from '../net/network.ts';
import { go, useView, type View } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { openGarden, thisDevice } from './garden.ts';
import { holesOf, type Hole } from '../world/frame.ts';
import { Filling, letters, Press, Put, Say, useFrame, useHoles, useStage, wideOf, Written } from './bits.tsx';

const PLACES = [['go', { at: 'go', id: null }], ['market', { at: 'market' }], ['ecosystem', { at: 'ecosystem', id: null }], ['participation', { at: 'participation' }]] as const satisfies readonly (readonly [string, View])[];
type Box = readonly [x: number, y: number, w: number, h: number];
/** The sparkle, and what comes out of it: everything beside it has the same middle as itself, half a cube above the lines. The words end where it ends. */
type Menu = { sparkle: Box; cubes: Box; ring: Box; /** Each word: its row, and how wide it can be pressed. */ words: Readonly<Record<(typeof PLACES)[number][0], Box>>; /** How high they are written. */ high: number; holes: readonly Hole[] };
const WIDE: Menu = {
  sparkle: [3682, 82, 76, 76], cubes: [3420, 90, 180, 60], ring: [3156, 36, 168, 168], high: 25, words: { go: [3660, 240, 98, 60], market: [3510, 300, 248, 60], ecosystem: [3420, 360, 338, 60], participation: [3310, 420, 448, 60] },
  holes: [[57, 1, 3, 2], [53, 0, 2, 4], [52, 1, 4, 2], [61, 4, 2, 1], [58, 5, 5, 1], [57, 6, 6, 1], [55, 7, 8, 1]],
};
const PHONE: Menu = {
  sparkle: [928, 172, 88, 88], cubes: [612, 180, 216, 72], ring: [366, 114, 204, 204], high: 30, words: { go: [880, 360, 134, 72], market: [716, 504, 298, 72], ecosystem: [604, 648, 410, 72], participation: [478, 792, 536, 72] },
  holes: [[9, 2, 3, 2], [6, 1, 2, 4], [5, 2, 4, 2], [13, 5, 2, 1], [11, 7, 4, 1], [9, 9, 6, 1], [7, 11, 8, 1]],
};
/** The cubes under the sparkle and under the key: they stay, but no petals are open there, and the flower keeps off them. */
const UNDER = { wide: { sparkle: [[61, 1, 2, 2]], key: [[30, 32, 4, 3]] }, phone: { sparkle: [[13, 2, 2, 2]], key: [[5, 28, 6, 3]] } } as const;

export function Top() {
  const reach = useReach(); const frame = useFrame(); const view = useView(); const { t } = useWords(); const phone = frame?.phone ?? false; const own = view.at === 'own'; const gives = useStage((shown) => shown.gives); useHoles('top', gives || !phone ? null : [['bl', [[1, 27, 14, 1]]]]);
  /** Nobody stands before what is said there, and no petals are open behind it. On a phone it is on both sides of the key. */ const [waits, setWaits] = useState(false); const none = reach === 'none'; const size = phone ? 32 : 26; const away = none ? t('away') : ''; const link = none ? t(waits ? 'gardenWaits' : 'link') : '';
  useEffect(() => { if (!frame) return; const { sparkle, key } = UNDER[phone ? 'phone' : 'wide']; const long = (said: string) => Math.ceil((wideOf(said, size, frame) * frame.unit) / frame.cell + 0.2); const said = !away ? [] : phone ? [...holesOf(frame, 'bl', [[1, 29, long(away), 2]]), ...holesOf(frame, 'br', [[15 - long(link), 29, long(link), 2]])] : holesOf(frame, 'br', [[63 - long(`${away}    ${link}`), 33, long(`${away}    ${link}`), 2]]); stage.keepOff('marks', [...holesOf(frame, 'tr', sparkle), ...said]); stage.keepOff('stands', [...holesOf(frame, 'bc', key), ...(phone ? holesOf(frame, 'bl', [[1, 27, 14, 1]]) : []), ...said]); return () => { stage.keepOff('marks', null); stage.keepOff('stands', null); }; }, [frame, phone, away, link]); if (!frame) return null;
  /** The browser asks whether this page may speak with the device. Where no Garden answers there, it is opened, or its page is. */ const connect = () => { if (waits) return; setWaits(true); void (thisDevice() === 'iphone' ? Promise.resolve(false) : connects()).then((is) => { setWaits(false); if (!is) openGarden(); }); };
  return <><div className="stands is-up is-name"><Filling name="name" hold="tc" {...(phone ? { x: 342, y: 156, w: 396, h: 48 } : { x: 1710, y: 66, w: 420, h: 51 })} className="name" aria-label={t('home')} onClick={() => { go({ at: 'land' }); stage.home(); }} /></div>
    <div className="stands is-up"><Sparkle /></div><div className="stands is-down">
    {none && (phone ? <><Say hold="bl" x={48} y={2160} size={size} tone={2} className="tells">{away}</Say><Press hold="br" x={1032} y={2160} className="say tone-0 tells is-right" style={{ fontSize: letters(frame, size) }} onClick={connect}>{link}</Press></> : <Put hold="br" x={3780} y={2039} className="tells is-right tells-row" style={{ fontSize: letters(frame, size) }}><span className="say tone-2">{away}</span><Press className="say tone-0" onClick={connect}>{link}</Press></Put>)}
    <Filling name="key" hold="bc" {...(phone ? { x: 456, y: 2119, w: 168, h: 81 } : { x: 1856, y: 2008, w: 128, h: 62 })} className={`lock${own ? ' is-open' : ''}`} aria-label={t('own')} aria-pressed={own} onClick={() => go(own ? { at: 'land' } : { at: 'own' })}>{!own && <span className="says is-right" style={{ fontSize: letters(frame, 30) }}>{t('own')}</span>}</Filling></div>
  </>;
}

/** The sparkle turns, and the menu is there: whatever is open under it steps back meanwhile. */
function Sparkle() {
  const frame = useFrame(); const [open, setOpen] = useState(false); const place = useRef<HTMLDivElement>(null); const look = useLook(); const { t } = useWords(); const view = useView(); const phone = frame?.phone ?? false; const menu = phone ? PHONE : WIDE; const here = PLACES.find(([, one]) => one.at === view.at)?.[0];
  /** The four words come when the page stands there, or as soon as somebody wants to see them. */ const [words, setWords] = useState<typeof MENU | null>(null); useEffect(() => { if (words) return; const timer = window.setTimeout(() => void import('../art/menu.ts').then((all) => setWords(all.MENU), () => undefined), open ? 0 : 1500); return () => window.clearTimeout(timer); }, [open, words]);
  useHoles('menu', open ? [['tr', menu.holes]] : null, (c, r, f) => (phone ? 0.02 : 0.012) * (f.columns - c) + 0.03 * r); useEffect(() => { setOpen(false); }, [view]); useEffect(() => { document.documentElement.toggleAttribute('data-menu', open); return () => document.documentElement.removeAttribute('data-menu'); }, [open]);
  useEffect(() => { if (!open) return; const press = (event: Event) => { if (event.target instanceof Node && !place.current?.contains(event.target)) setOpen(false); }; const key = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); place.current?.querySelector<HTMLElement>('.turns')?.focus(); } }; document.addEventListener('pointerdown', press); document.addEventListener('keydown', key, true); return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key, true); }; }, [open]);
  if (!frame) return null; const at = ([x, y, w, h]: Box) => ({ x, y, w, h });
  return <div ref={place}>
    <Filling name="sparkle" turned={open} hold="tr" {...at(menu.sparkle)} className={`turns${open ? ' is-on' : ''}`} aria-label={t('menu')} aria-expanded={open} onClick={() => setOpen((had) => !had)}>{!open && <span className="says is-left" style={{ fontSize: letters(frame, 30) }}>{t('menu')}</span>}</Filling>
    {open && <><Put hold="tr" {...at(menu.cubes)} className="menu-cubes" role="group" aria-label={t('ground')}><CubesOf look={look} onLook={putOn} names={{ ground: t('groundColour'), ink: t('inkColour'), ring: t('ring') }} onRing={() => place.current?.querySelector<HTMLElement>('.ring')?.focus()} /></Put>
      <Put hold="tr" {...at(menu.ring)}><Ring hue={look.hue} label={t('ring')} onHue={(hue) => putOn({ hue })} /></Put>
      <nav className={`places${here ? ' has-one' : ''}`} aria-label={t('places')}>{PLACES.map(([name, to], i) => <Press key={name} hold="tr" {...at(menu.words[name])} className={here === name ? 'is-here' : ''} style={{ '--i': i } as CSSProperties} aria-label={name} aria-current={here === name ? 'page' : undefined} onClick={() => go(here === name ? { at: 'land' } : to)}>{words && <Written one={words[name]} />}</Press>)}</nav></>}</div>;
}
