/**
 * A map of stones. As he drew them first they are of pencil; under the pointer
 * each becomes the real one of budlum.com, with its edge round it, and once
 * one is pressed all of them do, from that one on outwards. Between them lie
 * lines: as thick as often something went that way.
 */
import { useEffect, useRef } from 'react';
import { useLook } from '../look/look.ts';
import { colourOf } from '../own/colour.ts';
import { calm, fit, seconds } from '../own/paint.ts';
import { clamp } from '../own/shapes.ts';
import { curve, Spring } from '../own/time.ts';
import { drawStone, frontOf, leanOf, sheets, SPARKLE, type Sheets } from './atlas.ts';
import { boundsOf, type Bounds, type Laid } from './layout.ts';

export type Stone = Laid & { id: string; /** The one in the middle: the real one of it is his land. */ middle?: boolean; /** It came out of another one. */ late?: number };
export type Line = { id: string; from: string; to: string; /** From 0 to 1. */ thick: number; /** Between a stone that was opened and whom it leads to: it has the colour of the writing. */ branch?: boolean };
type Live = { real: Spring; near: Spring; born: number; x: Spring; y: Spring };
type Props = { stones: readonly Stone[]; lines: readonly Line[]; /** All of them are real now. */ real: boolean; over: string | null; chosen: string | null; label: string; onOver: (id: string | null, at: { x: number; y: number; size: number } | null) => void; onPress: (id: string | null) => void };

export function Stones(props: Props) {
  const place = useRef<HTMLCanvasElement>(null); const latest = useRef(props); latest.current = props; const { ground, ink, hue } = useLook(); const wake = useRef<() => void>(() => undefined); const view = useRef<{ k: Spring; x: Spring; y: Spring } | null>(null); const live = useRef(new Map<string, Live>()); const since = useRef(0);
  useEffect(() => { if (props.real) since.current = seconds(); }, [props.real]); useEffect(() => { wake.current(); });
  useEffect(() => {
    const canvas = place.current; const box = canvas?.parentElement; if (!canvas || !box) return; let frame = 0; let all: Sheets | null = null; let here = true; const quiet = calm(); const colours = { line: colourOf('tie', box), branch: colourOf('ink', box), edge: colourOf('edge', box), main: colourOf('main', box) }; let last = seconds();
    void sheets(box).then((had) => { if (here) { all = had; wake.current(); } });
    const size = () => [box.clientWidth, box.clientHeight] as const;
    const fitTo = (now: Bounds): [number, number, number] => { const [w, h] = size(); const cube = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--c')) || 30; const room = cube * 0.6; const k = Math.min((w - 2 * room) / (now.right - now.left), (h - 2 * room) / (now.low - now.top), cube * 1.25); return [k, w / 2 - ((now.left + now.right) / 2) * k, h / 2 - ((now.top + now.low) / 2) * k]; };
    const paint = () => {
      frame = 0; const t = seconds(); const dt = Math.min(0.05, t - last); last = t; const { stones, lines, real, over, chosen } = latest.current; const [w, h] = size(); if (!w || !h) return; const [k, x0, y0] = fitTo(boundsOf(stones)); view.current ??= { k: new Spring(k, 90, 17), x: new Spring(x0, 90, 17), y: new Spring(y0, 90, 17) }; const at = view.current; at.k.aim = k; at.x.aim = x0; at.y.aim = y0; let more = false;
      for (const one of [at.k, at.x, at.y]) { if (quiet) one.x = one.aim; else one.step(dt); if (!one.still) more = true; } const brush = fit(canvas, w, h); if (!brush) return; brush.clearRect(0, 0, w, h); const scale = at.k.x; const put = (one: Laid): [number, number] => [at.x.x + one.x * scale, at.y.x + one.y * scale];
      const known = new Set(stones.map((one) => one.id)); for (const id of live.current.keys()) if (!known.has(id)) live.current.delete(id); const middle = stones.find((one) => one.id === chosen) ?? stones[0]; const state = new Map<string, { live: Live; one: Stone; came: number; x: number; y: number }>();
      stones.forEach((one, i) => {
        let had = live.current.get(one.id); if (!had) { const far = Math.hypot(one.x, one.y); had = { real: new Spring(0, 120, 20), near: new Spring(0, 210, 20), born: quiet ? -9 : t + (one.late ?? 0.12 + far * 0.028 + (i % 5) * 0.012), x: new Spring(one.x, 80, 15), y: new Spring(one.y, 80, 15) }; live.current.set(one.id, had); }
        const waits = real && middle ? Math.hypot(one.x - middle.x, one.y - middle.y) * 0.035 : 0; had.real.aim = over === one.id || (real && t - since.current > waits) ? 1 : 0; had.near.aim = over === one.id || chosen === one.id ? 1 : 0; had.x.aim = one.x; had.y.aim = one.y;
        for (const spring of [had.real, had.near]) { if (quiet) spring.x = spring.aim; else spring.step(dt); if (Math.abs(spring.aim - spring.x) > 0.004 || Math.abs(spring.v) > 0.01) more = true; } for (const spring of [had.x, had.y]) { if (quiet) spring.x = spring.aim; else spring.step(dt); if (!spring.still) more = true; } if (real && t - since.current < waits + 0.1) more = true;
        const came = clamp((t - had.born) / 0.46); if (came < 1) more = true; const [x, y] = put({ ...one, x: had.x.x, y: had.y.x }); state.set(one.id, { live: had, one, came, x, y });
      });
      brush.lineCap = 'round'; for (const line of lines) {
        const [a, b] = [state.get(line.from), state.get(line.to)]; if (!a || !b) continue; const near = over === line.id || chosen === line.id; const part = curve('d', Math.min(a.came, b.came)); if (part <= 0) continue; const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d]; const [p, q] = [a.one.size * scale * 0.6, b.one.size * scale * 0.56]; if (d <= p + q) continue; const end = p + (d - p - q) * part;
        brush.strokeStyle = near ? colours.main : line.branch ? colours.branch : colours.line; brush.globalAlpha = near ? 1 : chosen && !line.branch && !(line.from === chosen || line.to === chosen) ? 0.34 : 0.92; brush.lineWidth = (near ? 5 : 0) + 1.2 + line.thick * 3; brush.beginPath(); brush.moveTo(a.x + ux * p, a.y + uy * p); brush.lineTo(a.x + ux * end, a.y + uy * end); brush.stroke();
      }
      brush.globalAlpha = 1; if (all) for (const { live: had, one, came, x, y } of [...state.values()].sort((a, b) => a.live.near.x - b.live.near.x || a.y - b.y)) {
        if (came <= 0) continue; const grown = curve('b', came); const side = one.size * scale * grown * (1 + had.near.x * 0.09); const r = clamp(had.real.x); const shape = one.shape < 0 ? SPARKLE : one.shape; const alone = one.x === 0 && one.y === 0; brush.save(); brush.translate(x, y);
        if (r < 0.995) { brush.save(); brush.globalAlpha = Math.min(1, came * 2) * (1 - r); brush.rotate((shape === SPARKLE || alone ? 0 : frontOf(shape, one.x, one.y)) * (Math.PI / 180)); drawStone(brush, all, shape, side, false); brush.restore(); }
        if (r > 0.005) { brush.save(); brush.globalAlpha = Math.min(1, r * 1.25); if (one.middle) { const wide = side * 1.75; const high = (wide * 860) / 1080; if (ground === 'colored') { /* Its grass is as green as the ground. */ brush.shadowColor = 'rgba(6, 7, 5, .46)'; brush.shadowBlur = wide * 0.09 * brush.getTransform().a; } brush.drawImage(all.land, -wide / 2, -high * 0.44, wide, high); } else { brush.rotate((shape === SPARKLE ? 0 : leanOf(one.x, one.y)) * (Math.PI / 180) * r); drawStone(brush, all, shape, side * (0.94 + 0.06 * r), true); } brush.restore(); }
        if (had.near.x > 0.01) { const half = side * (one.middle ? 0.86 : shape === SPARKLE ? 0.78 : 0.68); brush.globalAlpha = had.near.x; brush.strokeStyle = colours.main; brush.lineWidth = 1.5; brush.strokeRect(-half, -half, half * 2, half * 2); } brush.restore();
      }
      if (more || !all) frame = requestAnimationFrame(paint);
    };
    wake.current = () => { if (!frame) { last = seconds() - 0.016; frame = requestAnimationFrame(paint); } };
    const what = (event: PointerEvent): { id: string; at: { x: number; y: number; size: number } } | null => {
      const { stones, lines } = latest.current; const at = view.current; if (!at) return null; const own = canvas.getBoundingClientRect(); const [px, py] = [event.clientX - own.left, event.clientY - own.top]; let best: { id: string; at: { x: number; y: number; size: number } } | null = null; let least = Infinity; const where = (one: Stone): [number, number] => [at.x.x + one.x * at.k.x, at.y.x + one.y * at.k.x];
      for (const one of stones) { const [x, y] = where(one); const r = Math.max(14, one.size * at.k.x * 0.62); const d = Math.hypot(px - x, py - y) / r; if (d < 1 && d < least) { least = d; best = { id: one.id, at: { x: own.left + x, y: own.top + y, size: one.size * at.k.x } }; } } if (best) return best;
      for (const line of lines) { const [a, b] = [stones.find((one) => one.id === line.from), stones.find((one) => one.id === line.to)]; if (!a || !b) continue; const [[ax, ay], [bx, by]] = [where(a), where(b)]; const long = (bx - ax) ** 2 + (by - ay) ** 2 || 1; const u = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / long); const d = Math.hypot(px - ax - u * (bx - ax), py - ay - u * (by - ay)); if (d < 8 && d < least) { least = d; best = { id: line.id, at: { x: own.left + (ax + bx) / 2, y: own.top + (ay + by) / 2, size: 0 } }; } } return best;
    };
    let had = ''; const move = (event: PointerEvent) => { const now = what(event); if ((now?.id ?? '') === had) return; had = now?.id ?? ''; canvas.style.cursor = now ? 'var(--cursor-press, pointer)' : ''; canvas.classList.toggle('is-over', Boolean(now)); latest.current.onOver(now?.id ?? null, now?.at ?? null); }; const out = () => { if (had) { had = ''; canvas.classList.remove('is-over'); latest.current.onOver(null, null); } }; const press = (event: PointerEvent) => { const now = what(event); latest.current.onPress(now?.id ?? null); };
    canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerleave', out); canvas.addEventListener('click', press as unknown as EventListener); const seen = new ResizeObserver(() => wake.current()); seen.observe(box); wake.current();
    return () => { here = false; cancelAnimationFrame(frame); wake.current = () => undefined; seen.disconnect(); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerleave', out); canvas.removeEventListener('click', press as unknown as EventListener); };
  }, [ground, ink, hue]);
  return <canvas ref={place} className="stones meadow" role="img" aria-label={props.label} data-testid="stones" />;
}
