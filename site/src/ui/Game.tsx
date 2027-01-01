/**
 * The game on the land: the four cubes in its middle go where the arrows or
 * W, A, S and D say, and on a phone where the finger goes. They jump with the
 * space bar, a click or a tap; the mouse does nothing else, so that nobody
 * turns because they press.
 * It has the land for itself; on the page there is only how many wallets were
 * eaten, in his numbers, as large as two cubes beside each other and right on
 * the ground. The cross of the search leads out of it, as it leads out of
 * everything.
 */
import { useEffect, useState } from 'react';
import { now } from '../store.ts';
import { useWords } from '../words.ts';
import { Snake, type Way } from '../world/snake.ts';
import { stage } from '../world/stage.ts';
import { Digits, Put, useFrame, useLeaving } from './bits.tsx';

/** So far a finger has to go one way until that is meant, in points of the page. */
const MEANT = 18; const KEYS: Readonly<Record<string, Way>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
/** The same by where they lie on the keyboard, whatever is written on them. */
const CODES: Readonly<Record<string, Way>> = { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyS: [0, -1] }; /** A finger that is off again so soon, in milliseconds, did not mean a way. */ const TAP = 260;
/** Something else is meant: it has a press of its own. */
export const pressed = (target: EventTarget | null) => target instanceof Element && target.closest('button, a, input') !== null; export const onKeys = () => document.activeElement?.matches('button:focus-visible, a:focus-visible') ?? false;
/** Somebody writes or has the menu open: the snake waits for them. */
export const holds = () => document.documentElement.hasAttribute('data-menu') || document.activeElement instanceof HTMLInputElement;

export function GameSheet() {
  const frame = useFrame(); const leaving = useLeaving(); const { t } = useWords(); const [{ eaten, at }, setState] = useState<{ eaten: number; at: Snake['now'] }>({ eaten: 0, at: 'waits' });
  useEffect(() => {
    if (leaving) return; const snake = new Snake(Math.floor(Math.random() * 2 ** 31)); snake.told = () => setState({ eaten: snake.eaten, at: snake.now }); /** Whoever comes back at once finds the page of the last game. */ snake.told(); stage.play(snake, holds); let from: { x: number; y: number } | null = null; let tap: { id: number; at: number } | null = null;
    /** Where the finger goes, not where it is: so it never comes to the end of the page. */
    const move = (event: PointerEvent) => { if (event.pointerType === 'mouse') return; const { clientX: x, clientY: y } = event; if (!from) { from = { x, y }; return; } const [dx, dy] = [x - from.x, y - from.y]; if (Math.max(Math.abs(dx), Math.abs(dy)) < MEANT) return; from = { x, y }; tap = null; if (holds()) return; if (Math.abs(dx) > Math.abs(dy) * 1.15) snake.steer([Math.sign(dx), 0]); else if (Math.abs(dy) > Math.abs(dx) * 1.15) snake.steer([0, -Math.sign(dy)]); };
    const down = (event: PointerEvent) => { from = { x: event.clientX, y: event.clientY }; tap = null; if (holds() || pressed(event.target)) return; if (event.pointerType !== 'mouse') { if (event.isPrimary) tap = { id: event.pointerId, at: event.timeStamp }; } else if (event.button === 0 || event.button === 2) snake.jump(); };
    const up = (event: PointerEvent) => { if (tap?.id === event.pointerId && event.timeStamp - tap.at < TAP && !holds()) snake.jump(); tap = null; }; /** The right button jumps as the left one does, and opens nothing. */ const menu = (event: Event) => { if (!holds() && !pressed(event.target)) event.preventDefault(); };
    const key = (event: KeyboardEvent) => { if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || holds()) return; if (event.code === 'Space') { if (onKeys()) return; event.preventDefault(); if (!event.repeat) snake.jump(); return; } const way = KEYS[event.key] ?? CODES[event.code]; if (!way) return; event.preventDefault(); snake.steer(way); };
    window.addEventListener('pointermove', move, { passive: true }); window.addEventListener('pointerdown', down, { passive: true }); window.addEventListener('pointerup', up, { passive: true }); window.addEventListener('contextmenu', menu); window.addEventListener('keydown', key); return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('contextmenu', menu); window.removeEventListener('keydown', key); snake.told = () => undefined; stage.ends(now().at === 'land'); };
  }, [leaving]); if (!frame) return null;
  return <div className="fills" role="img" aria-label={`${t('game')} ${said(eaten)}`} data-testid="game" data-now={at} data-eaten={eaten}><Score value={eaten} /></div>;
}
export const said = (value: number) => String(value).padStart(3, '0');
/** How far one got in a game, always in the same place: as long as two cubes, in his numbers. */
export function Score({ value }: { value: number }) {
  const frame = useFrame(); if (!frame) return null; const { phone } = frame; const row = phone ? 4 : 1; const column = phone ? 1 : 2; const c = phone ? 72 : 60; const word = said(value); /** A number is 64 wide and 80 high, and 16 lie between two of them: together they are two cubes long. */ const high = Math.min(c, (2 * c * 80) / (word.length * 80 - 16));
  return <Put hold="tl" x={column * c - (phone ? 36 : 0)} y={row * c} w={c * 2} h={c} className="eaten fades" aria-hidden="true"><Digits value={word} high={high} className="rises" /></Put>;
}
