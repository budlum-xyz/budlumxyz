/** An app is a window in the ground. It stands ajar, so that one sees that another world lies behind; pressed, it opens and pushes the name aside. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useApps } from '../net/known.ts';
import { calm, seconds } from '../own/paint.ts';
import { GARDEN, signOf } from '../pictures.ts';
import { go, kept, toggleApp } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { cellsOf, holesOf, spotKey, type Frame, type Hole } from '../world/frame.ts';
import { letters, place, Press, useEmpty, useFrame, useHoles, useLeaving, useLight } from './bits.tsx';
import { useParts, useTurns } from './flies.ts';
import { PANE_PHONE, PANE_WIDE } from './pane.ts';

/** The same window ajar: rows of it, as column, row and how many. The sign stands in its middle. */
const AJAR: { wide: readonly Hole[]; phone: readonly Hole[] } = {
  wide: [[28, 11], [27, 12, 3], [26, 13, 5], [26, 14, 5], [24, 15, 9], [23, 16, 11], [22, 17, 13], [23, 18, 11], [24, 19, 9], [26, 20, 5], [26, 21, 5], [27, 22, 3], [28, 23]],
  phone: [[7, 7, 2], [6, 8, 4], [5, 9, 6], [4, 10, 8], [4, 11, 8], [5, 12, 6], [6, 13, 4], [7, 14, 2]],
};
/** Where the name stands while the window is ajar. */
const NAMED = { wide: [[36, 16, 5, 3]], phone: [[5, 16, 6, 2]] } as const satisfies Record<string, readonly Hole[]>;
type Pane = { cells: readonly Hole[]; /** Where the painting lies. */ box: readonly [x: number, y: number, size: number]; /** How many cubes nearer the name stands than in the drawing. */ near: number };
/** The window on this page: on a low one it is smaller, in the same steps. */
function paneOf(frame: Frame): Pane {
  if (frame.phone) return { cells: PANE_PHONE, box: [36, 288, 1008], near: 0 }; const k = Math.min(1, (frame.mid - 4) / 12, (frame.rows - 4 - frame.mid) / 12); const order = new Map(PANE_WIDE.map(([c, r], i) => [spotKey(c + 2, r), i])); const cells: [Hole, number][] = [];
  for (let r = 6; r < 30; r++) for (let c = 16; c < 40; c++) { const i = order.get(spotKey(Math.floor((c + 0.5 - 28) / k + 28), Math.floor((r + 0.5 - 18) / k + 18))); if (i !== undefined) cells.push([[c, r], i]); }
  return { cells: cells.sort((a, b) => a[1] - b[1]).map(([one]) => one), box: [(28 - 12 * k) * 60, (18 - 12 * k) * 60, 1440 * k], near: 12 - Math.round(12 * k) };
}
export function EcosystemSheet({ open }: { open: boolean }) {
  const frame = useFrame(); const leaving = useLeaving(); useTurns(leaving); /** Its sign comes from where it was named, and goes back there. */ const { box, flown } = useParts<HTMLDivElement>(`app ${GARDEN.id}`); const { t } = useWords(); const apps = useApps(); const app = apps.find((one) => one.id === GARDEN.id) ?? GARDEN; const phone = frame?.phone ?? false; const shape = phone ? 'phone' : 'wide'; const pane = useMemo(() => (frame ? paneOf(frame) : null), [frame]); const small = useMemo(() => { const all = new Set(cellsOf(pane?.cells ?? []).map(([c, r]) => spotKey(c, r))); return cellsOf(AJAR[shape]).filter(([c, r]) => all.has(spotKey(c, r))).map(([c, r]): Hole => [c, r]); }, [pane, shape]); const [painting, setPainting] = useState<HTMLImageElement | null>(null); useEmpty('ground', 'gather', 'mc', phone ? [[540, 792]] : [[1710, 1050]]);
  useEffect(() => { const image = new Image(); image.src = '/assets/garden-painting.webp'; void image.decode().then(() => setPainting(image), () => undefined); }, []); const shown = open && painting !== null;
  /** When each cube goes: the first ones round the sign, and from there on in the order of the drawing. */
  const when = useMemo(() => { if (!frame || !pane) return new Map<number, number>(); const ajar = new Set(cellsOf(holesOf(frame, 'mc', small)).map(([c, r]) => spotKey(c, r))); const [[mx, my]] = holesOf(frame, 'mc', phone ? [[7.5, 10.5]] : [[28, 17]]); const all = holesOf(frame, 'mc', pane.cells); const first = Math.sqrt(ajar.size); const last = Math.sqrt(all.length); return new Map(all.map(([c, r], i) => [spotKey(c, r), ajar.has(spotKey(c, r)) ? Math.hypot(c - mx, r - my) * 0.045 : (Math.max(0, Math.sqrt(i) - first) / Math.max(1, last - first)) * 0.52])); }, [frame, pane, small, phone]);
  // The painting lies behind it, as if one looked through: it is seen as far as the window is open, and where a cube was gone already it comes with the ones round it.
  const was = useRef<boolean | null>(null); useEffect(() => { if (!frame || !painting || !pane || leaving) return; const now = seconds(); const ajar = new Set(cellsOf(holesOf(frame, 'mc', small)).map(([c, r]) => spotKey(c, r))); const waits = was.current !== shown && !calm(); was.current = shown; const [bx, by, size] = pane.box; const at = place(frame, 'mc', bx, by); stage.behind({ image: painting, x: at.left as number, y: at.top as number, width: size * frame.unit, height: size * frame.unit, cells: new Map([...when].map(([key, late]) => [key, { from: waits ? now + late : -9, on: shown || ajar.has(key) }])) }); }, [frame, painting, pane, leaving, shown, when, small]); useEffect(() => { if (leaving) stage.behind(null); return () => stage.behind(null); }, [leaving]);
  useHoles('pane', pane ? [['mc', shown ? pane.cells : small]] : null, (c, r) => when.get(spotKey(c, r)) ?? null); const near = pane?.near ?? 0; useHoles('pane-name', shown ? [phone ? ['bc', [[4, 18, 8, 1], [5, 19, 6, 2]]] : ['mc', [[45 - near, 14, 12, 2], [45 - near, 17, 6, 2]]]] : [['mc', NAMED[shape]]]); useLight('pane', phone ? { hold: 'mc', x: 540, y: 792, rx: shown ? 900 : 760, ry: shown ? 1000 : 860, lines: shown ? 0.9 : 0.7, glow: 0.06 } : { hold: 'mc', x: 1710, y: 1050, rx: shown ? 1500 : 1240, ry: shown ? 1300 : 1080, lines: shown ? 0.8 : 0.7, glow: 0.06 }); if (!frame) return null;
  const u = frame.unit; const [x, y, s] = phone ? [468, 720, 144] : [1620, 960, 180]; const [nx, ny] = phone ? [72, 461] : [564, 44.5]; const out = phone ? [0, (place(frame, 'bc', 0, 1358).top as number) - (place(frame, 'mc', 0, y + ny).top as number)] : [(540 - near * 60) * u, -150.5 * u];
  return <><div ref={box}><Press hold="mc" x={x} y={y} w={s} h={s} className={`pane-sign ${flown ? 'flown' : 'comes'}`} aria-expanded={open} onClick={() => go({ at: 'ecosystem', open: !open })}><i className="who is-picture fills" data-cube="" data-part={`app ${app.id}`} style={{ backgroundImage: `url(${signOf(app) ?? ''})` }} /><span className={`put say is-bold pane-name${shown ? ' is-out' : ''}${flown ? ' fades' : ''}`} style={{ left: nx * u, top: ny * u, fontSize: letters(frame, phone ? 72 : 76), '--x': `${out[0]}px`, '--y': `${out[1]}px`, '--late': '.3s' } as CSSProperties}>{app.name}</span></Press></div>
    {shown && app.url && <a className="button comes pane-open" href={app.url} target="_blank" rel="noopener noreferrer" style={{ ...(phone ? place(frame, 'bc', 390, 1457, 300, 110) : place(frame, 'mc', 2724 - near * 60, 1038, 200, 84)), position: 'absolute', textDecoration: 'none', fontSize: letters(frame, phone ? 48 : 34), '--late': '.5s' } as CSSProperties} onClick={() => { if (!kept().apps.includes(app.id)) toggleApp(app.id); }}>{t('open')}</a>}</>;
}
