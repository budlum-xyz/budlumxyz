/**
 * The market. The ground folds along its middle and is a room of two walls;
 * the floor is the bare colour. In it stands one flower. Whoever comes nearer
 * reads its price where its shadow falls.
 */
import { useLayoutEffect, type CSSProperties } from 'react';
import { useNetwork } from '../net/network.ts';
import { go } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { Digits, letters, Press, useEmpty, useFrame, useLeaving } from './bits.tsx';
import { Flower } from './Flower.tsx';

/** What the flower costs in the example. There is no market on the network yet: there it has no price. */
const PRICE = '120';
export function MarketSheet({ price: asked }: { price: boolean }) {
  const { source } = useNetwork(); const sold = source?.example ?? false; const price = asked && sold; const frame = useFrame(); const leaving = useLeaving(); const { t } = useWords(); useLayoutEffect(() => { if (leaving) return; stage.goTo('room'); return () => { window.setTimeout(() => { if (stage.now().side === 'room') stage.goTo('front'); }, 420); }; }, [leaving]); const phone_ = frame?.phone ?? false; useEmpty('ground', 'gather', phone_ ? 'mc' : 'mc', phone_ ? [[540, 1305]] : [[1912, 1623]]); if (!frame) return null;
  const { phone, unit: u, cell: c, cx, cy, width, height } = frame; const eye = phone ? frame.y0 + frame.mid * c - c * 1.5 : cy; const foot = phone ? frame.y0 + frame.mid * c + c * 3.8 : Math.min(cy + c * 6, frame.y0 + (frame.rows - 12) * c); const up = Math.ceil((foot + c * 8) / c) * c; const reach = Math.ceil(Math.max(cx, width - cx) / c) * c + (phone ? c * 4 : 0); const stand = phone ? foot + c * 0.35 : foot + c * 2.95; const size = phone ? 0.0297 * c : 0.0374 * c; const paper = { width: size * 420, height: size * 420, x: size * 210, y: size * 372 }; const high = phone ? 269 : 338;
  const wall = { width: reach, height: up, top: foot - up } as const;
  return <div className={`room${leaving ? ' is-folding' : ''}${price ? ' is-near' : ''}`} style={{ '--eye': `${eye}px`, '--foot': `${foot}px`, '--cx': `${cx}px`, '--stand': `${stand}px` } as CSSProperties}>
    <div className="floor" style={{ left: cx - 1625 * u * (phone ? 0.75 : 1), top: foot - 614 * u * (phone ? 0.6 : 1), width: 3250 * u * (phone ? 0.75 : 1), height: 1456 * u * (phone ? 0.7 : 1), transformOrigin: `50% ${stand - (foot - 614 * u * (phone ? 0.6 : 1))}px` }} />
    <div className="walls" style={{ perspective: 2600 * u, perspectiveOrigin: `${cx}px ${eye}px`, transformOrigin: `${cx}px ${stand}px` }}>
      <div className="wall is-left" style={{ ...wall, left: cx - reach, transformOrigin: `100% ${up - (foot - eye)}px`, backgroundPosition: `right 0 top 0` }}><i /></div><div className="wall is-right" style={{ ...wall, left: cx, transformOrigin: `0 ${up - (foot - eye)}px` }}><i /></div></div>
    <div className="ceiling" style={{ height: phone ? c * 6 : c * 8 }} />
    <Press className="bloom" style={{ left: cx - paper.x, top: stand - paper.y, width: paper.width, height: paper.height, transformOrigin: `${paper.x}px ${paper.y}px` }} aria-label={t('price')} aria-expanded={sold ? price : undefined} onClick={() => { if (sold) go({ at: 'market', price: !price }); }}><Flower kind={{ n: 8, tint: 'white' }} {...paper} size={size} opens={0.5} /></Press>
    <div className="cost" aria-hidden={!price} role="status" style={{ left: 0, width, top: stand + (phone ? 45 : 80) * u, perspective: 3000 * u, perspectiveOrigin: '50% 0' }}><span className="cost-lies">{sold && <Digits value={PRICE} high={high} />}<span className="say tone-0" style={{ fontSize: Math.min(letters(frame, phone ? 59 : 94), height) }}>{sold ? 'BUD' : ''}</span></span></div></div>;
}
