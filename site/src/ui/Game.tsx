/** What every game on the land has: when it waits, what belongs to somebody else, and the number that says how far one got. */
import { Digits, Put, useFrame } from './bits.tsx';

/** Something else is meant: it has a press of its own. */
export const pressed = (target: EventTarget | null) => target instanceof Element && target.closest('button, a, input') !== null; export const onKeys = () => document.activeElement?.matches('button:focus-visible, a:focus-visible') ?? false;
/** Somebody writes or has the menu open: the snake waits for them. */
export const holds = () => document.documentElement.hasAttribute('data-menu') || document.activeElement instanceof HTMLInputElement;

export const said = (value: number) => String(value).padStart(3, '0');
/** How far one got in a game, always in the same place: as long as two cubes, in his numbers. */
export function Score({ value }: { value: number }) {
  const frame = useFrame(); if (!frame) return null; const { phone } = frame; const row = phone ? 4 : 1; const column = phone ? 1 : 2; const c = phone ? 72 : 60; const word = said(value); /** A number is 64 wide and 80 high, and 16 lie between two of them: together they are two cubes long. */ const high = Math.min(c, (2 * c * 80) / (word.length * 80 - 16));
  return <Put hold="tl" x={column * c - (phone ? 36 : 0)} y={row * c} w={c * 2} h={c} className="eaten fades" aria-hidden="true"><Digits value={word} high={high} className="rises" /></Put>;
}
