/**
 * The minefield on the land. A press opens a cube, the other button or a
 * finger that rests puts a flag on it, and the ground is moved as it always
 * is. With the keyboard the arrows or W, A, S and D go from cube to cube, the
 * space bar opens one and F puts a flag there. How many wallets are open
 * stands where the other games have their number, and the cross of the search
 * leads out. Whoever comes back finds the field as they left it.
 */
import { useEffect, useState } from 'react';
import { now } from '../store.ts';
import { useWords } from '../words.ts';
import { Mines, SIDE } from '../world/mines.ts';
import { stage } from '../world/stage.ts';
import { useFrame, useLeaving } from './bits.tsx';
import { holds, onKeys, said, Score } from './Game.tsx';

const WAYS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] };
/** As long as the page is open. */
let kept: Mines | null = null;

export function MinesSheet() {
  const frame = useFrame(); const leaving = useLeaving(); const { t } = useWords(); const [{ score, done, lost }, setState] = useState({ score: kept?.score ?? 0, done: kept?.done ?? 0, lost: false });
  useEffect(() => {
    if (leaving) return; const game = (kept ??= new Mines(Math.floor(Math.random() * 2 ** 31))); game.told = () => setState({ score: game.score, done: game.done, lost: game.lost }); game.told(); stage.play(game, holds);
    /** Somebody who sees none of the new fields is shown where they are. */
    game.won = ({ x, y }, others) => { if (others.some((one) => stage.sees({ x: one.x * SIDE, y: one.y * SIDE }, 0))) return; stage.shows({ x: x * SIDE, y: y * SIDE }, 1); };
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || holds()) return; const way = WAYS[event.code]; if (way) { event.preventDefault(); const at = game.goes(...way); if (!stage.sees(at)) stage.shows(at); stage.stir(); return; }
      const { cursor } = game; if (!cursor || event.repeat || onKeys()) return; if (event.code === 'Space' || event.code === 'Enter') { event.preventDefault(); game.press(cursor); stage.stir(); } else if (event.code === 'KeyF') { event.preventDefault(); game.flag(cursor); stage.stir(); }
    };
    window.addEventListener('keydown', key); return () => { window.removeEventListener('keydown', key); game.told = () => undefined; game.won = () => undefined; game.lets(); stage.ends(now().at === 'land'); };
  }, [leaving]); if (!frame) return null;
  return <div className="fills" role="img" aria-label={`${t('mines')} ${said(score)}`} data-testid="mines" data-now={lost ? 'lost' : 'goes'} data-opened={score} data-done={done}><Score value={score} /></div>;
}
