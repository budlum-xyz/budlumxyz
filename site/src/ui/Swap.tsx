/** Participation: two tokens slide past each other into the other's room, and what they are worth goes along. */
import { useRef, useState, type CSSProperties } from 'react';
import { useTokens } from '../net/known.ts';
import { calm } from '../own/paint.ts';
import { useWords } from '../words.ts';
import { Digits, letters, place, Press, TokenSign, useEmpty, useFrame, useHoles, useLeaving, useLight } from './bits.tsx';
import { useTurns } from './flies.ts';

/** How much of the first is changed. */
const MUCH = 1200;
export function SwapSheet() {
  useTurns(useLeaving()); const frame = useFrame(); const { t, language } = useWords(); const phone = frame?.phone ?? false; const tokens = useTokens(); const price = tokens.find((one) => one.id === 'BTC')?.price ?? null; const [turned, setTurned] = useState(false); const [moves, setMoves] = useState(false); const first = useRef<HTMLSpanElement>(null); const second = useRef<HTMLSpanElement>(null); const much_ = useRef<(HTMLDivElement | null)[]>([]); useEmpty('ground', 'gather', 'mc', phone ? [[540, 452], [540, 1172]] : [[1110, 930], [2730, 930]]);
  useHoles('swap', [['mc', phone ? [[4, 4, 8, 7], [4, 14, 8, 7], [2, 6, 2, 13], [12, 6, 2, 13], [4, 11, 8, 2]] : [[14, 12, 9, 12], [41, 12, 9, 12], [23, 13, 18, 2], [23, 16, 18, 2], [28, 21, 8, 3]]]]); useLight('swap', phone ? { hold: 'mc', x: 540, y: 900, rx: 900, ry: 1000, lines: 0.8 } : { hold: 'mc', x: 1920, y: 1020, rx: 1900, ry: 1100, lines: 0.8 }); if (!frame) return null; const u = frame.unit;
  const rooms = phone ? [[420, 332], [420, 1052]] : [[960, 780], [2580, 780]]; const s = phone ? 240 : 300; const write = (n: number) => new Intl.NumberFormat(language, { maximumFractionDigits: n < 1 ? 4 : 0 }).format(n); const all = [{ token: 'BUD', much: write(MUCH) }, { token: 'BTC', much: price ? write(MUCH / price) : '—' }];
  const change = () => {
    if (moves) return; const next = !turned; setTurned(next); if (calm()) return; setMoves(true); const [a, b] = rooms; const across = (b[0] - a[0]) * u; const down = (b[1] - a[1]) * u; const timing = { duration: 1080, easing: 'linear' } as const; const way = (from: 0 | 1, over: boolean): Keyframe[] => {
      const dir = from ? -1 : 1; const k = phone ? 0.34 : 0.36; const e1 = 'cubic-bezier(.65,0,.35,1)'; const lane = phone ? (over ? 420 : -420) * u : (over ? -90 : 90) * u; if (phone) return [{ transform: `translate(0, ${-dir * down}px)`, easing: e1 }, { transform: `translate(${lane}px, ${-dir * down * 0.9}px) scale(${k})`, offset: 0.3, easing: e1 }, { transform: `translate(${lane}px, ${-dir * down * 0.1}px) scale(${k})`, offset: 0.7, easing: 'cubic-bezier(.34,1.3,.5,1)' }, { transform: 'none' }];
      return [{ transform: `translate(${-dir * across}px, 0)`, easing: e1 }, { transform: `translate(${-dir * across * 0.84}px, ${lane}px) scale(${k})`, offset: 0.28, easing: e1 }, { transform: `translate(${-dir * across * 0.16}px, ${lane}px) scale(${k})`, offset: 0.72, easing: 'cubic-bezier(.34,1.3,.5,1)' }, { transform: 'none' }];
    }; // What they are worth sinks where it stood, and comes up again under its token.
    much_.current.forEach((said, i) => { const from = (next ? i === 0 : i === 1) ? [-across, -down] : [across, down]; said?.animate([{ transform: `translate(${from[0]}px, ${from[1]}px)`, opacity: 1 }, { transform: `translate(${from[0]}px, ${from[1] + 36 * u}px)`, opacity: 0, offset: 0.2 }, { transform: `translate(0, ${36 * u}px)`, opacity: 0, offset: 0.201 }, { transform: `translate(0, ${36 * u}px)`, opacity: 0, offset: 0.62, easing: 'cubic-bezier(.22,1,.36,1)' }, { transform: 'none', opacity: 1 }], timing); });
    const one = first.current?.animate(way(next ? 0 : 1, true), timing); second.current?.animate(way(next ? 1 : 0, false), timing); if (one) one.onfinish = () => setMoves(false); else setMoves(false);
  };
  return <>{all.map(({ token, much }, i) => { const [x, y] = rooms[turned ? 1 - i : i]; const mid = x + s / 2; const top = phone ? y + 270 : y + 420; return <div key={token}><span ref={i ? second : first} className="put swap-token" style={{ ...place(frame, 'mc', x, y, s, s), zIndex: i ? 1 : 2 }}><span className="fills comes" data-cube="" style={{ '--late': `${0.14 + i * 0.08}s` } as CSSProperties}><TokenSign token={token} className="fills" /></span></span>
    <div ref={(one) => { much_.current[i] = one; }} className="put" style={place(frame, 'mc', mid, top)}><span className="put amount is-centred rises swap-much" style={{ '--late': `${0.3 + i * 0.08}s` } as CSSProperties}><Digits value={much} high={phone ? 104 : 110} /></span><span className="put say tone-2 is-middle fades" style={{ top: (phone ? 112 : 132) * u, fontSize: letters(frame, phone ? 40 : 38), '--late': `${0.44 + i * 0.08}s` } as CSSProperties}>{token}</span></div></div>; })}
    <Press className="button is-centred comes" style={{ ...place(frame, 'mc', phone ? 540 : 1920, phone ? 810 : 1308), height: (phone ? 108 : 84) * u, padding: `0 ${(phone ? 48 : 40) * u}px`, fontSize: letters(frame, phone ? 46 : 34), '--late': '.4s' } as CSSProperties} onClick={change}>{t('change')}</Press></>;
}
