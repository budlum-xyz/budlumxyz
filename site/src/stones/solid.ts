/**
 * The thirteen real stones as things one can turn. They are the ones that
 * budlum.com has on its first page (src/story/stones3.ts there): what he drew
 * of a stone is its front, every tone he gave it is a face of it, and seen
 * from the front it is his drawing, point for point, with the grain he laid
 * over it. Behind it lies another stone that he drew, turned in the plane and
 * drawn out to the same outline. So whichever way one is turned there is
 * something he drew.
 *
 * It paints one stone at a time on a sheet of its own, and whoever asked puts
 * that where the stone lies.
 */
import type { Turned } from '../own/taken.ts';

/** Its name; where its middle is in the drawing; how large it is; before how many others it lies; how deep its middle is; which of them lies behind it, or none for those that only lie behind others; and for his dark drawing and for his light one how many points and faces that has, and how many points each of its rims. */
type Stone = readonly [name: string, x: number, y: number, wide: number, high: number, level: number, deep: number, behind: number, points: number, faces: number, rims: readonly number[], pointsLight: number, facesLight: number, rimsLight: readonly number[]];
type Head = { scale: number; points: number; faces: number; rims: number; backs: number; stones: readonly Stone[] };
type Cut = { head: Head; points: Int16Array; kinds: Uint8Array; order: Uint32Array; /** From where to where the order has each stone, in each of his two drawings. */ parts: readonly (readonly [dark: readonly [number, number], light: readonly [number, number]])[]; /** How far the furthest point of each is from its middle. */ reach: readonly number[] };
/** Seven greys or seven steps of a colour: first the grain, and then from the darkest to the lightest. */
type Three = readonly [number, number, number];
export type Tones = { /** His dark drawing, or his light one. */ plan: 0 | 1; list: readonly Three[]; /** How far the stones may be from one another on the ring. */ near: number };
const grey = (all: readonly number[]): Three[] => all.map((v) => [v / 255, v / 255, v / 255]); const BLACK = grey([38, 38, 64, 102, 152, 177, 255]); const WHITE = grey([120, 163, 204, 224, 246, 253, 253]);
/** What the stones wear on a ground. On a colour every tone of them is a step of that colour, from its deepest to almost white. */
export const tonesOf = (ground: string, ramp: readonly Three[]): Tones => (ground === 'light' ? { plan: 1, list: WHITE, near: 0 } : ground === 'colored' ? { plan: 0, list: ramp, near: 0.13 } : { plan: 0, list: BLACK, near: 0 });

/** The file has every point once. A face has one tone, so its points are its own here; and where the front of a stone ends and its back begins the two are sewn together. */
export function cut(list: ArrayBuffer): Cut {
  const long = new DataView(list).getUint32(0, true); const head = JSON.parse(new TextDecoder().decode(new Uint8Array(list, 4, long))) as Head; let at = 4 + long;
  /** Numbers of two bytes, first the low half of all of them and then the high half. With `steps` each is how far it is from the one before it. */
  const two = (many: number, steps = true) => { const from = new Uint8Array(list, at, many * 2); at += (many * 2 + 3) & ~3; const out = new Int32Array(many); let sum = 0; for (let i = 0; i < many; i += 1) { const v = from[i] | (from[many + i] << 8); sum += (v << 16) >> 16; out[i] = steps ? sum : v; } return out; };
  const { points: n, faces, stones } = head; const [X, Y, Z] = [two(n), two(n), two(n)]; const corner = two(faces * 3); const rim = two(head.rims, false); const [U, V, W] = [two(head.backs), two(head.backs), two(head.backs)]; const tone = new Uint8Array(list, at, faces);
  /** Where what belongs to each of his two drawings of a stone begins: its points, its faces, its rims and what lies behind it. */
  const where: (readonly [point: number, face: number, rim: number, back: number])[] = []; { let [point, face, r, back] = [0, 0, 0, 0]; for (const stone of stones) for (const part of [0, 1] as const) { where.push([point, face, r, back]); const other = stones[stone[7]]; point += stone[8 + part * 3] as number; face += stone[9 + part * 3] as number; for (const many of stone[10 + part * 3] as readonly number[]) r += many; back += (other?.[8 + part * 3] as number | undefined) ?? 0; } }
  const most = faces * 6 + head.rims * 4; const points = new Int16Array(most * 4); const kinds = new Uint8Array(most * 4); const order = new Uint32Array(faces * 9 + head.rims * 12); let made = 0; let drawn = 0; const put = (x: number, y: number, z: number, shade: number, side: number) => { points.set([x, y, z, 0], made * 4); kinds.set([shade, side, 0, 0], made * 4); made += 1; return made - 1; };
  /** The faces of a drawing where `place` puts its points; what comes back is the tone that each point has. */
  const lay = (of: number, part: 0 | 1, side: 0 | 1, place: (v: number) => readonly [number, number, number]) => { const many = stones[of][9 + part * 3] as number; const first = where[of * 2 + part][1]; const count = stones[of][8 + part * 3] as number; const had = new Int32Array(count * 7).fill(-1); const shades = new Uint8Array(count); for (let f = first; f < first + many; f += 1) for (let c = 0; c < 3; c += 1) { const v = corner[f * 3 + c]; const key = v * 7 + tone[f]; if (had[key] < 0) had[key] = put(...place(v), tone[f], side); shades[v] = tone[f]; order[drawn] = had[key]; drawn += 1; } return shades; };
  const gap = (a: number, b: number) => Math.hypot(points[a * 4] - points[b * 4], points[a * 4 + 1] - points[b * 4 + 1], points[a * 4 + 2] - points[b * 4 + 2]); const round = (ring: number[]) => { let sum = 0; ring.forEach((v, i) => { const w = ring[(i + 1) % ring.length]; sum += points[v * 4] * points[w * 4 + 1] - points[w * 4] * points[v * 4 + 1]; }); return sum < 0 ? ring.reverse() : ring; };
  /** Two rims that lie close together, sewn to one another: each time with the shorter of the two next stitches. The seam has the tone of what lies behind. */
  const sew = (a: number[], b: number[]) => { let from = 0; b.forEach((v, i) => { if (gap(a[0], v) < gap(a[0], b[from])) from = i; }); let i = 0; let j = 0; while (i < a.length || j < b.length) { const [p, q] = [a[i % a.length], b[(from + j) % b.length]]; const [p2, q2] = [a[(i + 1) % a.length], b[(from + j + 1) % b.length]]; if (j >= b.length || (i < a.length && gap(p2, q) <= gap(p, q2))) { order.set([p, p2, q], drawn); i += 1; } else { order.set([p, q, q2], drawn); j += 1; } drawn += 3; } };
  const parts: [[number, number], [number, number]][] = stones.map(() => [[0, 0], [0, 0]]); const reach = stones.map(() => 0);
  for (const part of [0, 1] as const) stones.forEach((stone, i) => {
    const other = stone[7]; if (other < 0) return; const [point, , rims, back] = where[i * 2 + part]; const front = (v: number) => [X[point + v], Y[point + v], Z[point + v]] as const; const behind = (v: number) => [U[back + v], V[back + v], W[back + v]] as const; const [began, first] = [drawn, made]; lay(i, part, 0, front); const shades = lay(other, part, 1, behind);
    let [r, o] = [rims, where[other * 2 + part][2]]; const theirs = stones[other][10 + part * 3] as readonly number[]; (stone[10 + part * 3] as readonly number[]).forEach((many, k) => { if (theirs[k]) sew(round(Array.from(rim.subarray(r, r + many), (v) => put(...front(v), 1, 2))), round(Array.from(rim.subarray(o, o + theirs[k]), (v) => put(...behind(v), shades[v], 2)))); r += many; o += theirs[k] ?? 0; });
    parts[i][part] = [began, drawn]; const deep = stone[6] * head.scale; for (let v = first; v < made; v += 1) reach[i] = Math.max(reach[i], Math.hypot(points[v * 4], points[v * 4 + 1], points[v * 4 + 2] - deep) / head.scale);
  });
  return { head, points: points.slice(0, made * 4), kinds: kinds.slice(0, made * 4), order: order.slice(0, drawn), parts, reach };
}

const IN = `#version 300 es
precision highp float; layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aKind; uniform vec4 uTurn; uniform vec3 uSize; flat out float tone; out vec3 lies; flat out vec2 how;
vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() { lies = aAt.xyz * uSize.x; tone = aKind.x; bool behind = aKind.y > .5; /* How far its front looks away from us. */ float far = acos(clamp(1. - 2. * dot(uTurn.xy, uTurn.xy), -1., 1.)); how = behind ? vec2(1., -1.) : vec2(smoothstep(.03, .22, far), 1.); vec3 p = turn(uTurn, vec3(lies.x, -lies.y, lies.z - uSize.z)); gl_Position = vec4(p.xy * uSize.y, -p.z * uSize.y * .9, 1.); }`;
const OUT = `#version 300 es
precision highp float; flat in float tone; in vec3 lies; flat in vec2 how; out vec4 colour; uniform sampler2D uGrain; uniform vec3 uTones[7]; uniform vec3 uFrom;
/** Turns a colour round the ring by so little. */
vec3 beside(vec3 c, float a) { vec3 k = vec3(.57735); return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a)); }
/** Where a face has its grain from. As he drew it, flat over the whole stone; once it is turned, flat on the face, so that it is as large on a steep one as on any other. */
vec2 flat_(vec3 p) { vec3 n = cross(dFdx(p), dFdy(p)); float l = length(n); n = l > 0. ? n / l : vec3(0., 0., 1.); if (n.z * how.y < 0.) n = -n; vec3 u; vec3 v; if (abs(n.y) < .8) { u = normalize(vec3(n.z, 0., -n.x)); v = cross(n, u); } else { v = normalize(vec3(0., n.z, -n.y)); u = cross(v, n); } return vec2(dot(p, u), dot(p, v)); }
void main() { float g = mix(texture(uGrain, (uFrom.xy + lies.xy) / 466.).r, texture(uGrain, (uFrom.xy + flat_(lies)) / 466.).r, how.x); vec3 c = mix(uTones[0], uTones[int(tone + .5)], g); colour = vec4(uFrom.z == 0. ? c : beside(c, uFrom.z), 1.); }`;

/** Each of them lies where his flat picture of it does, point for point: how it is turned there, how large it is on a paper of 300, and where its middle is. */
const PLACES: readonly (readonly [roll: number, size: number, x: number, y: number])[] = [[-0.838, 0.623, 10.2, 1.4], [-2.934, 0.5618, 1.3, 0.8], [-2.199, 0.7297, -10.7, -3.8], [1.466, 0.6687, 1.4, -5.1], [2.094, 0.8778, 0.1, 2.6], [-0.209, 0.7682, 7.6, 6.2], [2.041, 0.5941, -3.7, 8.7], [-1.571, 0.6168, 2.3, -2.8], [1.358, 0.7476, 10.3, 5.5], [-1.571, 0.714, 0.4, -0.8], [0.524, 0.6507, 1.0, 2.2], [-0.262, 0.5486, -11.0, -3.0], [0.577, 0.62, 2.4, 9.4]];
/** How far a stone turns to the side and how far it nods towards somebody who goes round it, in radians. */
export const LOOKS = [0.35, 0.24] as const;
let coming: Promise<Solid | null> | null = null;
export class Solid {
  private readonly gl: WebGL2RenderingContext; private readonly sheet: HTMLCanvasElement; private readonly at: Readonly<Record<'uTurn' | 'uSize' | 'uTones[0]' | 'uFrom', WebGLUniformLocation | null>>; private readonly head: Head; private readonly parts: Cut['parts']; private readonly reach: readonly number[]; lost = false;
  private constructor(gl: WebGL2RenderingContext, { head, points, kinds, order, parts, reach }: Cut, grain: ImageBitmap) {
    this.gl = gl; this.sheet = gl.canvas as HTMLCanvasElement; this.head = head; this.parts = parts; this.reach = reach; const one = gl.createProgram(); for (const [kind, said] of [[gl.VERTEX_SHADER, IN], [gl.FRAGMENT_SHADER, OUT]] as const) { const made = gl.createShader(kind); if (!made) throw new Error('No shader.'); gl.shaderSource(made, said); gl.compileShader(made); gl.attachShader(one, made); } gl.linkProgram(one); if (!gl.getProgramParameter(one, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(one) ?? 'No program.'); gl.useProgram(one);
    this.at = { uTurn: gl.getUniformLocation(one, 'uTurn'), uSize: gl.getUniformLocation(one, 'uSize'), 'uTones[0]': gl.getUniformLocation(one, 'uTones[0]'), uFrom: gl.getUniformLocation(one, 'uFrom') }; gl.bindVertexArray(gl.createVertexArray()); const list = (place: number, data: Int16Array<ArrayBuffer> | Uint8Array<ArrayBuffer>, type: number) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(place); gl.vertexAttribPointer(place, 4, type, false, 0, 0); }; list(0, new Int16Array(points), gl.SHORT); list(1, new Uint8Array(kinds), gl.UNSIGNED_BYTE); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(order), gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, grain); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.enable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); this.sheet.addEventListener('webglcontextlost', () => { this.lost = true; coming = null; });
  }
  /** Once for the whole page. Where the browser has no such thing there are his flat pictures, as ever. */
  static comes(): Promise<Solid | null> {
    coming ??= (async () => { const sheet = document.createElement('canvas'); sheet.width = sheet.height = 16; const gl = sheet.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' }); if (!gl || typeof DecompressionStream === 'undefined') return null; const [list, grain] = await Promise.all([fetch('/assets/stones.gz').then(async (had) => { if (!had.ok) throw new Error(`${had.status}`); const packed = await had.arrayBuffer(); const [a, b] = new Uint8Array(packed); return a === 0x1f && b === 0x8b ? new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : packed; }), fetch('/assets/stone-grain.webp').then(async (had) => createImageBitmap(await had.blob(), { colorSpaceConversion: 'none' }))]); return new Solid(gl, cut(list), grain); })().catch(() => { coming = null; return null; }); return coming;
  }
  /** Where it lies on its paper, and how far from its middle it can reach whichever way it is turned. */
  lies(shape: number): { x: number; y: number; roll: number; reach: number } { const [roll, size, x, y] = PLACES[shape]; return { x, y, roll, reach: this.reach[shape] * size }; }
  /** Paints one of them in the upper left corner of its sheet, as wide and high as `side` says. */
  paint(shape: number, turned: Turned, side: number, { plan, list, near }: Tones): CanvasImageSource {
    const { gl, sheet, at, head, parts, reach } = this; if (sheet.width < side + 2) { const s = Math.min(2048, Math.ceil((side + 2) / 128) * 128); sheet.width = sheet.height = s; } const [, x, y, , , , deep] = head.stones[shape]; const [from, to] = parts[shape][plan]; gl.viewport(0, sheet.height - side, side, side); /** A little more is cleared: what was there before would be seen at the edge. */ gl.scissor(0, Math.max(0, sheet.height - side - 2), side + 2, side + 2); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(at.uTurn, ...turned); gl.uniform3f(at.uSize, 1 / head.scale, 1 / reach[shape], deep); gl.uniform3fv(at['uTones[0]'], list.flat()); gl.uniform3f(at.uFrom, x, y, near * (((shape * 37) % 17) / 8 - 1)); gl.drawElements(gl.TRIANGLES, to - from, gl.UNSIGNED_INT, from * 4); return sheet;
  }
}
