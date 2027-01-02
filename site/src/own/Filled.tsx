/**
 * A sign that is full at rest as well: a soft body with light on it and no
 * line. Pressed, it is only its edge for a moment, and from there it fills
 * again. Meanwhile each turns as its form lets it: what has four arms turns
 * in its place, a key round its own stem as in a lock, and a name stays as it
 * is and fills letter after letter. The light stays where it is.
 *
 * The same on budlum.com and on budlum.xyz.
 */
import { memo, useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { calm } from './paint.ts';

/** What a pressed sign is lit with. Once on a page; every sign refers to it. */
export function Light() {
  const c = Math.cos((62 * Math.PI) / 180) / 2; const s = Math.sin((62 * Math.PI) / 180) / 2; const way = { x1: 0.5 - c, y1: 0.5 - s, x2: 0.5 + c, y2: 0.5 + s };
  const soft = (id: string, light: [number, number, number], dark: [number, number, number], [x, y, width, height]: readonly [number, number, number, number] = [-20, -20, 140, 150], drop = 4) => <filter id={id} filterUnits="userSpaceOnUse" x={x} y={y} width={width} height={height} colorInterpolationFilters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation={light[2]} /><feOffset dx={light[0]} dy={light[1]} result="a" /><feComposite in="SourceAlpha" in2="a" operator="out" result="b" /><feFlood className="light-white" /><feComposite in2="b" operator="in" result="lit" />
    <feGaussianBlur in="SourceAlpha" stdDeviation={dark[2]} /><feOffset dx={dark[0]} dy={dark[1]} result="c" /><feComposite in="SourceAlpha" in2="c" operator="out" result="d" /><feFlood className="light-deep" /><feComposite in2="d" operator="in" result="dim" />
    <feGaussianBlur in="SourceAlpha" stdDeviation={drop} /><feOffset dy={drop} result="e" /><feFlood className="light-shade" /><feComposite in2="e" operator="in" result="under" />
    <feMerge><feMergeNode in="under" /><feMergeNode in="SourceGraphic" /><feMergeNode in="lit" /><feMergeNode in="dim" /></feMerge></filter>;
  return <svg className="light" width="0" height="0" aria-hidden="true"><defs>
    <linearGradient id="light-body" {...way}><stop offset="0" className="light-1" /><stop offset="0.5" className="light-2" /><stop offset="1" className="light-3" /></linearGradient>
    {/* What is as thin as a stem keeps to the deeper tones where the ground is light. */}<linearGradient id="light-stem" {...way}><stop offset="0" className="light-1 is-stem" /><stop offset="0.5" className="light-2 is-stem" /><stop offset="1" className="light-3" /></linearGradient>
    <linearGradient id="light-line" gradientUnits="userSpaceOnUse" x1={100 * way.x1} y1={100 * way.y1} x2={100 * way.x2} y2={100 * way.y2}><stop offset="0" className="light-2" /><stop offset="1" className="light-3" /></linearGradient>
    {soft('light-soft', [3, 3.4, 3.5], [-3, -4, 4])}{soft('light-fine', [1.6, 2, 2], [-1.8, -2.4, 2.5])}{soft('light-key', [3, 3.4, 3.6], [-3, -4, 4.2], [-24, -24, 448, 248], 8)}{soft('light-word', [1.2, 1.4, 1.5], [-1.2, -1.6, 1.8], [-12, -12, 486, 84], 3.3)}
    <filter id="light-drop" filterUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="150" colorInterpolationFilters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="4" /><feOffset dy="4" result="e" /><feFlood className="light-shade" /><feComposite in2="e" operator="in" result="under" /><feMerge><feMergeNode in="under" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
  </defs></svg>;
}

/** What a full sign is made of: the paper it is drawn on, its parts, and what it is lit with. */
export type Full = { box: readonly [wide: number, high: number]; all: readonly string[]; light: 'light-soft' | 'light-key' | 'light-word' };
/** His key, and his name letter by letter: each is one line that closes. */
export const KEY: Full = { box: [400, 192], light: 'light-key', all: ['M96 0C100.418 0 104 3.58172 104 8L104 8.35938L104.002 8.35938C104.049 18.7428 106.115 29.019 110.09 38.6143C114.11 48.3203 120.003 57.1397 127.432 64.5684C134.86 71.997 143.68 77.8898 153.386 81.9102C162.981 85.8845 173.257 87.9503 183.64 87.9971L183.641 88L392 88C396.418 88 400 91.5817 400 96C400 100.418 396.418 104 392 104C386.747 104 381.545 105.035 376.692 107.045C371.839 109.055 367.43 112.002 363.716 115.716C360.002 119.43 357.055 123.839 355.045 128.692C353.035 133.545 352 138.747 352 144C352 146.209 350.209 148 348 148C345.86 148 344.112 146.319 344.005 144.206L344 144L343.988 143.016C343.867 138.098 342.84 133.242 340.955 128.692C338.945 123.839 335.998 119.43 332.284 115.716C328.57 112.002 324.161 109.055 319.308 107.045C314.455 105.035 309.253 104 304 104L183.641 104L183.64 104.002C173.257 104.049 162.981 106.116 153.386 110.09C143.68 114.11 134.86 120.003 127.432 127.432C120.003 134.86 114.11 143.68 110.09 153.386C106.116 162.98 104.049 173.256 104.002 183.639L104 183.64L104 184C104 188.418 100.418 192 96 192C91.5817 192 88 188.418 88 184L88 183.64L87.9971 183.639C87.9502 173.256 85.8844 162.98 81.9102 153.386C77.8898 143.68 71.997 134.86 64.5684 127.432C57.1397 120.003 48.3203 114.11 38.6143 110.09C29.019 106.115 18.7428 104.049 8.35938 104.002L8.35938 104L8 104C3.58172 104 0 100.418 0 96C0 91.5817 3.58172 88 8 88L8.35938 88L8.35938 87.9971C18.7428 87.9504 29.019 85.8846 38.6143 81.9102C48.3203 77.8898 57.1397 71.997 64.5684 64.5684C71.997 57.1397 77.8898 48.3203 81.9102 38.6143C85.8846 29.019 87.9504 18.7428 87.9971 8.35938L88 8.35938L88 8C88 3.58172 91.5817 0 96 0Z'] };
export const NAME: Full = { box: [462, 56], light: 'light-word', all: [
  'M7 3.5V28A21 21 0 0 0 22.75 48.33A28 28 0 1 1 42 56H3.5A3.5 3.5 0 0 1 0 52.5V3.5A3.5 3.5 0 0 1 7 3.5ZM42 7A21 21 0 1 0 42 49A21 21 0 1 0 42 7Z',
  'M91 3.5V28A21 21 0 0 0 133 28V3.5A3.5 3.5 0 0 1 140 3.5V52.5A3.5 3.5 0 0 1 136.5 56H87.5A3.5 3.5 0 0 1 84 52.5V3.5A3.5 3.5 0 0 1 91 3.5Z',
  'M217 3.5V28A21 21 0 0 1 201.25 48.33A28 28 0 1 0 182 56H220.5A3.5 3.5 0 0 0 224 52.5V3.5A3.5 3.5 0 0 0 217 3.5ZM182 7A21 21 0 1 0 182 49A21 21 0 1 0 182 7Z',
  'M245 3.5V28A21 21 0 0 0 266 49H304.5A3.5 3.5 0 0 1 304.5 56H241.5A3.5 3.5 0 0 1 238 52.5V3.5A3.5 3.5 0 0 1 245 3.5Z',
  'M329 3.5V28A21 21 0 0 0 371 28V3.5A3.5 3.5 0 0 1 378 3.5V52.5A3.5 3.5 0 0 1 374.5 56H325.5A3.5 3.5 0 0 1 322 52.5V3.5A3.5 3.5 0 0 1 329 3.5Z',
  'M399 52.5V28A21 21 0 0 1 420 7H423.5V52.5A3.5 3.5 0 0 0 430.5 52.5V7H434A21 21 0 0 1 455 28V52.5A3.5 3.5 0 0 0 462 52.5V3.5A3.5 3.5 0 0 0 458.5 0H395.5A3.5 3.5 0 0 0 392 3.5V52.5A3.5 3.5 0 0 0 399 52.5Z',
] };
/** Once round its stem: how high it is seen at each moment of that. */
const ROUND: Keyframe[] = Array.from({ length: 17 }, (_, i) => ({ transform: `scaleY(${Math.cos((i / 16) * Math.PI * 2).toFixed(4)})` }));
/** `times` counts the presses. */
export const Filled = memo(function Filled({ name, of, times = 0 }: { name: string; of: Full; times?: number }) {
  const id = useId(); const { box: [wide, high], all, light } = of; const turns = useRef<SVGGElement>(null); const each = name === 'name';
  // Whoever presses again meanwhile turns it round from where it is.
  const [edge, setEdge] = useState(false); const had = useRef(times); useEffect(() => { if (had.current === times) return; had.current = times; setEdge(true); if (name === 'key' && !calm()) turns.current?.animate(ROUND, { duration: 490, easing: 'cubic-bezier(.32, .72, 0, 1)' }); const back = window.setTimeout(() => setEdge(false), 130); return () => window.clearTimeout(back); }, [times, name]);
  const room = { maskUnits: 'userSpaceOnUse' as const, x: -wide * 0.2, y: -high * 0.2, width: wide * 1.4, height: high * 1.4 }; const edges = (d: string, i: number) => <path key={i} className="filled-edge" d={d} style={each ? { '--i': i } as CSSProperties : undefined} />; const body = (d: string, i: number) => <path key={i} d={d} fill={`url(#light-${each ? 'stem' : 'body'})`} fillRule="evenodd" />;
  return <svg className={`filled is-${name}${edge ? ' is-edge' : ''}`} viewBox={`0 0 ${wide} ${high}`} aria-hidden="true"><defs><mask id={id} {...room}>{all.map(edges)}</mask></defs><g filter={`url(#${light})`}><g ref={turns} className="filled-turns"><g mask={`url(#${id})`}>{all.map(body)}</g></g></g></svg>;
});
