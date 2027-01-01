/**
 * The games come when somebody wants to play: whoever only looks at
 * the land does not wait for them. They are asked for as soon as their signs
 * lie beside the key, so that they are there when one of them is pressed.
 */
import { useEffect, useState, type ComponentType } from 'react';
import { go } from '../store.ts';

const FROM = { game: () => import('./Snake.tsx').then((all) => all.SnakeSheet), tetris: () => import('./Tetris.tsx').then((all) => all.TetrisSheet), mines: () => import('./Mines.tsx').then((all) => all.MinesSheet) } as const;
type Game = keyof typeof FROM; const here = new Map<Game, ComponentType>();
const comes = async (game: Game) => { const sheet = here.get(game) ?? (await FROM[game]()); here.set(game, sheet); return sheet; };
/** What does not come now is asked for again when it is pressed. */
export const gamesCome = () => { for (const game of ['game', 'tetris', 'mines'] as const) void comes(game).catch(() => undefined); };
export function Later({ game }: { game: Game }) {
  const [Sheet, setSheet] = useState<ComponentType | null>(() => here.get(game) ?? null);
  useEffect(() => { if (Sheet) return; let on = true; comes(game).then((sheet) => { if (on) setSheet(() => sheet); }, () => { /** Without it there is nothing to play: back to the land. */ if (on) go({ at: 'land' }, { instead: true }); }); return () => { on = false; }; }, [Sheet, game]); return Sheet && <Sheet />;
}
