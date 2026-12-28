/**
 * The colours are chosen where Garden 1.2 chooses them (budlum.com,
 * src/look/Choose.tsx): three cubes beside each other, and the ring. A press
 * on the first turns the ground, on the second the writing; the third is what
 * neither of them is, and leads to the ring, on which his flower goes round.
 */
import { useRef, type CSSProperties } from 'react';
import { BLOOM } from '../art/signs.ts';
import { snap, STEP, turnGround, turnInk, type Look } from './look.ts';

/** The ring as he painted it: the green stands above on the right, and the others follow it clockwise. Where each colour is on it, in degrees from above. */
const ON_RING: readonly (readonly [hue: number, degrees: number])[] = [[96, 45], [168, 110], [204, 165], [272, 235], [350, 305], [405, 360], [456, 405]];
const between = (from: 0 | 1, value: number) => { const to = from ? 0 : 1; let v = value; const low = ON_RING[0][from]; while (v < low) v += 360; while (v >= low + 360) v -= 360; const i = Math.max(1, ON_RING.findIndex((one) => one[from] > v)); const [a, b] = [ON_RING[i - 1], ON_RING[i]]; return a[to] + ((v - a[from]) / (b[from] - a[from])) * (b[to] - a[to]); };
export const degreesOf = (hue: number) => between(0, hue);
export const hueAt = (degrees: number) => snap(between(1, degrees));

export function Ring({ hue, label, onHue }: { hue: number; label: string; onHue: (hue: number) => void }) {
  const place = useRef<HTMLDivElement>(null); const held = useRef(false); /** It takes the short way round, also over the top. */ const turned = useRef(degreesOf(hue)); const to = degreesOf(hue); turned.current += ((((to - turned.current) % 360) + 540) % 360) - 180;
  const take = (event: { clientX: number; clientY: number }) => { const box = place.current?.getBoundingClientRect(); if (!box) return; const next = hueAt((Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY) * 180) / Math.PI); if (next !== hue) onHue(next); };
  return <div ref={place} className="ring" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={360 - STEP} aria-valuenow={hue}
    onPointerDown={(event) => { held.current = true; event.currentTarget.setPointerCapture(event.pointerId); take(event); }} onPointerMove={(event) => { if (held.current) take(event); }} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }}
    onKeyDown={(event) => { const step = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? STEP : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -STEP : 0; if (step) { event.preventDefault(); onHue(snap(hue + step)); } }}>
    <span className="ring-colours" /><span className="ring-way" style={{ '--turn': `${turned.current}deg` } as CSSProperties}><svg viewBox="-3 -3 106 106" aria-hidden="true">{BLOOM.petals.map((d) => <path key={d} d={d} />)}</svg></span></div>;
}
export type Names = { ground: string; ink: string; ring: string };
/** The three cubes alone. They stand on the grid, so they are as large as its cubes. */
export function CubesOf({ look, onLook, names, onRing }: { look: Look; onLook: (look: Partial<Look>) => void; names: Names; onRing: () => void }) {
  return <span className="choose-cubes">
    <button type="button" className="choose-cube" data-of="ground" aria-label={names.ground} onClick={() => onLook(turnGround(look))} /><button type="button" className="choose-cube" data-of="ink" aria-label={names.ink} onClick={() => onLook(turnInk(look))} />
    <button type="button" className="choose-cube" data-of="hue" aria-label={names.ring} onClick={onRing} /></span>;
}
