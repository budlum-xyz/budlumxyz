/**
 * Where one looks at the land: the middle of the page, in cubes, `x` to the
 * right and `v` down, and how large a cube is there. When it is let go it runs
 * on a little and comes to rest on the lines of the page. Far away places are
 * not flown over cube by cube: between two of them all empty land is alike.
 */
import { curve, type Curve } from '../own/time.ts';
import type { Place } from '../../../shared/types.ts';

export const NEAR = 2.4; export const WIDE = 0.3;
/** The furthest that is seen passing by. */
const SEEN = 84;
type Move = { from: number; long: number; e: Curve; x: [number, number]; v: [number, number]; z: [number, number]; /** Cubes that are left out in the middle. */ skip: [number, number]; swell: number; /** One place of the page does not move meanwhile: it is so many of the page's cubes from the middle. */ holds?: readonly [number, number] };

export class Camera {
  x = 0; v = 0; z = 1; private move: Move | null = null; half = 0;
  /** The middle of a cube, as this counts: `y` goes up there and down here. */
  static of({ x, y }: Place): [number, number] { return [x + 0.5, -y - 0.5]; }
  /** Where the lines of the land and those of the page fall together. */
  rest(x: number, v: number): [number, number] { return [Math.round(x), Math.round(v - this.half) + this.half]; }
  /** How small and how large it can be made: everywhere the same, but in a game. */
  bounds(least = WIDE, most = NEAR) { this.least = least; this.most = most; } private least = WIDE; private most = NEAR;
  set(x: number, v: number, z = this.z) { this.move = null; this.x = x; this.v = v; this.z = z; }
  get moving() { return this.move !== null; }
  /** Where it will be. */
  get end(): { x: number; v: number; z: number } { const { move } = this; return move ? { x: move.x[1], v: move.v[1], z: move.z[1] } : { x: this.x, v: this.v, z: this.z }; }
  fly(t: number, x: number, v: number, z = 1, { long, e = 'd', snap = true }: { long?: number; e?: Curve; snap?: boolean } = {}) {
    const [toX, toV] = snap && z === 1 ? this.rest(x, v) : [x, v]; const [dx, dv] = [toX - this.x, toV - this.v]; const far = Math.hypot(dx, dv); const skip: [number, number] = [0, 0];
    if (far > SEEN) { const part = 1 - SEEN / far; skip[0] = Math.round(dx * part); skip[1] = Math.round(dv * part); }
    const way = Math.min(far, SEEN); this.move = { from: t, long: long ?? Math.min(1.7, 0.42 + way * 0.018 + Math.abs(Math.log(z / this.z)) * 0.3), e, x: [this.x, toX], v: [this.v, toV], z: [this.z, z], skip, swell: long === undefined && way > 14 ? Math.min(0.32, way * 0.006) : 0 };
  }
  /** To another size, round a point that is `dx`, `dv` of the page's cubes from the middle: what lies there stays there, and at the end the lines fall together again. */
  close(t: number, z: number, dx = 0, dv = 0, long = 0.72) {
    const [x, v] = [this.x + dx / this.z - dx / z, this.v + dv / this.z - dv / z]; const [toX, toV] = z === 1 ? this.rest(x, v) : [x, v]; this.move = { from: t, long, e: 'w', x: [this.x, toX], v: [this.v, toV], z: [this.z, z], skip: [0, 0], swell: 0, holds: [dx, dv] };
  }
  /** It was let go while it moved, so many cubes in a second. */
  glide(t: number, vx: number, vv: number) {
    const speed = Math.hypot(vx, vv); const run = Math.min(0.24, 5 / Math.max(speed, 1) + 0.12); const [x, v] = this.z === 1 ? this.rest(this.x + vx * run, this.v + vv * run) : [this.x + vx * run, this.v + vv * run]; const far = Math.hypot(x - this.x, v - this.v);
    this.fly(t, x, v, this.z, { long: speed > 1 && far > 0.6 ? Math.min(1.1, Math.max(0.24, (4.3 * far) / speed)) : 0.24, e: 'o' });
  }
  /** Larger or smaller round a point, which is `dx`, `dv` of the page's cubes from the middle. */
  zoom(z: number, dx: number, dv: number) { this.move = null; const next = Math.min(this.most, Math.max(this.least, z)); this.x += dx / this.z - dx / next; this.v += dv / this.z - dv / next; this.z = next; }
  /** Moves it on; whether it is still on its way. */
  step(t: number): boolean {
    const { move } = this; if (!move) return false; const u = (t - move.from) / move.long; const part = curve(move.e, u); const over = part > 0.5 ? 1 : 0;
    const at = ([a, b]: [number, number], skip: number) => a + (b - a - skip) * part + skip * over; this.x = at(move.x, move.skip[0]); this.v = at(move.v, move.skip[1]);
    this.z = Math.exp(Math.log(move.z[0]) + (Math.log(move.z[1]) - Math.log(move.z[0])) * part) * (1 - move.swell * Math.sin(Math.PI * Math.min(1, Math.max(0, part))));
    if (move.holds) { const { holds: [dx, dv], x, v, z } = move; /** How much of it is only the way back onto the lines. */ const [offX, offV] = [x[1] - (x[0] + dx / z[0] - dx / z[1]), v[1] - (v[0] + dv / z[0] - dv / z[1])]; this.x = x[0] + dx / z[0] - dx / this.z + offX * part; this.v = v[0] + dv / z[0] - dv / this.z + offV * part; }
    if (u >= 1) { [this.x, this.v, this.z] = [move.x[1], move.v[1], move.z[1]]; this.move = null; return false; } return true;
  }
}
