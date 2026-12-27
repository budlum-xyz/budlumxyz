/** One flower on the page, larger than those on the land. It comes up, opens, looks to whoever points, and gives way when it is pressed. */
import { useEffect, useRef } from 'react';
import { useLook } from '../look/look.ts';
import { flowerColours } from '../own/colour.ts';
import { draw, shine, type Kind } from '../own/flower.ts';
import { grain } from '../own/grain.ts';
import { Flowers, type Pointer } from '../own/living.ts';
import { calm, fit } from '../own/paint.ts';

export function Flower({ kind, width, height, x, y, size, opens = 0 }: { kind: Kind; /** Its paper, and where its foot is on it. */ width: number; height: number; x: number; y: number; /** How large: a petal is 130 times that. */ size: number; /** When it comes up. */ opens?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null); const { ground, hue } = useLook();
  useEffect(() => {
    const paper = canvas.current; if (!paper) return; const brush = fit(paper, width, height, 2); if (!brush) return; const colours = flowerColours(paper); const noise = grain(brush); const flowers = new Flowers(false); const quiet = calm(); const stand = { x, y, s: size, stem: 195, bend: 6, rx: 6, ry: 0 }; let asked = 0; let gone = false; let pointer: Pointer | null = null; let drawn = 0; const begin = performance.now() / 1000 + opens; let there = false;
    const move = (event: PointerEvent) => { if (event.pointerType === 'touch') return; const box = paper.getBoundingClientRect(); const t = performance.now() / 1000; const k = box.width / width || 1; pointer = { x: (event.clientX - box.left) / k, y: (event.clientY - box.top) / k, speed: 0, at: t }; };
    const down = () => { const rig = flowers.find('one'); const t = performance.now() / 1000; if (rig && !quiet && rig.until < t) { rig.press(t, 0.09, 1.05, 0.94, 'o'); rig.press(t + 0.09, 0.3, 1, 1, 'b'); } };
    const step = () => { asked = 0; if (gone) return; const t = performance.now() / 1000; if (!there && (t >= begin || quiet)) { there = true; flowers.set([{ id: 'one', kind, here: true }], [stand], t, { grown: quiet }); } flowers.step(t, { pointer: quiet ? null : pointer, plays: t > begin + 2 }); if (flowers.busy(t) || t - drawn > 0.032) { drawn = t; brush.clearRect(0, 0, width, height); const [one] = flowers.poses(t, quiet); if (one) { brush.save(); brush.translate(one.x, one.y - one.pose.lift * one.s); shine(brush, one.pose, one.s, colours.shine); draw(brush, one.pose, one.s, colours, noise); brush.restore(); } } if (!quiet || !there) asked = requestAnimationFrame(step); };
    asked = requestAnimationFrame(step); window.addEventListener('pointermove', move, { passive: true }); paper.parentElement?.addEventListener('pointerdown', down); const parent = paper.parentElement; return () => { gone = true; cancelAnimationFrame(asked); window.removeEventListener('pointermove', move); parent?.removeEventListener('pointerdown', down); };
  }, [kind.n, kind.tint, width, height, x, y, size, opens, ground, hue]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} style={{ position: 'absolute', left: 0, top: 0, width, height, pointerEvents: 'none' }} aria-hidden="true" />;
}
