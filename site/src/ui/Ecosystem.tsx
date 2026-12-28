/** The ecosystem. An app stands in an opening of the ground, in the form of its own petals, and one press opens it. There is one so far; the rest of the ground is free. */
import type { CSSProperties } from 'react';
import { sameLook, useLook } from '../look/look.ts';
import { useApps } from '../net/known.ts';
import { GARDEN, signOf } from '../pictures.ts';
import { keepApp } from '../store.ts';
import { useWords } from '../words.ts';
import type { Hole } from '../world/frame.ts';
import { useParts } from './flies.ts';
import { letters, place, useEmpty, useFrame, useHoles, useLight } from './bits.tsx';

/** The opening, row by row: column, row and how many. The sign stands in its middle, the name under it. */
const OPEN: { wide: readonly Hole[]; phone: readonly Hole[] } = {
  wide: [[31, 11, 2], [30, 12, 4], [29, 13, 6], [27, 14, 10], [26, 15, 12], [25, 16, 14], [25, 17, 14], [26, 18, 12], [27, 19, 10], [28, 20, 8], [28, 21, 8], [30, 22, 4], [31, 23, 2]],
  phone: [[7, 7, 2], [6, 8, 4], [5, 9, 6], [4, 10, 8], [4, 11, 8], [5, 12, 6], [5, 13, 6], [5, 14, 6], [6, 15, 4], [7, 16, 2]],
};
export function EcosystemSheet() {
  const frame = useFrame(); const { t } = useWords(); /** The address takes the colours along that are on now. */ useLook(); const apps = useApps(); const app = apps.find((one) => one.id === GARDEN.id) ?? GARDEN; const phone = frame?.phone ?? false; /** Its sign comes from where it was named, and goes back there. */ const { box, flown } = useParts<HTMLAnchorElement>(`app ${app.id}`);
  useEmpty('ground', 'gather', 'mc', phone ? [[540, 792]] : [[1920, 1020]]); useHoles('app', [['mc', OPEN[phone ? 'phone' : 'wide']]], (c, r, f) => (Math.abs(c + 0.5 - f.columns / 2) + Math.abs(r + 1 - f.mid)) * 0.022); useLight('app', phone ? { hold: 'mc', x: 540, y: 820, rx: 760, ry: 860, lines: 0.8, glow: 0.05 } : { hold: 'mc', x: 1920, y: 1050, rx: 1240, ry: 1080, lines: 0.8, glow: 0.05 }); if (!frame) return null;
  const u = frame.unit; const s = phone ? 168 : 144; const at = place(frame, 'mc', phone ? 456 : 1848, phone ? 720 : 924); const url = app.url ?? GARDEN.url ?? '';
  return <a ref={box} className="app-open" href={sameLook(url)} target="_blank" rel="noopener noreferrer" style={{ ...at, width: s * u } as CSSProperties} aria-label={`${app.name}, ${t('open')}`} onClick={() => keepApp(app.id)}><i className={`app-icon ${flown ? 'flown' : 'comes'}`} data-part={`app ${app.id}`} style={{ width: s * u, height: s * u, backgroundImage: `url(${signOf(app) ?? ''})` }} /><b className="say is-bold comes" style={{ fontSize: letters(frame, phone ? 50 : 42), marginTop: 22 * u, '--late': '.12s' } as CSSProperties}>{app.name}</b></a>;
}
