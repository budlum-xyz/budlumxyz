/**
 * Tetris on the land. The cubes of the ground are gone for it, a little left
 * of the middle, and in that room the stones come down; the next two of them
 * are seen beside it. The arrows or W, A, S and D move and turn a stone, the
 * space bar or a click lets it fall. On a phone it goes where the finger goes,
 * a tap turns it, and who flicks it down lets it fall. How many points one has
 * stands where it stands for the snake, and the cross of the search leads out.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { now } from '../store.ts';
import { useWords } from '../words.ts';
import { moved, type Frame, type Hole } from '../world/frame.ts';
import { AHEAD, Tetris, type Lies, type Now } from '../world/tetris.ts';
import { stage } from '../world/stage.ts';
import { tightOf, useFrame, useHoles, useLeaving } from './bits.tsx';
import { holds, onKeys, pressed, said, Score } from './Game.tsx';

/** Where the room is on this page, and the one for the next stones, in cubes of the page. A little longer than elsewhere, as far as there is room for it. */
export function roomOf(frame: Frame): { wide: number; high: number; room: Hole; beside: Hole; size: number } {
  const { columns, rows, phone } = frame; if (phone) { const high = Math.min(24, rows - 12); return { wide: 10, high, room: [0, 5, 10, high], beside: [11, 5, 3, 6], size: 0.68 }; }
  /** Under the search where the page is high enough, and otherwise beside it. */ const under = rows >= 34; const wide = 12; const high = Math.min(26, under ? rows - 10 : rows - 2); const left = under ? columns / 2 - 14 : 21 + tightOf(frame) + (columns - 64) / 2 - wide - 1; const top = under ? 5 : Math.max(1, Math.floor((rows - high) / 2)); const next = under ? top : Math.max(5, top); return { wide, high, room: [left, top, wide, high], beside: [left + wide + 1, next, 6, 8], size: 1 };
}
const liesOf = (frame: Frame): Lies => { const { room, beside, size } = roomOf(frame); const at = (column: number, row: number) => ({ x: column - frame.columns / 2, y: frame.mid - 1 - row }); const [c, r, w = 1, h = 1] = beside; return { room: at(room[0], room[1]), next: Array.from({ length: AHEAD }, (_, i) => { const { x, y } = at(c + w / 2, r + (h * (i * 2 + 1)) / (AHEAD * 2)); return { x, y: y + 1, size: size * (i ? 0.72 : 1) }; }) }; };
/** The middle of its room, where the light is. */
const lightOf = (frame: Frame) => { const { room: [column, row], wide, high } = roomOf(frame); return { x: column + wide / 2, y: row + high / 2 }; };
/** So fast a finger goes down when it lets a stone fall, in points of the page in a millisecond, and so long a tap is. */
const FLICK = 0.7; const TAP = 260;
const SIDES: Readonly<Record<string, -1 | 1>> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

export function TetrisSheet() {
  const frame = useFrame(); const leaving = useLeaving(); const { t } = useWords(); const [{ points, at, rows }, setState] = useState<{ points: number; at: Now; rows: number }>({ points: 0, at: 'waits', rows: 0 }); const game = useRef<Tetris | null>(null); /** One for each width there was room for. */ const games = useRef(new Map<number, Tetris>()); const laid = useMemo(() => (frame ? roomOf(frame) : null), [frame]);
  const [a, b] = frame ? moved(frame, 'tl') : [0, 0]; const first = frame?.phone ? 1 : 0; const hole = ([c, r, w, h]: Hole): Hole => [c + first - a, r - b, w, h]; useHoles('room', laid ? [['tl', [hole(laid.room), hole(laid.beside)]]] : null, (_, r) => 0.05 + r * 0.011);
  const wide = laid?.wide ?? 0; const high = laid?.high ?? 0; /** Whoever turns the phone has a room of another width, and another game in it; whoever turns it back goes on with the one that was there. A page that is only higher or lower changes nothing. */
  useEffect(() => {
    if (leaving) games.current.clear(); if (leaving || !wide || !high) return; const had = games.current.get(wide); const one = had ?? new Tetris(Math.floor(Math.random() * 2 ** 31), wide, high); one.plain = games.current.size > 0; games.current.set(wide, one); one.sizes(high); game.current = one; one.told = () => { setState({ points: one.points, at: one.now, rows: one.rows }); stage.stir(); }; one.told(); const { frame: on } = stage.now(); if (on) one.lies = liesOf(on); stage.play(one, holds, on ? lightOf(on) : undefined);
    const down = new Set<string>(); const sides = () => { const last = [...down].reverse().find((code) => SIDES[code]); one.holds(last ? SIDES[last] : 0); one.sinks(down.has('ArrowDown') || down.has('KeyS')); };
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || holds()) return; const { code } = event; stage.stir(); if (code === 'Space') { if (onKeys()) return; event.preventDefault(); if (!event.repeat) one.drops(); return; }
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyX' || code === 'KeyZ' || code === 'KeyQ') { event.preventDefault(); if (!event.repeat) one.turns(code === 'KeyZ' || code === 'KeyQ' ? -1 : 1); return; } if (!SIDES[code] && code !== 'ArrowDown' && code !== 'KeyS') return; event.preventDefault(); if (event.repeat) return; down.delete(code); down.add(code); sides();
    };
    const up = (event: KeyboardEvent) => { if (down.delete(event.code)) sides(); }; const lets = () => { down.clear(); one.lets(); };
    let finger: { id: number; x: number; y: number; from: number; far: boolean; trail: { y: number; t: number }[] } | null = null;
    const press = (event: PointerEvent) => { if (holds() || pressed(event.target)) return; stage.stir(); if (event.pointerType === 'mouse') { if (event.button === 0) one.drops(); return; } if (event.isPrimary) finger = { id: event.pointerId, x: event.clientX, y: event.clientY, from: event.timeStamp, far: false, trail: [{ y: event.clientY, t: event.timeStamp }] }; };
    const move = (event: PointerEvent) => { if (!finger || finger.id !== event.pointerId) return; const step = Math.max(18, (stage.now().frame?.cell ?? 24) * 0.9); finger.trail = [...finger.trail.filter((had) => event.timeStamp - had.t < 90), { y: event.clientY, t: event.timeStamp }]; while (Math.abs(event.clientX - finger.x) >= step) { const way = event.clientX > finger.x ? 1 : -1; one.step_(way); finger.x += way * step; finger.y = event.clientY; finger.far = true; } while (event.clientY - finger.y >= step * 1.2) { one.lowers(); finger.y += step * 1.2; finger.far = true; } if (event.clientY < finger.y) finger.y = event.clientY; };
    const ends = (event: PointerEvent) => { const had = finger; if (!had || had.id !== event.pointerId) return; finger = null; if (event.type !== 'pointerup') return; const [start] = had.trail; const long = Math.max(1, event.timeStamp - start.t); const fast = (event.clientY - start.y) / long; if (fast > FLICK && event.clientY - start.y > 24) one.drops(); else if (!had.far && event.timeStamp - had.from < TAP) one.turns(); };
    const menu = (event: Event) => { if (!holds() && !pressed(event.target)) event.preventDefault(); };
    window.addEventListener('keydown', key); window.addEventListener('keyup', up); window.addEventListener('blur', lets); window.addEventListener('pointerdown', press, { passive: true }); window.addEventListener('pointermove', move, { passive: true }); window.addEventListener('pointerup', ends, { passive: true }); window.addEventListener('pointercancel', ends, { passive: true }); window.addEventListener('contextmenu', menu);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('keyup', up); window.removeEventListener('blur', lets); window.removeEventListener('pointerdown', press); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', ends); window.removeEventListener('pointercancel', ends); window.removeEventListener('contextmenu', menu); one.told = () => undefined; game.current = null; stage.ends(now().at === 'land'); };
  }, [leaving, wide]); useLayoutEffect(() => { const one = game.current; if (!frame || !one || one.wide !== wide) return; one.sizes(high); one.lies = liesOf(frame); stage.lamp(lightOf(frame)); stage.stir(); }, [frame, wide, high]); if (!frame) return null;
  return <div className="fills" role="img" aria-label={`${t('tetris')} ${said(points)}`} data-testid="tetris" data-now={at} data-points={points} data-rows={rows}><Score value={points} /></div>;
}
