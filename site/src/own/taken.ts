/**
 * A stone that somebody has taken in the hand. Whichever way the hand goes,
 * the side of the stone that lies there comes to us: upwards and its top comes
 * over, to the right and its right side does. There is no end to it, it can go
 * round and round. A large one is heavy and a small one quick. Let go, it goes
 * on turning for a little as fast as it did, comes to rest, and lies down
 * again as he drew it once nobody is near.
 *
 * The same on budlum.com and on budlum.xyz.
 */
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v)); const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export type Turned = readonly [x: number, y: number, z: number, w: number];
export const STRAIGHT: Turned = [0, 0, 0, 1];
/** First `b`, and then `a`. */
export const after = ([ax, ay, az, aw]: Turned, [bx, by, bz, bw]: Turned): Turned => [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
/** Turned to the side, up, and in the plane, in radians. */
export const turning = (yaw: number, pitch: number, roll: number): Turned => { const [a, b, c] = [yaw / 2, pitch / 2, roll / 2]; const [sy, cy, sp, cp, sr, cr] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)]; return [sp * cy * cr + cp * sy * sr, cp * sy * cr - sp * cy * sr, cp * cy * sr + sp * sy * cr, cp * cy * cr - sp * sy * sr]; };
const spun = (x: number, y: number, z: number): Turned => { const far = Math.hypot(x, y, z); if (far < 1e-7) return STRAIGHT; const k = Math.sin(far / 2) / far; return [x * k, y * k, z * k, Math.cos(far / 2)]; };
const whole = (q: Turned): Turned => { const long = Math.hypot(...q) || 1; return [q[0] / long, q[1] / long, q[2] / long, q[3] / long]; };

type One = { q: Turned; /** How fast it turns about each of the three lines, in radians a second. */ wx: number; wy: number; wz: number; heavy: number; /** How large it is seen, in points of the page. */ wide: number; /** How far it has been taken up. */ up: number; held: boolean; /** What the hand has gone since the last picture. */ goes: readonly [number, number]; /** For how long nobody has been near it. */ left: number };
/** Nobody is near any more after so many seconds, and after a finger it takes so long until it lies down. */ const LEAVES = 0.25; const RESTS = 1.1;
export class Taken<Name = number> {
  private readonly all = new Map<Name, One>(); private hand: { i: Name; x: number; y: number } | null = null;
  /** Which stone is in the hand. */
  get held(): Name | null { return this.hand?.i ?? null; }
  get busy(): boolean { return this.all.size > 0; }
  take(i: Name, x: number, y: number, heavy: number, wide: number) { const had = this.all.get(i); this.all.set(i, { q: had?.q ?? STRAIGHT, wx: had?.wx ?? 0, wy: had?.wy ?? 0, wz: had?.wz ?? 0, up: had?.up ?? 0, heavy, wide, held: true, goes: [0, 0], left: 0 }); this.hand = { i, x, y }; }
  moves(x: number, y: number) { const { hand } = this; const one = hand && this.all.get(hand.i); if (!hand || !one) return; one.goes = [one.goes[0] + x - hand.x, one.goes[1] + y - hand.y]; hand.x = x; hand.y = y; }
  lets() { const one = this.hand && this.all.get(this.hand.i); if (one) { one.held = false; one.left = 0; } this.hand = null; }
  /** `near` says which stone somebody is over. */
  step(dt: number, near: Name | null) {
    for (const [i, one] of this.all) {
      const { heavy } = one; one.up += ((one.held ? 1 : 0) - one.up) * (1 - Math.exp(-dt * (one.held ? 11 : 4.5)));
      if (one.held) {
        // A hand that goes across the whole of a stone turns it by a little more than half a circle, whatever its size.
        const k = mix(3.7, 3, heavy) / Math.max(60, one.wide); const [x, y] = one.goes; one.goes = [0, 0]; const pace = 1 - Math.exp(-dt * mix(26, 9, heavy)); const h = Math.max(dt, 0.004); one.wx += ((-y * k) / h - one.wx) * pace; one.wy += ((-x * k) / h - one.wy) * pace; one.wz -= one.wz * pace;
      } else {
        one.left = near === i ? 0 : one.left + dt; const back = one.left > (near === null ? RESTS : LEAVES);
        if (back) { const q = one.q[3] < 0 ? ([-one.q[0], -one.q[1], -one.q[2], -one.q[3]] as const) : one.q; const half = Math.acos(clamp(q[3], -1, 1)); const s = Math.sin(half); const k = s < 1e-5 ? 2 : (2 * half) / s; const pull = mix(30, 12, heavy); const hold = 2 * Math.sqrt(pull) * 0.9; one.wx += (-q[0] * k * pull - one.wx * hold) * dt; one.wy += (-q[1] * k * pull - one.wy * hold) * dt; one.wz += (-q[2] * k * pull - one.wz * hold) * dt; if (half < 0.002 && Math.hypot(one.wx, one.wy, one.wz) < 0.01 && one.up < 0.004) { this.all.delete(i); continue; } } else { const slows = Math.exp(-dt * mix(2.6, 1.5, heavy)); one.wx *= slows; one.wy *= slows; one.wz *= slows; }
      }
      one.q = whole(after(spun(one.wx * dt, one.wy * dt, one.wz * dt), one.q));
    }
  }
  /** How a stone is turned by the hand, and how far it is taken up: nothing, if nobody has touched it. */
  of(i: Name): { q: Turned; up: number } | null { return this.all.get(i) ?? null; }
}
