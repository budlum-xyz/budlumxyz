/** The cube somebody pressed on the land, before anything is opened on it. */
import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { canTake } from '../../../shared/land.ts';
import { useAsk } from '../net/network.ts';
import { go } from '../store.ts';
import { placeText, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import type { Hole } from '../world/frame.ts';
import { wordsCome } from './later.tsx';
import { letters, Press, useFrame, useLeaving } from './bits.tsx';

const late = (s: number) => ({ '--late': `${s}s` }) as CSSProperties;
/** The cube somebody pressed: where it is, and what can be done with it. */
export function PlaceSheet({ x, y }: { x: number; y: number }) {
  const frame = useFrame(); const leaving = useLeaving(); const { t } = useWords(); const phone = frame?.phone ?? false; const here = useAsk(`place ${x} ${y}`, (source) => source.land({ left: x, right: x, low: y, high: y })); const cube = here.value?.cubes.find((one) => one.address); const free = here.value !== undefined && !cube && canTake({ x, y });
  useLayoutEffect(() => { if (leaving || !frame) return; stage.mark({ x, y }); const [px, py] = stage.cornerOf({ x, y }); const c = frame.cell; if (phone || px < c * 3 || px > frame.width - c * 13 || py < c * 6 || py > frame.height - c * 7 || stage.now().z !== 1) stage.centre({ x, y }); return () => stage.mark(null); }, [x, y, leaving]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (free) wordsCome(); }, [free]); useEffect(() => { if (cube) go({ at: 'wallet', who: cube.name ?? cube.address, part: 'all' }, { instead: true }); }, [cube]);
  /** Beside the cube, wherever on the page that is. */
  const [at, setAt] = useState<[number, number] | null>(null); useLayoutEffect(() => { if (!frame) return; let asked = 0; const look = () => { asked = 0; const [px, py] = stage.cornerOf({ x, y }); setAt((had) => { const next: [number, number] = [Math.round((px - frame.x0) / frame.cell), Math.round((py - frame.y0) / frame.cell)]; return had && had[0] === next[0] && had[1] === next[1] ? had : next; }); }; const soon = () => { if (!asked) asked = requestAnimationFrame(look); }; look(); const stop = stage.watch(soon); return () => { stop(); cancelAnimationFrame(asked); }; }, [x, y, frame]);
  const moves = stage.now().moves; const holes: Hole[] = !at || !frame ? [] : phone ? [[at[0] - 3, at[1] + 3, 8, 1], ...(free ? [[at[0] - 4, at[1] + 4, 9, 3] as Hole] : [])] : [[at[0] + 2, at[1] - 1, 6, 1], ...(free ? [[at[0] + 2, at[1], 8, 1], [at[0] + 2, at[1] + 1, 7, 1]] as Hole[] : [])]; const own = JSON.stringify(holes); useLayoutEffect(() => { if (leaving || moves || !holes.length) { stage.need('place', null); return; } stage.need('place', holes); return () => stage.need('place', null); }, [own, leaving, moves]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!frame || !at) return null; const u = frame.unit; const c = frame.cell; const left = frame.x0 + at[0] * c; const top = frame.y0 + at[1] * c; const mid = left + c / 2; const said = letters(frame, phone ? 42 : 34); /** On a small page its letters are larger than drawn: they grow upwards, away from the button. */ const over = phone ? 230 * u : -13 * u - 1.2 * said;
  return <div className="place-at" key={`${at[0]} ${at[1]}`}><span className={`put say tone-2 comes${phone ? ' is-middle' : ''}`} style={{ left: phone ? mid : left + 144 * u, top: top + over, fontSize: said }}>{placeText(x, y)}</span>
    {free && <><Press className={`button comes${phone ? ' is-centred' : ''}`} style={{ left: phone ? mid : left + 140 * u, top: phone ? top + 304 * u : top, height: (phone ? 88 : 60) * u, padding: `0 ${(phone ? 38 : 30) * u}px`, fontSize: letters(frame, phone ? 40 : 30), ...late(0.06) }} onClick={() => go({ at: 'open', x, y })}>{t('openHere')}</Press>
      <Press className={`say tone-2 comes${phone ? ' is-centred' : ''}`} style={{ left: phone ? mid : left + 148 * u, top: phone ? top + 420 * u : top + 76 * u, fontSize: letters(frame, phone ? 36 : 28), ...late(0.12) }} onClick={() => go({ at: 'known', x, y })}><span>{t('haveOne')}</span></Press></>}</div>;
}
