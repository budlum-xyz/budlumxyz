/**
 * The cubes that are left of the ground when one is behind it: a few in the
 * corners, near and blurred, as on a pane one has just come through. Others
 * fly past while one goes.
 */
import type { CSSProperties } from 'react';
import { place, useFrame } from './bits.tsx';

/** x, y, how large against a cube, how it is turned round each of its axes, and how blurred it is: 2728:4. */
type Left = readonly [x: number, y: number, size: number, rx: number, ry: number, rz: number, blur: number];
const WIDE: readonly Left[] = [[-20, -60, 5.2, -24, 32, -12, 10], [330, -70, 3.4, 30, -18, 8, 5], [610, 60, 1.6, -34, 20, -14, 1.5], [40, 330, 2.6, 18, -40, 10, 4], [250, 360, 1.2, -20, 30, 24, 0], [60, 560, 1.1, 34, 10, -20, 0], [3560, 1880, 5.6, 22, -28, 10, 11], [3330, 2010, 3.2, -30, 22, -16, 5], [3700, 1640, 2.4, 26, 34, 12, 3], [3560, 1560, 1.2, -28, -24, 30, 0], [3230, 2060, 1.3, 20, 40, -10, 0], [3740, 420, 2.8, -18, -36, 14, 5], [3690, 700, 1.3, 30, 24, -26, 0], [-60, 1980, 3.6, -26, -30, 12, 6], [190, 2060, 1.7, 24, 20, -18, 1.5], [60, 1880, 1.1, -34, 28, 16, 0]];
const PHONE: readonly Left[] = [[-20, 250, 2.8, -24, 32, -12, 5], [150, 60, 1.5, 26, -20, 14, 1.5], [1000, 420, 1.3, -28, 24, -30, 0], [1050, 1560, 2.6, 22, -28, 10, 4], [-10, 1600, 2.2, -26, -30, 12, 3], [90, 1430, 1, 24, 26, -20, 0], [960, 120, 1, 30, 20, 10, 0]];
export function Corners() {
  const frame = useFrame(); if (!frame) return null; const { phone, unit } = frame; const [mx, my, all, cube] = phone ? [540, 960, PHONE, 72] : [1920, 1120, WIDE, 60];
  return <div className="corners" aria-hidden="true">
    {all.map(([x, y, size, rx, ry, rz, blur], i) => { const s = cube * size; const [cx, cy] = [x + s / 2 - mx, y + s / 2 - my]; const a = Math.atan2(cy, cx); const r = (phone ? 90 : 260) + ((i * 97) % (phone ? 160 : 420)); return <span key={i} className="corner" style={{ ...place(frame, `${y < my ? 't' : 'b'}${x < mx ? 'l' : 'r'}`, x, y, s, s), '--x': `${(Math.cos(a) * r - cx) * unit}px`, '--y': `${(Math.sin(a) * r * 0.8 - cy) * unit}px`, '--s': Math.min(1, 60 / s), '--late': `${0.04 + (i % 7) * 0.05}s`, '--dim': Math.min(1, 0.42 + 0.1 * size), perspective: s * 5 * unit } as CSSProperties}><i style={{ '--turned': `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`, filter: blur ? `blur(${blur * unit}px)` : undefined } as CSSProperties} /></span>; })}
    {Array.from({ length: phone ? 8 : 14 }, (_, k) => { const n = phone ? 8 : 14; const a = (k / n) * Math.PI * 2 + 0.2 + (k % 3) * 0.13; const r = (phone ? 70 : 200) + ((k * 71) % (phone ? 130 : 330)); const far = phone ? 0.5 : 1; return <span key={`past${k}`} className="passes" style={{ ...place(frame, 'mc', mx + Math.cos(a) * r - 120, my + Math.sin(a) * r * 0.75 - 120, 240, 240), '--x': `${Math.cos(a) * (2500 + ((k * 137) % 700)) * unit * far}px`, '--y': `${Math.sin(a) * (1700 + ((k * 91) % 500)) * unit}px`, '--late': `${0.02 + (k % 6) * 0.055}s`, perspective: 1100 * unit } as CSSProperties}><i style={{ '--turned': `rotateX(${(k % 2 ? -1 : 1) * (50 + ((k * 17) % 60))}deg) rotateY(${(k % 3 ? 1 : -1) * (60 + ((k * 23) % 70))}deg)` } as CSSProperties} /></span>; })}</div>;
}
