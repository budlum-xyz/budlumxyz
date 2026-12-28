/**
 * Pictures come down on their threads, and the cubes make way for them from
 * above. The one that is pressed comes to the front, and beside it hang the
 * hands it went through.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { Nft } from '../../../shared/types.ts';
import { learn } from '../net/known.ts';
import { useAsk, useNetwork } from '../net/network.ts';
import { calm } from '../own/paint.ts';
import { nameOf, pictureOf, tipOf } from '../pictures.ts';
import { back, go } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import type { Hole } from '../world/frame.ts';
import { downOf, letters, place, Press, Say, useEmpty, useFrame, useHoles, useLeaving, useLight, Who } from './bits.tsx';

/** Where each hangs: x, y, how large, and the cubes it takes. The first is the largest, in the middle. */
const WIDE: readonly { x: number; y: number; s: number; holes: readonly Hole[] }[] = [{ x: 1614, y: 478, s: 665, holes: [[27, 0, 11, 20]] }, { x: 413, y: 538, s: 483, holes: [[7, 0, 8, 18]] }, { x: 2699, y: 840, s: 420, holes: [[45, 0, 7, 22]] }, { x: 1013, y: 1199, s: 362, holes: [[17, 0, 6, 27]] }, { x: 3240, y: 540, s: 320, holes: [[54, 0, 6, 15]] }];
const PHONE: typeof WIDE = [{ x: 415, y: 931, s: 514, holes: [[6, 0, 7, 21]] }, { x: 256, y: 358, s: 291, holes: [[3, 0, 5, 10]] }, { x: 757, y: 576, s: 288, holes: [[11, 0, 4, 13]] }, { x: 45, y: 935, s: 218, holes: [[1, 0, 3, 17]] }];
export function Picture({ nft }: { nft: Pick<Nft, 'title'> }) { const { source } = useNetwork(); const picture = pictureOf(nft, source?.example ?? false); return picture ? <i className="picture" style={{ backgroundImage: `url(${picture})` }} aria-hidden="true" /> : <i className="picture is-plain"><i className="who is-cube" /></i>; }

/**
 * The same picture on the page that goes away: this one grows out of it, or
 * goes back into its place among the others. There is never a second one.
 */
function useGrown(id: string) {
  const box = useRef<HTMLElement | null>(null); const leaving = useLeaving();
  useLayoutEffect(() => {
    const one = box.current; const own = one?.querySelector<HTMLElement>('[data-picture]'); if (!one || !own || leaving) return; one.style.visibility = ''; if (calm()) return; const old = [...document.querySelectorAll<HTMLElement>('[data-leaves] [data-picture]')].find((had) => had.dataset.picture === id); if (!old) return;
    const { left, top, width } = old.getBoundingClientRect(); const k = width / own.offsetWidth; const origin = one.offsetWidth * 0.505; const went = old.closest<HTMLElement>('.hangs, .goods') ?? old; went.style.visibility = 'hidden'; one.classList.add('is-moved');
    const move = one.animate([{ transform: `translate(${left - one.offsetLeft - origin * (1 - k)}px, ${top - own.offsetTop * k}px) scale(${k})` }, { transform: 'none' }], { duration: 680, easing: 'cubic-bezier(.5,0,.1,1)' }); return () => { if (move.playState === 'running') move.finish(); };
  }, [id, leaving]); return box;
}
/** One picture on its thread, with its name under it. */
function Hanging({ nft, spot: { x, y, s }, i }: { nft: Nft; spot: (typeof WIDE)[number]; i: number }) {
  const frame = useFrame(); const box = useGrown(nft.id); if (!frame) return null; const u = frame.unit; const phone = frame.phone; const tip = tipOf(nft); const at = place(frame, 'tc', x, 0, s); const top = at.top as number;
  return <li ref={box as React.RefObject<HTMLLIElement | null>} className="hangs" style={{ ...at, top: 0, height: top + (y + s) * u, '--late': `${0.12 + i * 0.09}s`, '--i': i } as CSSProperties}><i className="thread" style={{ left: `${tip[0] * 100}%`, top: -frame.height * 2, height: frame.height * 2 + top + (y + s * tip[1]) * u }} /><Press className="hangs-picture" data-picture={nft.id} style={{ left: 0, top: top + y * u, width: s * u, height: s * u }} onClick={() => go({ at: 'nft', id: nft.id })}><Picture nft={nft} /><span className="put say is-middle" style={{ left: '50%', top: (s + 12) * u, fontSize: letters(frame, phone ? 38 : 32) }}>{nft.title}</span></Press></li>;
}
/** The one that is near. */
function Near({ nft, x, y, s }: { nft: Nft; x: number; y: number; s: number }) {
  const frame = useFrame(); const box = useGrown(nft.id); if (!frame) return null; const u = frame.unit; const at = place(frame, frame.phone ? 'tc' : 'mc', x, y, s, s); const top = at.top as number; const tip = tipOf(nft);
  return <div ref={box as React.RefObject<HTMLDivElement | null>} className="hangs is-near" style={{ left: at.left, top: 0, width: s * u, height: top + s * u }}><i className="thread" style={{ left: `${tip[0] * 100}%`, top: -frame.height * 2, height: frame.height * 2 + top + s * tip[1] * u }} /><span data-picture={nft.id} className="hangs-picture put" style={{ left: 0, top, width: s * u, height: s * u }}><Picture nft={nft} /></span></div>;
}
export function NftsSheet({ owner }: { owner: string | null }) {
  const frame = useFrame(); const phone = frame?.phone ?? false; const long_ = !frame || phone ? 1 : Math.min(1, (frame.rows - 4) / 32); const spots = useMemo(() => (phone ? PHONE : WIDE.map((one) => { const y = Math.round(one.y * long_); return { ...one, y, holes: [[one.holes[0][0], 0, one.holes[0][2], Math.ceil((y + one.s + 58) / 60)] as Hole] }; })), [phone, long_]); const found = useAsk(`nfts ${owner ?? ''}`, (source) => source.nfts({ owner: owner ?? undefined })); const list = (found.value?.list ?? []).filter((one) => one.kind !== 'goods').slice(0, spots.length); useEmpty('ground', 'rise', 'tc', [[0, 0]]); const { t } = useWords();
  useHoles('nfts', list.length ? [['tc', list.flatMap((_, i) => spots[i].holes)]] : null, (c, r) => r * 0.022 + ((c * 37) % 11) * 0.006); useLight('nfts', phone ? { hold: 'tc', x: 540, y: 1000, rx: 800, ry: 900 } : { hold: 'tc', x: 1920, y: 840, rx: 1600, ry: 1200 }); const none = found.value !== undefined && !list.length; useEffect(() => { if (none) stage.mood('sad'); return () => { if (none) stage.mood('calm'); }; }, [none]); if (!frame) return null;
  return <><ul className="hanging" aria-label="NFT">{list.map((nft, i) => <Hanging key={nft.id} nft={nft} spot={spots[i]} i={i} />)}</ul><span className="hush" role="status">{none ? t('nothing') : ''}</span></>;
}

/** The cubes it takes when it is near: they follow its outline. */
const ISLE: readonly Hole[] = [[21, 8, 4, 1], [21, 9, 4, 1], [20, 10, 6, 1], [19, 11, 8, 1], [18, 12, 10, 1], [17, 13, 12, 1], [16, 14, 14, 1], [15, 15, 16, 1], [14, 16, 18, 1], [13, 17, 20, 1], [13, 18, 20, 1], [14, 19, 18, 1], [15, 20, 16, 1], [16, 21, 14, 1], [17, 22, 12, 1], [18, 23, 10, 1], [19, 24, 8, 1], [20, 25, 6, 1], [21, 26, 4, 1], [21, 27, 4, 1]];
export function NftSheet({ id }: { id: string }) {
  const frame = useFrame(); const { t } = useWords(); const phone = frame?.phone ?? false; const found = useAsk(`way ${id}`, (source) => source.way(id)); const way = found.value; useEmpty('ground', 'rise', 'tc', [[0, 0]]); useEffect(() => { if (way) learn(way.who); if (way === null) back(); }, [way]); const steps = way ? (way.steps.length > (phone ? 3 : 4) ? [way.steps[0], ...way.steps.slice(phone ? -2 : -3)] : way.steps) : []; const last = steps.length - 1; const down = phone ? 0 : downOf(frame, 9, 28); const y0 = 720 + down * 60; const gap = steps.length > 3 ? 200 : 240;
  useHoles('nft', way ? (phone ? [['tc', [[3, 0, 11, 16], [1, 17, 14, 5]]]] : [['mc', [...ISLE.map(([c, r, w, h]): Hole => [c, r + down, w, h]), [37, 9 + down, 11, 2], ...steps.map((_, i): Hole => [37, Math.round((y0 + i * gap) / 60), i === last ? 11 : 9, i === last ? 3 : 2]), ...steps.slice(1).map((__, i): Hole => [37, Math.round((y0 + i * gap) / 60) + 2, 2, Math.max(1, gap / 60 - 2)])]]]) : null, (c, r, f) => (Math.abs(c - f.columns / 2 + 9) + Math.abs(r - f.mid)) * 0.014); useLight('nft', phone ? { hold: 'tc', x: 540, y: 700, rx: 800, ry: 900, glow: 0.14 } : { hold: 'mc', x: 1380, y: 1080, rx: 1600, ry: 1200, glow: 0.14 }); if (!frame || !way) return null; const u = frame.unit;
  const [x, y, s] = phone ? [144, 288, 792] : [825, 553 + down * 60, 1110]; const who = (address: string) => way.who.find((one) => one.address === address) ?? { address, name: null };
  return <><Near nft={way.nft} x={x} y={y} s={s} />
    <Say hold={phone ? 'tc' : 'mc'} x={phone ? 48 : 2220} y={phone ? 1236 : 554 + down * 60} size={phone ? 84 : 72} bold className="comes" style={{ '--late': '.36s' } as CSSProperties}>{way.nft.title}</Say>
    <ol className="hands" aria-label={t('hands')}>{phone ? <li aria-hidden="true"><i className="put thread is-across fades" style={{ ...place(frame, 'tc', 108, 1452), width: Math.max(0, steps.length - 1) * 334 * u, '--late': '.6s' } as CSSProperties} /></li> : <li aria-hidden="true"><i className="put thread fades" style={{ ...place(frame, 'mc', 2280, y0 + 60), height: Math.max(0, steps.length - 1) * gap * u, '--late': '.6s' } as CSSProperties} /></li>}
      {steps.map((step, i) => { const one = who(step.to); const now = i === last; const size = phone ? (now ? 162 : 108) : now ? 180 : 120; const px = phone ? 54 + i * (steps.length > 2 ? 324 : 480) - (now ? 7 : 0) : 2220; const py = phone ? (now ? 1371 : 1398) : y0 + i * gap; return <li key={step.hash}><Press hold={phone ? 'tc' : 'mc'} x={px} y={py} w={phone ? size : now ? 640 : 520} h={size} className="comes" style={{ '--late': `${0.44 + i * 0.08}s` } as CSSProperties} aria-label={nameOf(one)} onClick={() => go({ at: 'wallet', who: one.name ?? one.address, part: 'all' })}><span className="hand-who" style={{ width: size * u, height: size * u }}><Who cube={one} className="fills" /></span><span className={`put say${now ? ' is-bold' : ' tone-2'}${phone ? ' is-middle' : ''}`} style={phone ? { left: '50%', top: (now ? 178 : 124) * u, fontSize: letters(frame, now ? 46 : 38) } : { left: (size + 36) * u, top: '50%', translate: '0 -50%', fontSize: letters(frame, now ? 52 : 40) }}>{nameOf(one, 5)}</span></Press></li>; })}</ol></>;
}
