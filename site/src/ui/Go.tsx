/**
 * Go: goods on their way from company to company. What they pass opens the
 * ground and stays open behind them, so that at the end the whole way lies
 * there.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Cube } from '../../../shared/types.ts';
import { learn } from '../net/known.ts';
import { useAsk } from '../net/network.ts';
import { calm } from '../own/paint.ts';
import { nameOf } from '../pictures.ts';
import { go } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { holesOf, type Hold, type Hole } from '../world/frame.ts';
import { downOf, letters, place, Press, useEmpty, useFrame, useHoles, useLeaving, useLight } from './bits.tsx';
import { useTurns } from './flies.ts';
import { Picture } from './Nfts.tsx';

type Point = readonly [x: number, y: number];
type Plan = { hold: Hold; /** Each company: its cube, and where its name stands. */ stops: readonly { x: number; y: number; s: number; name: Point; holes: readonly Hole[] }[]; /** The way, corner by corner, and the cubes it takes. */ way: readonly Point[]; road: readonly Hole[]; goods: { x: number; y: number; s: number }; end: { title: Point; under: Point; holes: readonly Hole[] } };
const WIDE: Plan = {
  hold: 'mc', stops: [{ x: 300, y: 540, s: 240, name: [420, 786], holes: [[5, 9, 4, 4], [5, 13, 4, 1]] }, { x: 1080, y: 1140, s: 240, name: [1200, 1386], holes: [[18, 19, 4, 4], [18, 23, 4, 1]] }, { x: 1860, y: 480, s: 240, name: [1980, 426], holes: [[31, 8, 4, 4], [31, 7, 4, 1]] }],
  way: [[420, 660], [1200, 660], [1200, 1260], [1980, 1260], [1980, 600], [2820, 600], [2820, 1200]], road: [[9, 10, 10, 2], [19, 10, 2, 9], [22, 20, 10, 2], [32, 12, 2, 8], [35, 9, 11, 2], [46, 9, 2, 8]], goods: { x: 2880, y: 1200, s: 390 }, end: { title: [2720, 1404], under: [2720, 1484], holes: [[45, 17, 6, 6], [45, 23, 7, 3]] },
};
const PHONE: Plan = {
  hold: 'tc', stops: [{ x: 108, y: 288, s: 216, name: [216, 514], holes: [[2, 4, 3, 3], [2, 7, 3, 1]] }, { x: 684, y: 576, s: 216, name: [792, 802], holes: [[10, 8, 3, 3], [10, 11, 3, 1]] }, { x: 108, y: 864, s: 216, name: [216, 1090], holes: [[2, 12, 3, 3], [2, 15, 3, 1]] }],
  way: [[216, 396], [792, 396], [792, 684], [216, 684], [216, 972], [720, 972], [720, 1260]], road: [[5, 5, 7, 1], [11, 6, 1, 2], [3, 9, 7, 1], [3, 10, 1, 2], [5, 13, 6, 1], [10, 14, 1, 1]], goods: { x: 720, y: 1260, s: 387 }, end: { title: [488, 1450], under: [488, 1532], holes: [[8, 15, 5, 5], [7, 20, 8, 1], [7, 21, 5, 1]] },
};
/** The same, so many rows lower. */
function lowered(plan: Plan, by: number, unit: number): Plan {
  if (!by) return plan; const y = by * unit; const point = ([a, b]: Point): Point => [a, b + y]; const cubes = (holes: readonly Hole[]) => holes.map(([c, r, w, h]): Hole => [c, r + by, w, h]);
  return { ...plan, stops: plan.stops.map((one) => ({ ...one, y: one.y + y, name: point(one.name), holes: cubes(one.holes) })), way: plan.way.map(point), road: cubes(plan.road), goods: { ...plan.goods, y: plan.goods.y + y }, end: { title: point(plan.end.title), under: point(plan.end.under), holes: cubes(plan.end.holes) } };
}
/** How far along the way each corner is, and all of it. */
function measured(way: readonly Point[]) { const far = [0]; for (let i = 1; i < way.length; i++) far.push(far[i - 1] + Math.abs(way[i][0] - way[i - 1][0]) + Math.abs(way[i][1] - way[i - 1][1])); return { far, all: far[far.length - 1] }; }
const LONG = 3.1; const START = 0.5;

export function GoSheet() {
  const frame = useFrame(); const ways = useAsk('ways', (source) => source.ways()); const one = ways.value?.[0]; const phone = frame?.phone ?? false; const unit = phone ? 72 : 60; const down = phone ? 0 : downOf(frame, 7, 26); const plan = useMemo(() => lowered(phone ? PHONE : WIDE, down, unit), [phone, down, unit]); const goods = useRef<HTMLSpanElement>(null); const line = useRef<SVGPolylineElement>(null); const [passed, setPassed] = useState(calm() ? 9 : 0); useEffect(() => { if (one) learn(one.who); }, [one]);
  /** The companies: the first, the last, and what lies between them as far as there is room for it. */
  const hands = useMemo((): (Cube | null)[] => { if (!one) return []; const all = one.steps.map((step) => one.who.find((who) => who.address === step.to) ?? null); return all.length <= 4 ? all : [all[0], ...all.slice(-3)]; }, [one]); const stops = plan.stops.slice(0, Math.max(0, hands.length - 1)); const { far, all } = measured(plan.way); const from = stops.length < 3 ? far[(3 - stops.length) * 2] : 0; const way = plan.way.slice(stops.length < 3 ? (3 - stops.length) * 2 : 0); const roads = plan.road.slice(stops.length < 3 ? (3 - stops.length) * 2 : 0); const mine = plan.stops.slice(3 - stops.length);
  /** When the goods pass a cube. */
  const when = (c: number, r: number): number | null => { if (!frame || calm()) return 0; const [[a, b]] = holesOf(frame, plan.hold, [[frame.phone ? 1 : 0, 0]]); const x = (c - a + 0.5) * unit + (frame.phone ? 36 : 0); const y = (r - b + 0.5) * unit; let best = Infinity; let at = 0; plan.way.forEach(([x1, y1], i) => { const next = plan.way[i + 1]; if (!next) return; const [x2, y2] = next; const dx = x2 - x1; const dy = y2 - y1; const long = Math.abs(dx) + Math.abs(dy); const t = Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / (long * long))); const d = Math.hypot(x - x1 - dx * t, y - y1 - dy * t); if (d < best - 1) { best = d; at = far[i] + long * t; } }); return START + Math.max(0, (at - from - 40) / (all - from)) * LONG + Math.max(0, best - 60) * 0.0004; };
  const none = ways.value !== undefined && !one; const { t } = useWords(); const leaving = useLeaving(); useEffect(() => { if (!none || leaving) return; stage.mood('sad'); return () => stage.mood('calm'); }, [none, leaving]); const known = Boolean(one); useTurns(leaving, known); /** Everybody goes to the company that is nearest: these are the cubes they become. */ useEmpty('ground', 'gather', plan.hold, mine.length ? mine.map(({ x, y, s }) => [x + s / 2, y + s / 2] as const) : [[420, 660]], known); useHoles('go', known ? [[plan.hold, [...mine.flatMap((stop) => stop.holes), ...roads, ...plan.end.holes]]] : null, when); const lit = (i: number, x: number, y: number, r: number) => (known && passed > i && i >= 0 ? { hold: plan.hold, x, y, rx: r, ry: r * 0.92, lines: 1, glow: 0.15 } : null); const spotOf = (i: number) => mine[i] ?? { x: 0, y: 0, s: 0 }; const wide = frame?.phone ? 420 : 620; const [a_, b_, c_] = [spotOf(0), spotOf(1), spotOf(2)]; useLight('go 0', lit(mine.length > 0 ? 0 : -1, a_.x + a_.s / 2, a_.y + a_.s / 2, wide)); useLight('go 1', lit(mine.length > 1 ? 1 : -1, b_.x + b_.s / 2, b_.y + b_.s / 2, wide)); useLight('go 2', lit(mine.length > 2 ? 2 : -1, c_.x + c_.s / 2, c_.y + c_.s / 2, wide)); useLight('go', lit(mine.length, plan.goods.x, plan.goods.y + 60, wide * 1.4));
  useLayoutEffect(() => {
    const box = goods.current; const thread = line.current; if (!box || !thread || !frame || !known) return; const u = frame.unit; const { far: own, all: long } = measured(way); const end = way[way.length - 1]; const steps = way.map(([x, y], i) => ({ transform: `translate(${(x - end[0]) * u}px, ${(y - end[1]) * u}px) scale(.36)`, offset: (own[i] / long) * 0.92 })); if (calm()) { setPassed(9); return; }
    const moves = [box.animate([{ ...steps[0], opacity: 0, offset: 0 }, { ...steps[0], opacity: 1, offset: 0.02 }, ...steps.slice(1), { transform: 'none', offset: 1 }], { duration: LONG * 1000 * 1.08, delay: START * 1000, easing: 'linear', fill: 'backwards' }), thread.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: LONG * 1000, delay: START * 1000, easing: 'linear', fill: 'backwards' })];
    const timers = mine.map((_, i) => { const at = own[i * 2] ?? long; return window.setTimeout(() => setPassed((had) => Math.max(had, i + 1)), (START + (at / long) * LONG - (i ? 0.1 : 0.35)) * 1000); }); timers.push(window.setTimeout(() => setPassed(mine.length + 1), (START + LONG * 0.96) * 1000)); return () => { for (const move of moves) move.finish(); for (const timer of timers) window.clearTimeout(timer); };
  }, [known, frame]); // eslint-disable-line react-hooks/exhaustive-deps
  if (none) return <span className="hush" role="status">{t('nothing')}</span>; if (!frame || !one) return null; const u = frame.unit; const at = (point: Point) => place(frame, plan.hold, point[0], point[1]); const origin = at([0, 0]); const holder = hands[hands.length - 1]; const g = plan.goods;
  return <div className="goes"><svg className="put goes-way" style={{ left: origin.left, top: origin.top, width: 1, height: 1 }} aria-hidden="true"><polyline ref={line} points={way.map(([x, y]) => `${x * u},${y * u}`).join(' ')} pathLength="1" strokeDasharray="1" /></svg>
    {mine.map((stop, i) => { const who = hands[i]; return <Press key={i} hold={plan.hold} x={stop.x} y={stop.y} w={stop.s} h={stop.s} className={`stop${passed > i ? ' is-passed' : ''}`} aria-label={who ? nameOf(who) : undefined} onClick={() => { if (who) go({ at: 'wallet', who: who.name ?? who.address, part: 'all' }); }}><i className="who is-cube fills" data-cube="" /><span className="put say is-bold is-middle" style={{ left: '50%', top: (stop.name[1] - stop.y) * u, fontSize: letters(frame, frame.phone ? 44 : 38) }}>{who ? nameOf(who, 4) : ''}</span></Press>; })}
    <span ref={goods} className="put goods" style={{ ...at([g.x - g.s / 2, g.y - g.s / 2]), width: g.s * u, height: g.s * u }}><Press className="fills" data-picture={one.nft.id} aria-label={one.nft.title} onClick={() => go({ at: 'nft', id: one.nft.id })}><Picture nft={one.nft} /></Press></span>
    <span className={`put say is-bold goes-end${passed > mine.length ? ' is-passed' : ''}`} style={{ ...at(plan.end.title), fontSize: letters(frame, 60) }}>{one.nft.title}</span><Press className={`say tone-0 goes-end${passed > mine.length ? ' is-passed' : ''}`} style={{ ...at(plan.end.under), fontSize: letters(frame, frame.phone ? 42 : 38), transitionDelay: '.08s' } as CSSProperties} onClick={() => { if (holder) go({ at: 'wallet', who: holder.name ?? holder.address, part: 'all' }); }}><span>{holder ? nameOf(holder, 4) : ''}</span></Press></div>;
}
