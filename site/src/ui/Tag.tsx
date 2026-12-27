/** Whose cube the pointer rests on. The name stands beside it, where the cubes of the ground give way for it. */
import { nameOf, useFrame, useStage } from './bits.tsx';
import { useApps } from '../net/known.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';

let ruler: CanvasRenderingContext2D | null = null;
const wideOf = (text: string) => { ruler ??= document.createElement('canvas').getContext('2d'); if (!ruler) return text.length * 8; ruler.font = '500 14px "Bricolage Grotesque", sans-serif'; return ruler.measureText(text).width; };
export function Tag() {
  const frame = useFrame(); const over = useStage((shown) => shown.over); const z = useStage((shown) => shown.z); const apps = useApps(); const { t } = useWords(); if (!frame || !over) return null;
  const { cube, tile } = over; const app = tile ? apps.find((one) => one.id === tile.app) : null; const name = cube ? (cube.address ? nameOf(cube) : t('team')) : app?.name ?? tile?.app ?? ''; const more = cube ? (cube.empty ? t('empty') : cube.role === 'person' ? '' : t(cube.role)) : app ? t(`of.${app.category}`) : ''; if (!name) return null;
  const u = frame.cell * z; const [left, top] = tile ? stage.cornerOf({ x: tile.x, y: tile.y + 1 }) : stage.cornerOf(over.place); const big = tile ? 2 : 1; const need = wideOf(name) + (more ? wideOf(more) + 9 : 0) + 18; const cells = Math.ceil(need / u); const right = left + (big + cells) * u < frame.width - 4; const x = right ? left + big * u : left - cells * u; const high = Math.max(1, Math.ceil(20 / u)); const y = top + ((big - high) / 2) * u;
  const line = tile ? top + Math.floor((big * u - high * u) / 2 / u) * u : y; const hole = [(x - frame.x0) / frame.cell, ((tile ? line : y) - frame.y0) / frame.cell, cells * z, high * z].map((v) => Math.round(v * 1000) / 1000);
  return <div className={`tag${right ? '' : ' is-left'}`} style={{ left: x, top: tile ? line : y, width: cells * u, height: high * u }} data-hole={hole.join(' ')} aria-hidden="true"><b>{name}</b>{more && <span>{more}</span>}</div>;
}
