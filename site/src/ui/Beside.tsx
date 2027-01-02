/**
 * What is written on the land itself, beside whoever it belongs to: the name
 * of the wallet one points at, and how much went from one to the other. It
 * lies over the lines as light as they are, goes along with the land, and is
 * only there where nobody stands in its way.
 */
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { parted } from '../../../shared/amounts.ts';
import type { Cube, Place } from '../../../shared/types.ts';
import { nameOf } from '../pictures.ts';
import { placeText } from '../words.ts';
import { stage, type Sum } from '../world/stage.ts';
import { Digits, letters, Tells, useExample, useFrame, useStage, wideOf } from './bits.tsx';

/** It stands where this cube is, wherever the land goes. */
function useAlong(place: Place) { const box = useRef<HTMLDivElement>(null); useLayoutEffect(() => { const put = () => { const [x, y] = stage.cornerOf(place); if (box.current) box.current.style.transform = `translate3d(${x}px, ${y}px, 0)`; }; put(); return stage.along(put); }, [place]); return box; }

/** Who it is one points at, and where that is: before one opens it. */
export function Pointed() { const over = useStage((shown) => shown.over); return over?.cube?.address ? <Name key={over.cube.address} place={over.place} cube={over.cube} /> : null; }
function Name({ place, cube }: { place: Place; cube: Cube }) {
  const frame = useFrame(); const tail = useExample(); const where_ = useRef<ReturnType<typeof stage.beside> | null>(null); useEffect(() => () => stage.alone_(), []); if (!frame || frame.phone) return null; const u = frame.unit; const z = stage.now().z; const side = frame.cell * z; const name = nameOf(cube, 5); const at = placeText(cube.x, cube.y);
  const big = letters(frame, 44); const small = letters(frame, 30); const most = Math.min(name.length * big * 0.56, 720 * u) + (cube.example ? wideOf(tail, 30, frame) * u + 15 * u : 0); const wide = Math.max(most, at.length * small * 0.5) + 24 * u; const where = (where_.current ??= stage.beside(place, Math.ceil(wide / side))); const [px, py] = stage.cornerOf(place); const high = big * 1.2 + small * 1.2 + 3 * u;
  const spot: CSSProperties = where === 'right' ? { left: px + side + 20 * u, top: py + side / 2 - high / 2 } : where === 'left' ? { right: frame.width - px + 20 * u, top: py + side / 2 - high / 2, textAlign: 'right' } : { left: px + side / 2, top: where === 'under' ? py + side + 14 * u : py - 14 * u - high, translate: '-50% 0', textAlign: 'center' };
  return <div className={`put pointed is-${where}`} style={spot} aria-hidden="true"><span className="with-it" style={{ gap: 15 * u, justifyContent: where === 'right' ? 'flex-start' : where === 'left' ? 'flex-end' : 'center' }}><span className="say is-bold cuts" style={{ fontSize: big, maxWidth: 760 * u }}>{name}</span>{cube.example && <span className="say tone-2"><Tells cube={cube} size={30} /></span>}</span><span className="say tone-0" style={{ fontSize: small }}>{at}</span></div>;
}

/** So much went, or came. On a phone it is only said to whoever gets it. */
function Went({ one }: { one: Sum }) {
  const box = useAlong(one.place); const frame = useFrame(); if (!frame) return null; const u = frame.unit; const [n, rest] = parted(one.said); const late = { '--late': `${one.wait}s`, '--long': `${one.long}s` } as CSSProperties;
  return <div ref={box} className={`along${one.gone ? ' is-gone' : ''}`} aria-hidden="true">{frame.phone ? <span className="went say is-middle" style={{ ...late, left: frame.cell / 2, top: frame.cell + 8 * u, fontSize: letters(frame, 40) }}>{`+${one.said}`}</span> : <span className="went" style={{ ...late, left: one.at[0] * frame.cell, top: one.at[1] * frame.cell }}><Digits value={n} high={46} /><span className="say tone-0" style={{ fontSize: letters(frame, 26) }}>{`${rest}${rest ? ' ' : ''}${one.token}`}</span></span>}</div>;
}
export function Sums() { const sums = useStage((shown) => shown.sums); return <>{sums.map((one) => <Went key={one.id} one={one} />)}</>; }
