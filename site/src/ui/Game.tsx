/**
 * The game on the land: the four cubes in its middle go where the hand goes.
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

/** So far the hand has to go one way until that is meant, in points of the page. */
const MEANT = { mouse: 14, touch: 18 }; const KEYS: Readonly<Record<string, Way>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
/** Somebody writes or has the menu open: the snake waits for them. */
const holds = () => document.documentElement.hasAttribute('data-menu') || document.activeElement instanceof HTMLInputElement;

export function GameSheet() {
  const frame = useFrame(); const leaving = useLeaving(); const { t } = useWords(); const [{ eaten, at }, setState] = useState<{ eaten: number; at: Snake['now'] }>({ eaten: 0, at: 'waits' }); const said = String(eaten).padStart(3, '0'); const phone = frame?.phone ?? false; const row = phone ? 4 : 1; const column = phone ? 1 : 2;
  useEffect(() => {
    if (leaving) return; const snake = new Snake(Math.floor(Math.random() * 2 ** 31)); snake.told = () => setState({ eaten: snake.eaten, at: snake.now }); /** Whoever comes back at once finds the page of the last game. */ snake.told(); stage.play(snake, holds); let from: { x: number; y: number } | null = null;
    /** Where the hand goes, not where it is: so it never comes to the end of the page. */
    const move = (event: PointerEvent) => { const { clientX: x, clientY: y } = event; if (!from) { from = { x, y }; return; } const [dx, dy] = [x - from.x, y - from.y]; if (Math.max(Math.abs(dx), Math.abs(dy)) < MEANT[event.pointerType === 'touch' ? 'touch' : 'mouse']) return; from = { x, y }; if (holds()) return; if (Math.abs(dx) > Math.abs(dy) * 1.15) snake.steer([Math.sign(dx), 0]); else if (Math.abs(dy) > Math.abs(dx) * 1.15) snake.steer([0, -Math.sign(dy)]); };
    const down = ({ clientX: x, clientY: y }: PointerEvent) => { from = { x, y }; }; const key = (event: KeyboardEvent) => { const way = KEYS[event.key]; if (!way || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || holds()) return; event.preventDefault(); snake.steer(way); };
    window.addEventListener('pointermove', move, { passive: true }); window.addEventListener('pointerdown', down, { passive: true }); window.addEventListener('keydown', key); return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', down); window.removeEventListener('keydown', key); snake.told = () => undefined; stage.ends(now().at === 'land'); };
  }, [leaving]); if (!frame) return null; const c = phone ? 72 : 60; /** A number is 64 wide and 80 high, and 16 lie between two of them: together they are two cubes long. */ const high = Math.min(c, (2 * c * 80) / (said.length * 80 - 16));
  return <div className="fills" role="img" aria-label={`${t('game')} ${said}`} data-testid="game" data-now={at} data-eaten={eaten}><Put hold="tl" x={column * c - (phone ? 36 : 0)} y={row * c} w={c * 2} h={c} className="eaten fades" aria-hidden="true"><Digits value={said} high={high} /></Put></div>;
}
