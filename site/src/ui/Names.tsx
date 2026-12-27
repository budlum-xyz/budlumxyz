/** Names beside cubes that belong together: each stands where the cubes of the ground give way for it, as soon as the land lies still. */
import type { Place } from '../../../shared/types.ts';
import { stage } from '../world/stage.ts';
import { useFrame, useStage } from './bits.tsx';

export type Named = Place & { name: string; more?: string; onPress?: () => void };
let ruler: CanvasRenderingContext2D | null = null;
export const wideOf = (text: string, font = '500 14px "Bricolage Grotesque", sans-serif') => { ruler ??= document.createElement('canvas').getContext('2d'); if (!ruler) return text.length * 8; ruler.font = font; return ruler.measureText(text).width; };
export function Names({ all, round, side = 0 }: { all: readonly Named[]; /** So many cubes on the right are not theirs. */ side?: number; /** Cubes that are to be seen as well: no name goes over them. */ round?: readonly Place[] }) {
  const frame = useFrame(); const z = useStage((shown) => shown.z); const at = useStage((shown) => shown.at); const moves = useStage((shown) => shown.moves); if (!frame || moves) return null; const u = frame.cell * z; void at; type Taken = [x: number, y: number, wide: number, high: number, /** How bad it is to lie over it. */ much: number]; const taken: Taken[] = all.map((one) => { const [x, y] = stage.cornerOf(one); return [x, y, u, u, 9]; });
  return <>{all.map((one) => {
    const [left, top] = stage.cornerOf(one); if (left < -u || top < 0 || left > frame.width || top > frame.height) return null; const cells = Math.max(1, Math.ceil((wideOf(one.name) + (one.more ? wideOf(one.more, '400 13px "Bricolage Grotesque", sans-serif') + 9 : 0) + 18) / u)); const high = Math.max(1, Math.ceil(20 / u)); const wide = cells * u; const trail = (round ?? []).map((place): Taken => [...stage.cornerOf(place), u, u, 1]); const cost = (x: number, y: number) => (x < 4 || y < 0 || x + wide > frame.width - frame.x0 - side * frame.cell - 4 ? 99 : 0) + [...taken, ...trail].reduce((sum, [a, b, w, h, much]) => sum + (x < a + w - 1 && x + wide > a + 1 && y < b + h - 1 && y + high * u > b + 1 ? much : 0), 0); let [x, y] = [left + u, top]; let least = Infinity; for (const [p, q] of [[left + u, top], [left - wide, top], [left, top - high * u], [left, top + u], [left + u - wide, top - high * u], [left + u - wide, top + u], [left, top + u + high * u], [left + u - wide, top - 2 * high * u]]) { const now = cost(p, q); if (now < least) { least = now; [x, y] = [p, q]; } } taken.push([x, y, wide, high * u, 40]);
    const hole = [(x - frame.x0) / frame.cell, (y - frame.y0) / frame.cell, cells * z, high * z].map((v) => Math.round(v * 1000) / 1000).join(' '); const inside = <><b>{one.name}</b>{one.more && <span>{one.more}</span>}</>; const style = { left: x, top: y, width: wide, height: high * u }; const name = `tag${x < left ? ' is-left' : ''}`;
    return one.onPress ? <button key={`${one.x} ${one.y}`} type="button" className={`${name} is-pressed`} style={style} data-hole={hole} onClick={one.onPress}>{inside}</button> : <div key={`${one.x} ${one.y}`} className={name} style={style} data-hole={hole}>{inside}</div>;
  })}</>;
}
