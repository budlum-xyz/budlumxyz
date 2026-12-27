/** Which of his stones somebody is, and where it lies: always in an arrangement of his, never touching another. */
import { FEW, PENCIL_DARK, ROUND, ROUND_PHONE, SPREAD, SPREAD_PHONE, type Slot } from './stones.ts';

export type Laid = { shape: number; /** From the middle, in units of the drawing. */ x: number; y: number; size: number; turn: number };
/** How large a stone looks: the square root of its paper that is stone. */
const seen = ([shape, , , size]: Slot) => Math.sqrt(PENCIL_DARK[shape][6] * PENCIL_DARK[shape][7]) * size;
const laid = ([shape, x, y, size, turn]: Slot, k = 1): Laid => ({ shape, x: x * k, y: y * k, size: size * k, turn });
/** On a phone everything round a wallet is this much smaller than it was drawn. */
export const SMALL = 2 / 3;
/** Whoever is heavier gets the larger stone. */
function given(slots: readonly Slot[], k = 1): Laid[] { return [...slots].sort((a, b) => seen(b) - seen(a)).map((one) => laid(one, k)); }
/** `many` of them out of a wide arrangement, the ones nearest to the middle, drawn together so that they fill the page. */
function some(slots: readonly Slot[], many: number, from: number, wide: number, high: number): Laid[] {
  const near = slots.filter(([, x, y]) => Math.hypot(x, y) >= from).sort((a, b) => Math.hypot(a[1], a[2] * 1.2) - Math.hypot(b[1], b[2] * 1.2)).slice(0, many); const reach = near.reduce((most, one) => { const r = seen(one) / 2; return Math.max(most, (Math.abs(one[1]) + r) / wide, (Math.abs(one[2]) + r) / high); }, 0.01); return given(near, Math.min(from ? 1.15 : 2.1, 1 / reach));
}
/** Round a wallet: the first in the list had the most to do with it. */
export function round(many: number, phone: boolean): Laid[] { if (phone) return given(ROUND_PHONE.slice(0, many), SMALL); if (many <= FEW.length) return given(FEW.slice(0, many)); if (many <= ROUND.length) return given(ROUND.slice(0, many)); return some(SPREAD, Math.min(many, 40), 330, 900, 760); }
/** Everybody who holds a token: the first in the list has the most of it. */
export function spread(many: number, phone: boolean): Laid[] { const slots = phone ? SPREAD_PHONE : SPREAD; return many >= slots.length ? given(slots) : some(slots, many, 0, phone ? 470 : 860, phone ? 600 : 760); }
