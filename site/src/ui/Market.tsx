/**
 * The market is a room. On its floor stands, for now, one flower; pressed, it
 * says what it costs. Later the houses that belong to Budlum will show here
 * what they sell.
 */
import { useEffect, useRef, useState } from 'react';
import { useLook } from '../look/look.ts';
import { flowerColours } from '../own/colour.ts';
import { draw, shine } from '../own/flower.ts';
import { grain } from '../own/grain.ts';
import { Flowers, type Pointer } from '../own/living.ts';
import { calm, fit, follow, seconds } from '../own/paint.ts';
import { go } from '../store.ts';
import { useWords } from '../words.ts';
import { Room } from '../world/room.ts';
import { stage } from '../world/stage.ts';
import { useFrame } from './bits.tsx';
import { Title } from './Title.tsx';

/** What the flower costs, in BUD. */
const PRICE = 1; const ID = 'flower';
export function Market({ open }: { /** It is on its way out otherwise. */ open: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null); const pot = useRef<HTMLCanvasElement>(null); const frame = useFrame(); const { ground, ink, hue } = useLook(); const { t } = useWords(); const [asked, setAsked] = useState(false); const room = useRef<Room | null>(null); const wake = useRef<() => void>(() => undefined); const flowers = useRef<Flowers | null>(null); const [foot, setFoot] = useState<{ x: number; y: number; s: number } | null>(null);
  useEffect(() => {
    const place = canvas.current; const paper = pot.current; if (!place || !paper || !frame) return; const quiet = calm(); const own = room.current ?? new Room(place); const fresh = !room.current; room.current = own; own.quiet = quiet; own.size(frame); own.dress(place); if (fresh) own.turn(true, seconds()); stage.hide(true);
    const s = Math.min(1.25, (frame.height * 0.34) / 330); const at = { x: frame.width / 2 + (frame.phone ? 0 : s * 20), y: frame.low ? frame.height - frame.cell * 2.7 : frame.phone ? frame.y0 + (frame.rows - 3) * frame.cell - 138 : Math.min(frame.height * 0.87, (own.corner() + frame.height * 1.35) / 2.2) }; setFoot({ ...at, s }); const [w, h] = [Math.ceil(460 * s), Math.ceil(430 * s)]; const inPaper = { x: w / 2, y: h - 34 * s }; paper.style.width = `${w}px`; paper.style.height = `${h}px`; paper.style.transform = `translate3d(${at.x - inPaper.x}px, ${at.y - inPaper.y}px, 0)`;
    const bed = flowers.current ?? new Flowers(true); const first = !flowers.current; flowers.current = bed; const colours = flowerColours(place); let noise: CanvasPattern | null = null; let pointer: Pointer | null = null; let frameOf = 0; let drawn = 0; bed.set([{ id: ID, kind: { n: 8, tint: 'white' }, here: true }], [{ x: at.x, y: at.y, s, stem: 195, bend: -10, rx: 10, ry: -18 }], seconds(), { first: first ? 0.62 : 0, grown: quiet || !first });
    const paint = () => {
      frameOf = 0; if (document.visibilityState === 'hidden') return; const now = seconds(); const more = own.draw(now, stage.places()); bed.step(now, { pointer: quiet ? null : pointer }); const busy = bed.busy(now); if (busy || now - drawn > 0.03) { drawn = now; const brush = fit(paper, w, h); if (brush) { noise ??= grain(brush); brush.clearRect(0, 0, w, h); const [one] = bed.poses(now, quiet); if (one) { brush.save(); brush.translate(inPaper.x + one.x - at.x, inPaper.y + one.y - at.y - one.pose.lift * one.s); shine(brush, one.pose, one.s, colours.shine); draw(brush, one.pose, one.s, colours, noise); brush.restore(); } } }
      if (more || !quiet) frameOf = requestAnimationFrame(paint);
    };
    wake.current = () => { if (!frameOf) frameOf = requestAnimationFrame(paint); }; wake.current(); const followed = follow(({ clientX, clientY }) => { const now = seconds(); const dt = pointer ? Math.max(0.008, now - pointer.at) : 1; const fast = pointer ? Math.hypot(clientX - pointer.x, clientY - pointer.y) / dt : 0; pointer = { x: clientX, y: clientY, speed: pointer ? pointer.speed * 0.6 + fast * 0.4 : 0, at: now }; if (!quiet) own.touch(clientX, clientY, now); wake.current(); }); const shown = () => wake.current(); document.addEventListener('visibilitychange', shown); const seen = new MutationObserver(() => window.setTimeout(shown, 30)); seen.observe(document.body, { subtree: true, attributes: true, childList: true, attributeFilter: ['data-hole'] });
    return () => { cancelAnimationFrame(frameOf); wake.current = () => undefined; followed(); seen.disconnect(); document.removeEventListener('visibilitychange', shown); };
  }, [frame, ground, ink, hue]);
  useEffect(() => { const now = seconds(); if (!open) { room.current?.turn(false, now); flowers.current?.set([], [], now); setAsked(false); } else if (room.current && room.current.at(now) < 0.99) room.current.turn(true, now); wake.current(); }, [open]); useEffect(() => () => stage.hide(false), []);
  const press = () => { const now = seconds(); const rig = flowers.current?.find(ID); if (rig && rig.until < now && !calm()) { const land = rig.hop(now, 0, 0, { high: 46 * (foot?.s ?? 1) }); rig.nod(land + 0.3, 1); } setAsked((had) => !had); wake.current(); };
  return <div className={`market${open ? '' : ' is-closing'}`}><div className="room ground is-there"><canvas ref={canvas} onPointerDown={(event) => { if (!calm()) room.current?.wave(event.clientX, event.clientY, seconds()); wake.current(); }} /></div><canvas ref={pot} className="room-flower" aria-hidden="true" />
    {open && foot && frame && <><button type="button" className="flower-button" style={{ left: foot.x - 120 * foot.s, top: foot.y - 330 * foot.s, width: 240 * foot.s, height: 340 * foot.s }} aria-label={`${t('flowerName')}. ${t('pressFlower')}`} aria-expanded={asked} onClick={press} /><div className={`flower-price${asked ? ' is-there' : ''}`} style={frame.phone ? { left: 0, right: 0, top: foot.y + 14 } : { left: foot.x + 170 * foot.s, top: foot.y - 190 * foot.s }} aria-live="polite">{asked ? <><p className="large"><b>{PRICE}</b> <span>BUD</span></p><p>{t('flowerName')}</p><p className="is-soft">{t('soonSold')}</p></> : <p className="is-soft">{t('pressFlower')}</p>}</div><Title word="market" onClose={() => go({ at: 'land' })} /></>}</div>;
}
