/**
 * What an NFT looks like here. Its picture belongs to its owner and may be
 * sealed; what everybody can see is its number, and out of that comes a flower
 * of its own, on a ground of its own: the same one every time. A sealed one is
 * a bud. Goods that are on their way are a stone.
 */
import { useEffect, useRef } from 'react';
import type { Nft } from '../../../shared/types.ts';
import { chance, numberOf } from '../../../shared/chance.ts';
import { useLook } from '../look/look.ts';
import { colourOf, flowerColours } from '../own/colour.ts';
import { bent, head, petalsOf, type Kind } from '../own/flower.ts';
import { grain } from '../own/grain.ts';
import { fit } from '../own/paint.ts';
import { drawStone, sheets, SHAPES } from '../stones/atlas.ts';

/** Which colours a flower stands on: never its own. */
const GROUNDS: Record<Kind['tint'], readonly string[]> = { white: ['face-1', 'face-2', 'face-4', 'face-3'], green: ['face-6', 'face-4', 'white-petal'], purple: ['white-petal', 'face-6', 'face-5'], deep: ['face-1', 'white-petal', 'face-2'] };
const PETALS = [4, 8, 8, 16] as const; const TINTS = ['white', 'white', 'green', 'purple', 'deep'] as const;
export function Thing({ nft, className = '' }: { nft: Pick<Nft, 'object' | 'kind' | 'open'>; className?: string }) {
  const place = useRef<HTMLCanvasElement>(null); const { ground, ink, hue } = useLook();
  useEffect(() => {
    const canvas = place.current; const box = canvas?.parentElement; if (!canvas || !box) return; let here = true;
    const paint = async () => {
      const side = Math.min(canvas.clientWidth, canvas.clientHeight) || 60; const next = chance(numberOf(nft.object)); const kind: Kind = { n: PETALS[Math.floor(next() * PETALS.length)], tint: TINTS[Math.floor(next() * TINTS.length)] }; const grounds = GROUNDS[kind.tint]; const under = colourOf(grounds[Math.floor(next() * grounds.length)], box); const stones = nft.kind === 'goods' ? await sheets(box).catch(() => null) : null; if (!here) return;
      const brush = fit(canvas, side, side); if (!brush) return; brush.clearRect(0, 0, side, side); if (stones) { brush.save(); brush.translate(side / 2, side / 2); drawStone(brush, stones, Math.floor(next() * SHAPES), side * 0.62, true); brush.restore(); return; }
      brush.fillStyle = under; brush.fillRect(0, 0, side, side); const noise = grain(brush); if (noise) { brush.globalAlpha = 0.35; brush.fillStyle = noise; brush.fillRect(0, 0, side, side); brush.globalAlpha = 1; } const open = nft.open ? 1 : 0; const petals = petalsOf(kind.n); const [rx, ry] = nft.open ? [10 + next() * 16, (next() - 0.5) * 44] : [52, 0];
      const size = nft.open ? 1 : 1.35; brush.save(); brush.translate(side * (0.5 + (next() - 0.5) * 0.08), side * (nft.open ? 0.5 : 0.62)); brush.rotate((next() - 0.5) * 0.5); head(brush, { kind, petals, bends: petals.map((one) => bent(one.lift, open)), rx, ry, heart: 1 }, (side / 300) * size, flowerColours(box), noise, side < 90); brush.restore();
    };
    void paint(); const seen = new ResizeObserver(() => void paint()); seen.observe(canvas); return () => { here = false; seen.disconnect(); };
  }, [nft.object, nft.kind, nft.open, ground, ink, hue]);
  return <canvas ref={place} className={`thing ${className}`} aria-hidden="true" />;
}
