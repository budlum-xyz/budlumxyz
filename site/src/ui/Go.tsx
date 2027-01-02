/**
 * Go: the way something went, from hand to hand. Everybody who had it stands
 * on the ground, and the cubes open from one to the next as they do when money
 * goes over the land; what they passed stays open a little. At the side is
 * what it is, and what else is on its way. A picture somebody has in their
 * wallet is looked at here too.
 */
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { Cube, Nft, Place } from '../../../shared/types.ts';
import { learn } from '../net/known.ts';
import { useAsk } from '../net/network.ts';
import { calm } from '../own/paint.ts';
import { nameOf } from '../pictures.ts';
import { back, go } from '../store.ts';
import { useWords, when } from '../words.ts';
import { stage } from '../world/stage.ts';
import { moved, pointOf, type Frame, type Hole } from '../world/frame.ts';
import { useParts } from './flies.ts';
import { Picture } from './Picture.tsx';
import { letters, place, Press, Say, useEmpty, useFrame, useHoles, useLeaving, useLight, Who } from './bits.tsx';

const late = (s: number) => ({ '--late': `${s}s` }) as CSSProperties;
/** So many hands have room; of a longer way one sees the first and the last ones. */
const MOST = 6;
/** Where each of them stands, in cubes of the page: up and down in turn, so that a way between two of them goes through the ground. Each is two cubes wide. */
function spotsOf(frame: Frame, many: number): { c: number; r: number }[] {
  const { phone, columns, rows } = frame; if (phone) { const top = 15; const step = Math.max(3, Math.min(5, Math.floor((rows - top - 8) / Math.max(1, many - 1)))); return Array.from({ length: many }, (_, i) => ({ c: i % 2 ? columns - 5 : 2, r: top + i * step })); }
  const wide = columns - 22; const step = Math.max(5, Math.min(10, Math.floor((wide - 2) / Math.max(1, many - 1)))); const left = 2 + Math.max(0, Math.round((wide - (many - 1) * step - 2) / 2)); const mid = Math.round(rows / 2); return Array.from({ length: many }, (_, i) => ({ c: left + i * step, r: mid + (i % 2 ? 2 : -4) }));
}
/** How long one hand takes to the next. */
const APART = 0.12;
export function GoSheet({ id }: { id: string | null }) {
  const frame = useFrame(); const leaving = useLeaving(); const { t, language } = useWords(); const phone = frame?.phone ?? false; const ways = useAsk('ways', (source) => source.ways()); const asked = useAsk(id ? `way ${id}` : null, (source) => source.way(id ?? '')); const one = id ? asked.value ?? ways.value?.find((had) => had.nft.id === id) : ways.value?.[0]; const none = id ? asked.value === null : ways.value !== undefined && !ways.value.length; useEffect(() => { if (one) learn(one.who); }, [one]);
  const hands = useMemo(() => { if (!one) return []; const all = one.steps.map((step) => ({ step, who: one.who.find((who) => who.address === step.to) ?? { address: step.to, name: null } as Pick<Cube, 'address' | 'name'> & Partial<Cube> })); return all.length <= MOST ? all : [all[0], ...all.slice(1 - MOST)]; }, [one]); const spots = useMemo(() => (frame ? spotsOf(frame, Math.max(1, hands.length)) : []), [frame, hands.length]); const c = phone ? 72 : 60; /** They stand on the cubes of this page, however many it has; the drawing counts from its own middle. */ const aside = frame ? moved(frame, 'tl')[0] : 0;
  useEmpty('ground', 'gather', phone ? 'tc' : 'tl', spots.length ? spots.map((spot) => [(spot.c - aside + (phone ? 1.5 : 1)) * c, (spot.r + 1) * c] as const) : [[600, 600]], Boolean(one));
  useHoles('go', one ? [['tl', spots.flatMap((spot, i): Hole[] => { const name = Math.max(4, Math.min(6, Math.ceil(nameOf(hands[i]?.who ?? { address: '', name: null }, 4).length * 0.42) + 1)); const at = spot.c - aside + (phone ? 1 : 0); return [[at, spot.r, 2, 2], [at + 1 - Math.floor(name / 2), spot.r + 2, name, phone ? 1 : 2]]; })], ['tr', phone ? [[14, 5], [1, 5, 5, 5], [6, 5, 8, 5]] : [[46, 3], [47, 4, 7, 7], [47, 11, 10, 2]]]] : null); useLight('go', one ? (phone ? { hold: 'tc', x: 540, y: 1400, rx: 900, ry: 1100, lines: 0.7 } : { hold: 'tl', x: ((frame?.columns ?? 64) - 18) * 30, y: (frame?.rows ?? 36) * 30, rx: 1500, ry: 1000, lines: 0.75 }) : null);
  // From hand to hand, one after the other; what was passed stays a little open as long as one looks at it.
  const [passed, setPassed] = useState(calm() ? MOST : 0); const [again, setAgain] = useState(0); const key = one ? `${one.nft.id} ${spots.length} ${frame?.width} ${frame?.height} ${again}` : '';
  useEffect(() => {
    if (!key || leaving || !frame) return; const at = (i: number): Place => { const [x, y] = [frame.x0 + (spots[i].c + 0.5) * frame.cell, frame.y0 + (spots[i].r + 0.5) * frame.cell]; return stage.placeAt(x, y); }; const timers: number[] = []; if (calm()) { setPassed(MOST); for (let i = 1; i < spots.length; i++) stage.trail(at(i - 1), at(i), 0); return () => stage.trail(null); }
    setPassed(0); timers.push(window.setTimeout(() => { setPassed(1); let from = 0.34; for (let i = 1; i < spots.length; i++) { from = stage.trail(at(i - 1), at(i), from) + APART; timers.push(window.setTimeout(() => setPassed((had) => Math.max(had, i + 1)), (from - APART) * 1000)); } }, 520)); return () => { for (const timer of timers) window.clearTimeout(timer); stage.trail(null); };
  }, [key, leaving]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!frame) return null; const u = frame.unit; const s = 2 * frame.cell; const closing = phone ? [972, 360, 72] : [2760, 180, 60];
  return <><Press hold="tr" x={closing[0]} y={closing[1]} w={closing[2]} h={closing[2]} className="close fades" aria-label={t('close')} onClick={back}><i className="close-petals" /></Press>
    {hands.map(({ step, who }, i) => { const { c: column, r } = spots[i] ?? { c: 0, r: 0 }; const last = i === hands.length - 1; return <Press key={step.hash} className={`stop${passed > i ? ' is-passed' : ''}${last ? ' is-last' : ''}`} style={{ left: frame.x0 + column * frame.cell, top: frame.y0 + r * frame.cell, width: s, height: s }} onClick={() => go({ at: 'wallet', who: who.name ?? who.address, part: 'all' })}><Who cube={{ role: 'person', empty: false, ...who }} className="fills" /><span className="stop-said" style={{ top: s + 10 * u }}><b className="say is-bold cuts" style={{ fontSize: letters(frame, phone ? 36 : 32), maxWidth: 5.6 * frame.cell }}>{nameOf(who, 4)}</b>{!phone && <span className="say tone-3" style={{ fontSize: letters(frame, 25) }}>{when(step.at, language).split('  ')[0]}</span>}</span></Press>; })}
    {one && <What key={one.nft.id} nft={one.nft} owner={hands[hands.length - 1]?.who ?? null} phone={phone} frame={frame} onAgain={() => setAgain((n) => n + 1)} />}{ways.value && <Others all={ways.value.map((way) => way.nft)} here={one?.nft.id ?? null} phone={phone} frame={frame} />}{none && <Say hold={phone ? 'mc' : 'ml'} x={phone ? 540 : (frame.columns - 18) * 30} y={phone ? 1000 : 1080} size={phone ? 42 : 34} tone={2} middle className="comes">{t('nothing')}</Say>}<span className="hush" role="status">{none ? t('nothing') : ''}</span></>;
}
/** What it is, and who has it now. A press on it sends it on its way once more. */
function What({ nft, owner, phone, frame, onAgain }: { nft: Nft; owner: (Pick<Cube, 'address' | 'name'> & Partial<Cube>) | null; phone: boolean; frame: Frame; onAgain: () => void }) {
  const { t } = useWords(); const { box, flown } = useParts<HTMLDivElement>(`nft ${nft.id}`); const u = frame.unit; const [x, y, s, tx, ty] = phone ? [36, 360, 360, 432, 384] : [2820, 240, 420, 2820, 680];
  return <div ref={box}><Press hold="tr" x={x} y={y} w={s} h={s} data-part={`nft ${nft.id}`} className={flown ? 'flown' : 'comes'} aria-label={`${nft.title}, ${t('way')}`} style={late(0.06)} onClick={onAgain}><Picture /></Press><div className="put with-it comes" style={{ ...place(frame, 'tr', tx, ty), gap: (phone ? 16 : 15) * u, maxWidth: (phone ? 560 : 780) * u, ...late(0.16) }}><span className="say is-bold cuts" style={{ fontSize: letters(frame, phone ? 48 : 42) }}>{nft.title}</span>{nft.example && <span className="say tone-2" style={{ fontSize: letters(frame, phone ? 34 : 30) }}>{`(${t('example')})`}</span>}</div>{owner && <Press hold="tr" x={tx} y={ty + (phone ? 74 : 56)} className="say tone-0 comes" style={{ fontSize: letters(frame, phone ? 36 : 30), ...late(0.22) }} onClick={() => go({ at: 'wallet', who: owner.name ?? owner.address, part: 'all' })}><span className="go-owner"><i style={{ width: 44 * u, height: 44 * u }}><Who cube={{ role: 'person', empty: false, ...owner }} className="fills" /></i><span className="cuts" style={{ maxWidth: (phone ? 530 : 690) * u }}>{nameOf(owner, 4)}</span></span></Press>}</div>;
}
/** What else is on its way, small and beside each other. */
function Others({ all, here, phone, frame }: { all: readonly Nft[]; here: string | null; phone: boolean; frame: Frame }) {
  const { t } = useWords(); const list = all.filter((one) => one.id !== here).slice(0, phone ? 3 : 4); const [left, top] = pointOf(frame, 'tr', phone ? 432 : 2820, phone ? 600 : 900); useHoles('others', list.length && !phone ? [['tr', [[47, 14, list.length * 3, 3]]]] : null); if (!list.length) return null; const u = frame.unit; const s = (phone ? 120 : 156) * u; return <div className="put go-others" style={{ left, top, gap: 24 * u }} role="group" aria-label={t('goods')}>{list.map((nft, i) => <button key={nft.id} type="button" className="press comes" style={{ width: s, height: s, position: 'relative', ...late(0.28 + i * 0.05) }} aria-label={nft.title} onClick={() => go({ at: 'go', id: nft.id })}><Picture /></button>)}</div>;
}
