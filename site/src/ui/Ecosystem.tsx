/** An app is a window in the ground: its sign stands in it, and behind it lies its own world. */
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useApps } from '../net/known.ts';
import { GARDEN, signOf } from '../pictures.ts';
import { go, kept, toggleApp } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { cellsOf, holesOf, spotKey, type Frame, type Hole } from '../world/frame.ts';
import { letters, place, Press, useEmpty, useFrame, useHoles, useLeaving, useLight } from './bits.tsx';
import { PANE_PHONE, PANE_WIDE } from './pane.ts';

/** The window on this page: on a low one it is smaller, in the same steps. */
function paneOf(frame: Frame): { cells: readonly Hole[]; box: readonly [x: number, y: number, size: number] } {
  if (frame.phone) return { cells: PANE_PHONE, box: [36, 288, 1008] }; const k = Math.min(1, (frame.mid - 4) / 12, (frame.rows - 4 - frame.mid) / 12); if (k === 1) return { cells: PANE_WIDE, box: [840, 360, 1440] }; const order = new Map(PANE_WIDE.map(([c, r], i) => [spotKey(c, r), i])); const cells: [Hole, number][] = [];
  for (let r = 6; r < 30; r++) for (let c = 14; c < 38; c++) { const i = order.get(spotKey(Math.floor((c + 0.5 - 26) / k + 26), Math.floor((r + 0.5 - 18) / k + 18))); if (i !== undefined) cells.push([[c, r], i]); }
  return { cells: cells.sort((a, b) => a[1] - b[1]).map(([one]) => one), box: [(26 - 12 * k) * 60, (18 - 12 * k) * 60, 1440 * k] };
}
export function EcosystemSheet({ open }: { open: boolean }) {
  const frame = useFrame(); const leaving = useLeaving(); const { t } = useWords(); const apps = useApps(); const app = apps.find((one) => one.id === GARDEN.id) ?? GARDEN; const phone = frame?.phone ?? false; const pane = useMemo(() => (frame ? paneOf(frame) : null), [frame]); const [painting, setPainting] = useState<HTMLImageElement | null>(null); useEmpty('ground', 'gather', 'mc', phone ? [[540, 792]] : [[1590, 1050]]);
  useEffect(() => { const image = new Image(); image.src = '/assets/garden-painting.webp'; void image.decode().then(() => setPainting(image), () => undefined); }, []); const shown = open && painting !== null;
  useEffect(() => { if (!frame || !painting || !pane || leaving || !open) return; const [bx, by, size] = pane.box; const at = place(frame, 'mc', bx, by); stage.behind({ image: painting, x: at.left as number, y: at.top as number, width: size * frame.unit, height: size * frame.unit, cells: new Set(cellsOf(holesOf(frame, 'mc', pane.cells)).map(([c, r]) => spotKey(c, r))) }); return () => stage.behind(null); }, [frame, painting, pane, leaving, open]);
  /** It opens from its middle on, in the order of the drawing. */
  const order = useMemo(() => new Map(frame && pane ? pane.cells.map(([c, r], i) => { const [[x, y]] = holesOf(frame, 'mc', [[c, r]]); return [spotKey(x, y), i]; }) : []), [frame, pane]); const few: readonly Hole[] = phone ? [[7, 10, 2, 2]] : [[25, 16, 3, 3], [25, 19, 3, 1]];
  useHoles('pane', pane ? [['mc', shown ? pane.cells : few]] : null, (c, r) => { const i = order.get(spotKey(c, r)); return i === undefined ? null : (Math.sqrt(i) / Math.sqrt(order.size || 1)) * 0.62; }); useHoles('pane-name', shown ? [phone ? ['bc', [[4, 18, 8, 1], [5, 19, 6, 2]]] : ['mc', [[43, 14, 12, 2], [43, 17, 6, 2]]]] : null); useLight('pane', phone ? { hold: 'mc', x: 540, y: 792, rx: shown ? 900 : 420, ry: shown ? 1000 : 420, lines: shown ? 0.9 : 0.6, glow: 0.06 } : { hold: 'mc', x: 1590, y: 1050, rx: shown ? 1500 : 620, ry: shown ? 1300 : 560, lines: shown ? 0.8 : 0.7, glow: shown ? 0.05 : 0.1 }); if (!frame) return null; const u = frame.unit; const [x, y, s] = phone ? [468, 720, 144] : [1500, 960, 180];
  return <><Press hold="mc" x={x} y={y} w={s} h={s} className="pane-sign comes" aria-label={app.name} aria-expanded={open} onClick={() => go({ at: 'ecosystem', open: !open })}><i className="who is-picture fills" style={{ backgroundImage: `url(${signOf(app) ?? ''})` }} /></Press>
    <span className={`put say is-bold pane-name comes${shown ? ' is-out' : ''}`} style={{ ...place(frame, 'mc', x + s / 2, y + s + (phone ? 9 : 21)), fontSize: letters(frame, phone ? 72 : 76), '--x': `${((phone ? 540 : 2604) - (x + s / 2)) * u}px`, '--y': `${phone ? (place(frame, 'bc', 0, 1358).top as number) - (place(frame, 'mc', 0, y + s + 9).top as number) : (854 - (y + s + 21)) * u}px`, '--k': phone ? 0.62 : 0.56 } as CSSProperties}>{app.name}</span>
    {shown && app.url && <a className="button comes pane-open" href={app.url} target="_blank" rel="noopener noreferrer" style={{ ...(phone ? place(frame, 'bc', 390, 1457, 300, 110) : place(frame, 'mc', 2604, 1038, 200, 84)), position: 'absolute', textDecoration: 'none', fontSize: letters(frame, phone ? 48 : 34), '--late': '.5s' } as CSSProperties} onClick={() => { if (!kept().apps.includes(app.id)) toggleApp(app.id); }}>{t('open')}</a>}</>;
}
