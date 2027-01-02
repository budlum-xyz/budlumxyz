/** Small parts that many places of the page are made of. */
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ComponentProps, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import type { Cube } from '../../../shared/types.ts';
import { DIGITS, PETALS, type Drawing } from '../art/drawings.ts';
import { RIBBON, SIGNS } from '../art/signs.ts';
import { Filled, KEY, NAME, type Full } from '../own/Filled.tsx';
import { calm } from '../own/paint.ts';
import { personOf, tokenSign } from '../pictures.ts';
import { useWords } from '../words.ts';
import { stage, type Shown } from '../world/stage.ts';
import { holesOf, pointOf, type Frame, type Hold, type Hole } from '../world/frame.ts';
import type { Leaves, Light } from '../world/land.ts';

export function useStage<T>(pick: (shown: Shown) => T): T { return useSyncExternalStore(stage.watch, () => pick(stage.now()), () => pick(stage.now())); }
export const useFrame = (): Frame | null => useStage((shown) => shown.frame);
/** A length of the drawing on this page; writing never gets smaller than one can read. */
export const letters = (frame: Frame, size: number) => Math.max(size >= 40 ? 15 : 12.5, size * frame.unit);
export const place = (frame: Frame, hold: Hold, x: number, y: number, w?: number, h?: number): CSSProperties => { const [left, top] = pointOf(frame, hold, x, y); return { left, top, ...(w === undefined ? {} : { width: w * frame.unit }), ...(h === undefined ? {} : { height: h * frame.unit }) }; };

/** On a page with fewer columns the search is shorter by so many on either side: beside it is room for a sheet. */
export const tightOf = (frame: Frame | null) => (!frame || frame.phone ? 0 : Math.max(0, Math.min(5, Math.ceil((62 - frame.columns) / 2))));
/** Whether what is inside is on its way out: then it neither needs cubes nor can be pressed. */
export const Leaving = createContext(false);
export const useLeaving = () => useContext(Leaving);

/** How much of the page the keyboard of a phone takes away. */
function useKeyboard(on: boolean): number {
  const [taken, setTaken] = useState(0); useEffect(() => { const seen = window.visualViewport; if (!on || !seen) { setTaken(0); return; } /** A page that was brought closer shows less of itself without any keyboard. */ const look = () => setTaken(Math.max(0, window.innerHeight - seen.height * seen.scale - (seen.scale > 1.02 ? 0 : seen.offsetTop))); look(); seen.addEventListener('resize', look); seen.addEventListener('scroll', look); return () => { seen.removeEventListener('resize', look); seen.removeEventListener('scroll', look); }; }, [on]); return taken;
}
/** How many rows something at the end of a phone's page goes up, so that it stands over the keyboard. */
export function useRaised(on: boolean): number { const frame = useFrame(); const keyboard = useKeyboard(on && Boolean(frame?.phone)); if (!frame) return 0; const under = frame.height - (frame.y0 + (frame.rows - 4) * frame.cell); return keyboard > under ? Math.ceil((keyboard - under) / frame.cell) : 0; }

type At = { /** The edges it keeps to. */ hold?: Hold; x: number; y: number; w?: number; h?: number };
/** Something at its place in the drawing. */
export function Put({ hold = 'tl', x, y, w, h, style, className = '', children, ...rest }: At & HTMLAttributes<HTMLDivElement>) { const frame = useFrame(); if (!frame) return null; return <div className={`put ${className}`} style={{ ...place(frame, hold, x, y, w, h), ...style }} {...rest}>{children}</div>; }
export function Press({ hold = 'tl', x, y, w, h, style, className = '', children, ...rest }: Partial<At> & ButtonHTMLAttributes<HTMLButtonElement>) { const frame = useFrame(); if (!frame) return null; return <button type="button" className={`press ${className}`} style={{ ...(x === undefined || y === undefined ? {} : place(frame, hold, x, y, w, h)), ...style }} {...rest}>{children}</button>; }
/** Writing: `size` is the size of its letters in the drawing. A name may have 32 of them: what is longer than `most` ends in three points. */
export function Say({ hold = 'tl', x, y, size, most, bold = false, tone = 1, middle = false, className = '', style, children, ...rest }: At & { size: number; most?: number; bold?: boolean; /** 1 is the first ink, 2 and 3 are quieter, 0 is the accent. */ tone?: 0 | 1 | 2 | 3; /** `x` is its middle. */ middle?: boolean } & HTMLAttributes<HTMLElement>) {
  const frame = useFrame(); if (!frame) return null; return <span className={`put say tone-${tone}${bold ? ' is-bold' : ''}${middle ? ' is-middle' : ''}${most ? ' cuts' : ''} ${className}`} style={{ ...place(frame, hold, x, y), fontSize: letters(frame, size), ...(most ? { maxWidth: most * frame.unit } : {}), ...style }} {...rest}>{children}</span>;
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
export const Written = ({ one }: { one: Drawing }) => <Drawn one={one} className="written" />;
/** A number in his own numbers. `high` is their height in the drawing. */
export function Digits({ value, high, className = '' }: { value: string; high: number; className?: string }) {
  const k = high / 80; let i = 0; return <span className={`digits ${className}`} role="img" aria-label={value} style={{ height: `calc(var(--u) * ${high})`, gap: `calc(var(--u) * ${16 * k})` }}>{[...value].map((one, n) => { const drawn = DIGITS[one]; i += 1; if (!drawn) return one.trim() ? <b key={n} style={{ fontSize: `calc(var(--u) * ${high})`, lineHeight: 1 }}>{one}</b> : <i key={n} style={{ width: `calc(var(--u) * ${20 * k})` }} />; return <Drawn key={`${n}${one}`} one={drawn} style={{ height: `calc(var(--u) * ${drawn.box[3] * k})`, '--i': i } as CSSProperties} />; })}</span>;
}

/** How wide something is written, in the measure of the drawing. */
let pen: CanvasRenderingContext2D | null = null;
export function wideOf(text: string, size: number, frame: Frame, bold = false): number { pen ??= document.createElement('canvas').getContext('2d'); if (!pen) return text.length * size * 0.56; pen.font = `${bold ? 500 : 400} ${letters(frame, size)}px ${getComputedStyle(document.body).fontFamily}`; return pen.measureText(text).width / frame.unit; }
/** An example wallet says that it is one beside its name, wherever that stands by itself: quieter than the name, and never cut off. */
export const useExample = () => { const { t } = useWords(); return `(${t('exampleWallet')})`; };
export function Tells({ cube, size }: { cube: Partial<Pick<Cube, 'example'>> | null | undefined; size: number }) { const frame = useFrame(); const said = useExample(); return cube?.example && frame ? <span className="says-so" style={{ fontSize: letters(frame, size) }}>{said}</span> : null; }

/** A picture of his with its own light or shadow round it, which reaches over its edge. The small signs are his outlines: their line lies outside of them. */
export const Mark = ({ name }: { name: 'word' }) => <svg className={`mark sign is-${name}`} viewBox="0 0 100 100" aria-hidden="true"><path d={SIGNS[name]} /></svg>;
/** What is full at rest as well, as his menu is on budlum.com: the plus beside the search and the half of it that sends, the sparkle that is the menu here, his key and his name. Pressed, each is only its edge for a moment and fills again. */
const star = (d: string): Full => ({ box: [100, 100], all: [d], light: 'light-soft' }); const FULL = { plus: star(SIGNS.sparkle), sparkle: star(SIGNS.sparkle), send: star(SIGNS.send), key: KEY, name: NAME } as const satisfies Record<string, Full>;
/** `times` counts the presses, or how often it turned. */
export const Body = ({ name, times = 0 }: { name: keyof typeof FULL; times?: number }) => <Filled name={name} of={FULL[name]} times={times} />;
/** One that is pressed: its picture is told so. */
export function Filling({ name, turned, children, onClick, ...rest }: { name: keyof typeof FULL; /** It is another one now, whoever did it. */ turned?: boolean } & ComponentProps<typeof Press>) {
  const [times, setTimes] = useState(0); const had = useRef(turned); useEffect(() => { if (had.current === turned) return; had.current = turned; setTimes((n) => n + 1); }, [turned]); return <Press {...rest} onClick={(event) => { if (turned === undefined) setTimes((n) => n + 1); onClick?.(event); }}><Body name={name} times={times} />{children}</Press>;
}
/** The ribbon that hangs from a book: whoever is kept has a full one. */
export const Ribbon = ({ full }: { full: boolean }) => <svg className={`ribbon${full ? ' is-full' : ''}`} viewBox="-3 -3 22 40" aria-hidden="true"><path className="ribbon-line" d={RIBBON} /><path className="ribbon-full" d={RIBBON} /></svg>;
export const Way = ({ out }: { out: boolean }) => <i className={`way ${out ? 'is-out' : 'is-in'}`} aria-hidden="true" />;
export function TokenSign({ token, className = '' }: { token: string; className?: string }) { const sign = tokenSign(token); return <i className={`token ${className}`} style={sign ? { backgroundImage: `url(${sign})` } : undefined} data-token={token} aria-hidden="true">{sign || token === 'BUD' ? null : <b>{token.slice(0, 1)}</b>}</i>; }
/** Somebody: their picture, or their cube. */
export function Who({ cube, className = '' }: { cube: Pick<Cube, 'name'> & Partial<Pick<Cube, 'role' | 'empty' | 'example'>> | null; className?: string }) { const picture = personOf(cube); return <i className={`who ${picture ? 'is-picture' : cube?.empty ? 'is-empty' : cube?.role && cube.role !== 'person' ? 'is-flower' : 'is-cube'} ${className}`} style={picture ? { backgroundImage: `url(${picture})` } : undefined} aria-hidden="true" />; }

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
export const Hush = ({ children }: { children: ReactNode }) => <span className="hush">{children}</span>;
