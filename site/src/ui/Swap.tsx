/** Participation: two tokens, and a press lets them change places. Nothing is changed on the network yet, so no amount and no rate is written. A press on one of them opens it: who holds it. */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { calm } from '../own/paint.ts';
import { go } from '../store.ts';
import { useWords } from '../words.ts';
import { letters, place, Press, TokenSign, useEmpty, useFrame, useHoles, useLight } from './bits.tsx';

export function SwapSheet() {
  const frame = useFrame(); const { t } = useWords(); const phone = frame?.phone ?? false; const [turned, setTurned] = useState(false); const both = useRef<(HTMLDivElement | null)[]>([]); const from = useRef<DOMRect[] | null>(null);
  useEmpty('ground', 'gather', 'mc', phone ? [[540, 600], [540, 1140]] : [[1500, 960], [2340, 960]]); useHoles('swap', [['mc', phone ? [[5, 7, 6, 6], [5, 13, 6, 1], [5, 14, 6, 6]] : [[22, 13, 6, 6], [28, 15, 8, 2], [36, 13, 6, 6]]]]); useLight('swap', phone ? { hold: 'mc', x: 540, y: 900, rx: 900, ry: 1000, lines: 0.8 } : { hold: 'mc', x: 1920, y: 1020, rx: 1500, ry: 1000, lines: 0.8 });
  /** Each goes to the place of the other, straight, one a little over and one a little under the middle. */
  useLayoutEffect(() => { const was = from.current; from.current = null; if (!was || calm()) return; both.current.forEach((one, i) => { if (!one) return; const now = one.getBoundingClientRect(); const [dx, dy] = [was[i].left - now.left, was[i].top - now.top]; const side = (i ? 1 : -1) * now.height * 0.16; one.animate([{ translate: `${dx}px ${dy}px` }, { translate: phone ? `${dx / 2 + side * 3}px ${dy / 2}px` : `${dx / 2}px ${dy / 2 + side}px` }, { translate: '0 0' }], { duration: 620, easing: 'cubic-bezier(.45,0,.2,1)' }); }); }, [turned, phone]);
  if (!frame) return null; const u = frame.unit; const rooms = phone ? [[540, 570], [540, 1104]] : [[1500, 862], [2340, 862]]; const s = 156;
  return <>{['BUD', 'BTC'].map((token, i) => { const [x, y] = rooms[turned ? 1 - i : i]; return <div key={token} ref={(one) => { both.current[i] = one; }} className="put swap-token comes" style={{ ...place(frame, 'mc', x - 180, y, 360), zIndex: i ? 1 : 2, '--late': `${0.1 + i * 0.06}s` } as CSSProperties}><Press className="swap-press" aria-label={`${token}, ${t('holders')}`} onClick={() => go({ at: 'token', token, near: null })}><span className="swap-sign" style={{ width: s * u, height: s * u }}><TokenSign token={token} className="fills" /></span><span className="say tone-2" style={{ fontSize: letters(frame, phone ? 38 : 32), marginTop: 26 * u }}>{token}</span></Press></div>; })}
    <Press className="button is-centred comes" style={{ ...place(frame, 'mc', phone ? 540 : 1920, phone ? 940 : 930), height: (phone ? 68 : 60) * u, padding: `0 ${(phone ? 40 : 34) * u}px`, fontSize: letters(frame, phone ? 36 : 30), '--late': '.24s' } as CSSProperties} onClick={() => { from.current = both.current.map((one) => one?.getBoundingClientRect() ?? new DOMRect()); setTurned((had) => !had); }}>{t('change')}</Press></>;
}
