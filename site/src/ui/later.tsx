/**
 * What not everybody needs comes when somebody wants it: the games, and the
 * petals in which a wallet is opened. Whoever only looks at the land does not
 * wait for them. They are asked for as soon as they are near, the games when
 * their signs lie beside the key and the petals when an empty cube is pressed,
 * so that they are there when they are needed.
 */
import { useEffect, useState, type ComponentType } from 'react';
import { go } from '../store.ts';

/** Where on the land it is, for those that ask. */
type Spot = { x: number | null; y: number | null };
const FROM = {
  game: () => import('./Snake.tsx').then((all) => all.SnakeSheet), tetris: () => import('./Tetris.tsx').then((all) => all.TetrisSheet), mines: () => import('./Mines.tsx').then((all) => all.MinesSheet),
  open: () => import('./Open.tsx').then(({ OpenSheet }) => ({ x, y }: Spot) => <OpenSheet x={x ?? 0} y={y ?? 0} />), known: () => import('./Open.tsx').then((all) => all.KnownSheet),
} as const satisfies Record<string, () => Promise<ComponentType<Spot> | ComponentType>>;
type What = keyof typeof FROM; const here = new Map<What, ComponentType<Spot>>();
const comes = async (what: What) => { const sheet = here.get(what) ?? (await FROM[what]()) as ComponentType<Spot>; here.set(what, sheet); return sheet; };
/** What does not come now is asked for again when it is pressed. */
const near = (all: readonly What[]) => { for (const what of all) void comes(what).catch(() => undefined); };
export const gamesCome = () => near(['game', 'tetris', 'mines']); export const wordsCome = () => near(['open', 'known']);
export function Later({ what, x = null, y = null }: { what: What } & Partial<Spot>) {
  const [Sheet, setSheet] = useState<ComponentType<Spot> | null>(() => here.get(what) ?? null);
  useEffect(() => { if (Sheet) return; let on = true; comes(what).then((sheet) => { if (on) setSheet(() => sheet); }, () => { /** Without it there is nothing to do here: back to the land. */ if (on) go({ at: 'land' }, { instead: true }); }); return () => { on = false; }; }, [Sheet, what]); return Sheet && <Sheet x={x} y={y} />;
}
