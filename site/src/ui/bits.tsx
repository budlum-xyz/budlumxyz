/** Small parts that many places of the page are made of. */
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type ReactNode, type WheelEvent } from 'react';
import type { Cube } from '../../../shared/types.ts';
import { DIGITS, PETALS, WORDS, type Drawing } from '../art/drawings.ts';
import { useNetwork } from '../net/network.ts';
import { calm } from '../own/paint.ts';
import { personOf, tokenSign } from '../pictures.ts';
import { stage, type Shown } from '../world/stage.ts';
import { holesOf, moved, pointOf, type Frame, type Hold, type Hole } from '../world/frame.ts';
import type { Leaves, Light } from '../world/land.ts';

export function useStage<T>(pick: (shown: Shown) => T): T { return useSyncExternalStore(stage.watch, () => pick(stage.now()), () => pick(stage.now())); }
export const useFrame = (): Frame | null => useStage((shown) => shown.frame);
/** A length of the drawing on this page; writing never gets smaller than one can read. */
export const letters = (frame: Frame, size: number) => Math.max(size >= 40 ? 15 : 12.5, size * frame.unit);
export const place = (frame: Frame, hold: Hold, x: number, y: number, w?: number, h?: number): CSSProperties => { const [left, top] = pointOf(frame, hold, x, y); return { left, top, ...(w === undefined ? {} : { width: w * frame.unit }), ...(h === undefined ? {} : { height: h * frame.unit }) }; };

/** How many rows something in the middle has to come down, or go up, to stay between the search and the end of the page: `top` and `end` are its first and its last row in the drawing. */
export function downOf(frame: Frame | null, top: number, end: number): number { if (!frame) return 0; const [, by] = moved(frame, 'mc'); const over = 4 - (top + by); const under = end + by - (frame.rows - 1); return over > 0 ? over : under > 0 ? -Math.min(under, top + by - 4) : 0; }
/** On a page with fewer columns the search is shorter by so many on either side: beside it is room for a sheet. */
export const tightOf = (frame: Frame | null) => (!frame || frame.phone ? 0 : Math.max(0, Math.min(5, Math.ceil((62 - frame.columns) / 2))));
/** Whether what is inside is on its way out: then it neither needs cubes nor can be pressed. */
export const Leaving = createContext(false);
export const useLeaving = () => useContext(Leaving);

/** How much of the page the keyboard of a phone takes away. */
function useKeyboard(on: boolean): number {
  const [taken, setTaken] = useState(0); useEffect(() => { const seen = window.visualViewport; if (!on || !seen) { setTaken(0); return; } const look = () => setTaken(Math.max(0, window.innerHeight - seen.height - seen.offsetTop)); look(); seen.addEventListener('resize', look); seen.addEventListener('scroll', look); return () => { seen.removeEventListener('resize', look); seen.removeEventListener('scroll', look); }; }, [on]); return taken;
}
/** How many rows something at the end of a phone's page goes up, so that it stands over the keyboard. */
export function useRaised(on: boolean): number { const frame = useFrame(); const keyboard = useKeyboard(on && Boolean(frame?.phone)); if (!frame) return 0; const under = frame.height - (frame.y0 + (frame.rows - 4) * frame.cell); return keyboard > under ? Math.ceil((keyboard - under) / frame.cell) : 0; }

type At = { /** The edges it keeps to. */ hold?: Hold; x: number; y: number; w?: number; h?: number };
/** Something at its place in the drawing. */
export function Put({ hold = 'tl', x, y, w, h, style, className = '', children, ...rest }: At & HTMLAttributes<HTMLDivElement>) { const frame = useFrame(); if (!frame) return null; return <div className={`put ${className}`} style={{ ...place(frame, hold, x, y, w, h), ...style }} {...rest}>{children}</div>; }
export function Press({ hold = 'tl', x, y, w, h, style, className = '', children, ...rest }: Partial<At> & ButtonHTMLAttributes<HTMLButtonElement>) { const frame = useFrame(); if (!frame) return null; return <button type="button" className={`press ${className}`} style={{ ...(x === undefined || y === undefined ? {} : place(frame, hold, x, y, w, h)), ...style }} {...rest}>{children}</button>; }
/** Writing: `size` is the size of its letters in the drawing. */
export function Say({ hold = 'tl', x, y, size, bold = false, tone = 1, middle = false, className = '', style, children, ...rest }: At & { size: number; bold?: boolean; /** 1 is the first ink, 2 and 3 are quieter, 0 is the accent. */ tone?: 0 | 1 | 2 | 3; /** `x` is its middle. */ middle?: boolean } & HTMLAttributes<HTMLElement>) {
  const frame = useFrame(); if (!frame) return null; return <span className={`put say tone-${tone}${bold ? ' is-bold' : ''}${middle ? ' is-middle' : ''} ${className}`} style={{ ...place(frame, hold, x, y), fontSize: letters(frame, size), ...style }} {...rest}>{children}</span>;
}

/** Two sheets of one kind can be there at once, one on its way out: each asks for itself. */
const useOwn = (what: string) => `${what} ${useId()}`;
/** These cubes go as long as this is here. */
export function useHoles(what: string, groups: readonly (readonly [Hold, readonly Hole[]])[] | null, when?: (column: number, row: number, frame: Frame) => number | null) {
  const name = useOwn(what); const frame = useFrame(); const leaving = useLeaving(); const key = groups ? JSON.stringify(groups) : ''; const last = useRef(when); last.current = when;
  useLayoutEffect(() => { if (!frame || leaving || !key) { stage.need(name, null); return; } const all = (JSON.parse(key) as [Hold, Hole[]][]).flatMap(([hold, holes]) => holesOf(frame, hold, holes)); stage.need(name, all, last.current && ((c, r) => last.current?.(c, r, frame) ?? null)); return () => stage.need(name, null); }, [name, key, frame, leaving]);
}
/** Whoever stands on the ground goes as long as this is here: `to` are the places they go to, in the drawing. The flower keeps away too. */
export function useEmpty(what: string, how: Leaves, hold: Hold, to: readonly (readonly [number, number])[], ready = true) {
  const name = useOwn(what); const frame = useFrame(); const leaving = useLeaving(); const key = JSON.stringify(to);
  useLayoutEffect(() => { if (!frame || leaving || !ready) return; stage.empty(name, how, (JSON.parse(key) as [number, number][]).map(([x, y]) => pointOf(frame, hold, x, y))); return () => stage.empty(name, null); }, [name, how, hold, key, frame, leaving, ready]);
  useEffect(() => { if (leaving || !ready) return; stage.alone(name, true); return () => stage.alone(name, false); }, [name, leaving, ready]);
}
/** A light on the page as long as this is here: its middle in the drawing, and how far it reaches. */
export function useLight(what: string, light: { hold: Hold; x: number; y: number; rx: number; ry: number; lines?: number; glow?: number } | null) {
  const name = useOwn(what); const frame = useFrame(); const leaving = useLeaving(); const key = light ? JSON.stringify(light) : '';
  useEffect(() => { if (!frame || leaving || !key) { stage.light(name, null); return; } const { hold, x, y, rx, ry, lines = 1, glow = 0.1 } = JSON.parse(key) as NonNullable<typeof light>; const [px, py] = pointOf(frame, hold, x, y); const c = frame.cell; const one: Light = { on: 'page', x: (px - frame.x0) / c, y: (py - frame.y0) / c, rx: (rx * frame.unit) / c, ry: (ry * frame.unit) / c, lines, glow }; stage.light(name, one); return () => stage.light(name, null); }, [name, key, frame, leaving]);
}

const Drawn = ({ one, style, className = '' }: { one: Drawing; style?: CSSProperties; className?: string }) => <svg viewBox={one.box.join(' ')} fill="none" className={className} style={{ aspectRatio: `${one.box[2]} / ${one.box[3]}`, ...style }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: one.svg }} />;
export const Written = ({ word }: { word: keyof typeof WORDS }) => <Drawn one={WORDS[word]} className="written" />;
/** A number in his own numbers. `high` is their height in the drawing. */
export function Digits({ value, high, className = '' }: { value: string; high: number; className?: string }) {
  const k = high / 80; let i = 0; return <span className={`digits ${className}`} role="img" aria-label={value} style={{ height: `calc(var(--u) * ${high})`, gap: `calc(var(--u) * ${16 * k})` }}>{[...value].map((one, n) => { const drawn = DIGITS[one]; i += 1; if (!drawn) return one.trim() ? <b key={n} style={{ fontSize: `calc(var(--u) * ${high})`, lineHeight: 1 }}>{one}</b> : <i key={n} style={{ width: `calc(var(--u) * ${20 * k})` }} />; return <Drawn key={`${n}${one}`} one={drawn} style={{ height: `calc(var(--u) * ${drawn.box[3] * k})`, '--i': i } as CSSProperties} />; })}</span>;
}

/** A picture of his with its own light or shadow round it, which reaches over its edge. */
export type MarkName = 'sparkle' | 'sparkle-open' | 'plus' | 'cross' | 'send' | 'key';
export const Mark = ({ name, className = '' }: { name: MarkName; className?: string }) => <i className={`mark is-${name} ${className}`} aria-hidden="true" />;
export const Way = ({ out }: { out: boolean }) => <i className={`way ${out ? 'is-out' : 'is-in'}`} aria-hidden="true" />;
export function TokenSign({ token, className = '' }: { token: string; className?: string }) { const sign = tokenSign(token); return <i className={`token ${className}`} style={sign ? { backgroundImage: `url(${sign})` } : undefined} data-token={token} aria-hidden="true">{sign || token === 'BUD' ? null : <b>{token.slice(0, 1)}</b>}</i>; }
/** Somebody: their picture, or their cube. */
export function Who({ cube, className = '' }: { cube: Pick<Cube, 'name'> & Partial<Pick<Cube, 'role' | 'empty'>> | null; className?: string }) { const { source } = useNetwork(); const picture = personOf(cube, source?.example ?? false); return <i className={`who ${picture ? 'is-picture' : cube?.empty ? 'is-empty' : cube?.role && cube.role !== 'person' ? 'is-flower' : 'is-cube'} ${className}`} style={picture ? { backgroundImage: `url(${picture})` } : undefined} aria-hidden="true" />; }

const QUARTER = [[0, 0], [30, 0], [0, 30], [30, 30]] as const;
let petals = 0;
/** His four petals, large: each can be full. */
export function Petals({ full = 0, className = '' }: { /** Which are full: one number for each, 1, 2, 4 and 8. */ full?: number; className?: string }) {
  const [id] = useState(() => `petals${(petals += 1)}`); return <svg className={`petals ${className}`} viewBox="0 0 60 60" aria-hidden="true"><defs><path id={id} d={PETALS} /><mask id={`${id}m`}><use href={`#${id}`} fill="#fff" /></mask>{QUARTER.map(([x, y], i) => <clipPath key={i} id={`${id}${i}`}><rect x={x} y={y} width="30" height="30" /></clipPath>)}</defs>{QUARTER.map((_, i) => <use key={i} href={`#${id}`} clipPath={`url(#${id}${i})`} className={`petal${full & (1 << i) ? ' is-full' : ''}`} />)}<use href={`#${id}`} mask={`url(#${id}m)`} className="petals-line" /></svg>;
}

/**
 * What is on its way out stays a moment longer, as it is, so that nothing is
 * cut off: it is the same page that goes, not a new one in its place. Whoever
 * comes back before it is gone finds it where it was: it keeps its place among
 * the others too, for whatever is moved on the page forgets how far one was in it.
 */
type Stays<T> = { value: T; key: string; /** Until when it is still there; the one that is open has no end. */ until: number | null };
export function useStays<T>(value: T, keyOf: (value: T) => string, long = 420): { value: T; key: string; leaves: boolean }[] {
  const key = keyOf(value); const [had, setAll] = useState<readonly Stays<T>[]>(() => [{ value, key, until: null }]); const last = had.find((one) => one.until === null); let all = had; const now: Stays<T> = { value, key, until: null };
  if (last?.key !== key) { const until = performance.now() + (calm() ? 0 : long); const gone = had.map((one) => (one.key === key ? now : one.until === null ? { ...one, until } : one)); all = gone.includes(now) ? gone : [...gone, now]; setAll(all); } else if (last.value !== value) { all = had.map((one) => (one === last ? now : one)); setAll(all); }
  useEffect(() => { const ends = all.flatMap(({ until }) => (until === null ? [] : [until])); if (!ends.length) return; const timer = window.setTimeout(() => setAll((now) => now.filter(({ until }) => until === null || until > performance.now() + 4)), Math.max(0, Math.min(...ends) - performance.now()) + 5); return () => window.clearTimeout(timer); }, [all]);
  return all.map((one) => ({ value: one.value, key: one.key, leaves: one.until !== null }));
}
/**
 * Where there is more than has room, it goes on below or beside, and one moves
 * it stop by stop: whatever stood in a place gives it to the next one. As long
 * as everything has room this is only the page. `step` is how far one stop is
 * from the next, and nothing of it is seen outside of `clip`.
 */
export function Rolls({ way, step, stops, start = 0, clip, onAt, children }: { way: 'x' | 'y'; step: number; stops: number; /** The stop one begins at. */ start?: number; clip?: readonly [top: number, right: number, bottom: number, left: number]; onAt?: (stop: number) => void; children: ReactNode }) {
  const frame = useFrame(); const box = useRef<HTMLDivElement>(null); const at = useRef(start); const turned = useRef(0); const long = stops > 1; const side = way === 'x' ? 'scrollLeft' : 'scrollTop';
  useLayoutEffect(() => { const one = box.current; if (!one || !long) return; at.current = Math.min(at.current, stops - 1); one[side] = at.current * step; }, [long, step, side]); // eslint-disable-line react-hooks/exhaustive-deps
  const moves = () => { const one = box.current; if (!one || !long) return; const now = Math.min(stops - 1, Math.max(0, Math.round(one[side] / step))); if (now === at.current) return; at.current = now; onAt?.(now); };
  // A wheel that only goes up and down turns what lies beside as well.
  const wheel = ({ deltaX, deltaY }: WheelEvent) => { if (way !== 'x' || !long || Math.abs(deltaY) < Math.max(6, Math.abs(deltaX))) return; const t = performance.now(); if (t - turned.current < 380) return; turned.current = t; box.current?.scrollTo({ left: Math.min(stops - 1, Math.max(0, at.current + Math.sign(deltaY))) * step, behavior: calm() ? 'auto' : 'smooth' }); };
  if (!frame) return null; const reach = (stops - 1) * step;
  return <div ref={box} className={`rolls${long ? ` is-long is-${way}` : ''}`} style={long && clip ? { '--clip': `inset(${clip.map((one) => `${Math.max(0, one)}px`).join(' ')})`, scrollPadding: clip.map((one) => `${Math.max(0, one)}px`).join(' ') } as CSSProperties : undefined} onScroll={moves} onWheel={wheel}>
    {children}{long && <><i className="rolls-end" style={way === 'x' ? { left: frame.width + reach - 1 } : { top: frame.height + reach - 1 }} />{Array.from({ length: stops }, (_, i) => <i key={i} className="rolls-stop" style={way === 'x' ? { left: i * step + Math.max(0, clip?.[3] ?? 0) } : { top: i * step + Math.max(0, clip?.[0] ?? 0) }} />)}</>}</div>;
}
export const Hush = ({ children }: { children: ReactNode }) => <span className="hush">{children}</span>;
