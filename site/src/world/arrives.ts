/**
 * How a game comes: as the page itself does in the morning. The face is there
 * first, with its eyes closed, one cube after the other; then they open, look
 * where it goes on, and every cube of it goes to where the game needs one.
 * Whoever presses something meanwhile plays at once: what is still on its way
 * is gone a moment later. Here is only where everybody is; the land paints it.
 */
import { TEAM } from '../../../shared/land.ts';
import type { Place } from '../../../shared/types.ts';
import { curve, type Curve } from '../own/time.ts';
import type { Seen } from './land.ts';

/** Where a cube of the face goes, how large it is there and what it is then. */
export type Goal = Place & { name: Seen['name']; size?: number; /** Somebody stands there already, and takes it in. */ sinks?: true };
/** `falls` is straight down, as a stone does; `flies` is over the ground, and whoever flies is a little larger on the way. */
export type How = 'falls' | 'flies';

/** When the eyes and the mouth begin to come, when the eyes open, when the first cube leaves, and how long all of them take to leave and each one is on its way. */
export const COMES = { eyes: 0.02, mouth: 0.3, apart: 0.045, long: 0.42, open: 0.62, opens: 0.28, looks: 0.82, leaves: 1.06, all: 0.3, way: 0.46, /** What is broken off goes so fast. */ off: 0.2 } as const;
/** The face is there already: then only the rest of it is seen. */
const THERE = 0.72;
const eyeOf = ({ x }: Place) => x < -2 || x > 2;

export class Arrival {
  private readonly from: number; private readonly middle: Place; private readonly goals: readonly Goal[]; private readonly how: How; private readonly looks: readonly [right: number, up: number]; private cut: number | null = null;
  /** `goals` has one for each cube of the face, as `TEAM` has them; those that are more go to the first ones again. */
  constructor(t: number, goals: readonly Goal[], { middle = { x: 0, y: 0 }, how = 'flies', looks = [0, 0], there = false }: { middle?: Place; how?: How; looks?: readonly [number, number]; there?: boolean } = {}) { this.from = t - (there ? THERE : 0); this.goals = goals; this.middle = middle; this.how = how; this.looks = looks; }
  /** When the first one is where it goes, and when all are. */
  get first() { return this.from + COMES.leaves + COMES.way; }
  get last() { return this.first + COMES.all; }
  /** Somebody plays already. */
  hurries(t: number) { this.cut ??= t; }
  get on() { return this.cut === null; }
  over(t: number) { return this.cut === null ? t >= this.last : t >= this.cut + COMES.off; }
  seen(t: number): Seen[] {
    const s = t - this.from; const off = this.cut === null ? 1 : 1 - curve('o', (t - this.cut) / COMES.off); if (off <= 0) return []; const looks = curve('io', (s - COMES.looks) / 0.16); /** The eyes are closed until they open. */ const shut = 1 - curve('io', (s - COMES.open) / COMES.opens); const many = TEAM.length; const all: Seen[] = [];
    TEAM.forEach((cube, i) => {
      const eye = eyeOf(cube); const comes = s - (eye ? COMES.eyes + (cube.x < 0 ? cube.x + 6 : cube.x) * COMES.apart : COMES.mouth + (cube.x + 2) * COMES.apart); if (comes <= 0) return; const level = curve('b', comes / COMES.long); const name = cube.role === 'person' ? 'cube' : 'flower'; const x = this.middle.x + cube.x + (eye ? this.looks[0] * looks : this.looks[0] * looks * 0.5); const y = this.middle.y + cube.y - (eye ? cube.y * shut : 0) + this.looks[1] * looks + (1 - curve('o', comes / COMES.long)) * 0.44;
      const goal = this.goals[i % Math.max(1, this.goals.length)]; const u = goal ? (s - COMES.leaves - (i / many) * COMES.all) / COMES.way : 0; if (!goal || u <= 0) { all.push({ x, y, name, size: 0.6 + 0.4 * level, part: Math.min(1, level * 1.4) * off }); return; } if (u >= 1) { if (!goal.sinks) all.push({ x: goal.x, y: goal.y, name: goal.name, size: goal.size ?? 1, part: off }); return; }
      const falls = this.how === 'falls'; const across = curve(falls ? 'o' : 'w', u); const down = curve((falls ? 'i' : 'w') as Curve, u); const size = goal.sinks ? 1 - 0.72 * across : (1 + ((goal.size ?? 1) - 1) * across) * (falls ? 1 : 1 + 0.16 * Math.sin(u * Math.PI)); const is = goal.sinks ? 0 : curve('s', (u - 0.25) / 0.4); const still = goal.sinks ? 1 - curve('i', (across - 0.55) / 0.45) : 1; const at = { x: x + (goal.x - x) * across, y: y + (goal.y - y) * down, size, turn: falls ? 0 : Math.sin(u * Math.PI) * (i % 2 ? 0.3 : -0.3) };
      /** What it was goes under what it is then. */ if (is < 1) all.push({ ...at, name, part: off * still }); if (is > 0) all.push({ ...at, name: goal.name, part: is * off });
    }); return all;
  }
}
