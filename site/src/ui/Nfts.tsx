/**
 * Pictures come down on their threads, and the cubes make way for them from
 * above. The one that is pressed comes to the front, and beside it hang the
 * hands it went through.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Nft } from '../../../shared/types.ts';
import { learn } from '../net/known.ts';
import { useAsk, useNetwork, usePages } from '../net/network.ts';
import { calm } from '../own/paint.ts';
import { nameOf, pictureOf, tipOf } from '../pictures.ts';
import { back, go } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { pointOf, type Hole } from '../world/frame.ts';
import { downOf, letters, place, Press, Rolls, Say, useEmpty, useFrame, useHoles, useLeaving, useLight, Who } from './bits.tsx';

/** Where each hangs: x, y, how large, and the cubes it takes. The first is the largest, in the middle. */
const WIDE: readonly { x: number; y: number; s: number; holes: readonly Hole[] }[] = [{ x: 1614, y: 478, s: 665, holes: [[27, 0, 11, 20]] }, { x: 413, y: 538, s: 483, holes: [[7, 0, 8, 18]] }, { x: 2699, y: 840, s: 420, holes: [[45, 0, 7, 22]] }, { x: 1013, y: 1199, s: 362, holes: [[17, 0, 6, 27]] }, { x: 3240, y: 540, s: 320, holes: [[54, 0, 6, 15]] }];
const PHONE: typeof WIDE = [{ x: 415, y: 931, s: 514, holes: [[6, 0, 7, 21]] }, { x: 256, y: 358, s: 291, holes: [[3, 0, 5, 10]] }, { x: 757, y: 576, s: 288, holes: [[11, 0, 4, 13]] }, { x: 45, y: 935, s: 218, holes: [[1, 0, 3, 17]] }];
export function Picture({ nft }: { nft: Pick<Nft, 'title'> }) { const { source } = useNetwork(); const picture = pictureOf(nft, source?.example ?? false); return picture ? <i className="picture" style={{ backgroundImage: `url(${picture})` }} aria-hidden="true" /> : <i className="picture is-plain"><i className="who is-cube" /></i>; }

/**
 * The same picture on the page that goes away: this one grows out of it, or
 * goes back into its place among the others. There is never a second one.
 */
function useGrown(id: string, /** How far the row it hangs in was moved. */ moved = 0) {
  const box = useRef<HTMLElement | null>(null); const leaving = useLeaving();
  useLayoutEffect(() => {
    const one = box.current; const own = one?.querySelector<HTMLElement>('[data-picture]'); if (!one || !own || leaving) return; one.style.visibility = ''; if (calm()) return; const old = [...document.querySelectorAll<HTMLElement>('[data-leaves] [data-picture]')].find((had) => had.dataset.picture === id); if (!old) return;
    const { left, top, width } = old.getBoundingClientRect(); const k = width / own.offsetWidth; const origin = one.offsetWidth * 0.505; const went = old.closest<HTMLElement>('.hangs, .goods') ?? old; went.style.visibility = 'hidden'; one.classList.add('is-moved');
    const move = one.animate([{ transform: `translate(${left - one.offsetLeft + moved - origin * (1 - k)}px, ${top - own.offsetTop * k}px) scale(${k})` }, { transform: 'none' }], { duration: 680, easing: 'cubic-bezier(.5,0,.1,1)' }); return () => { if (move.playState === 'running') move.finish(); went.style.visibility = ''; };
  }, [id, leaving]); return box;
}
/** Whoever passes it sets it swinging, away from where they came, and it comes to rest again. */
function swing(one: HTMLElement | null, from: number) {
  if (!one || calm() || one.getAnimations().some((had) => had.playState === 'running')) return; const { left, width } = one.getBoundingClientRect(); const d = from < left + width / 2 ? -1 : 1; one.animate([0, 1.1, -0.8, 0.45, -0.2, 0].map((turn, i) => ({ rotate: `${turn * d}deg`, offset: [0, 0.14, 0.36, 0.58, 0.8, 1][i], easing: 'cubic-bezier(.37,0,.63,1)' })), 3000);
}
/** Whether there is a picture of it. Where there is none its cube hangs there: it is as wide as the place it has, but for one cube on either side. */
const usePlain = () => { const { source } = useNetwork(); return (nft: Pick<Nft, 'title'>) => pictureOf(nft, source?.example ?? false) === null; };
const MIDDLE = [0.5, 0] as const;
/** One picture on its thread, with its name under it. */
function Hanging({ nft, spot, i, moved }: { nft: Nft; spot: (typeof WIDE)[number]; i: number; moved: number }) {
  const frame = useFrame(); const plain = usePlain()(nft); const box = useGrown(nft.id, moved); if (!frame) return null; const u = frame.unit; const phone = frame.phone; const tip = plain ? MIDDLE : tipOf(nft); const side = phone ? 72 : 60; const wide = ((spot.holes[0][2] ?? 1) - (phone ? 1 : 2)) * side; const { x, y, s } = plain ? { x: spot.x + (spot.s - wide) / 2, y: spot.y + spot.s - wide, s: wide } : spot; const at = place(frame, 'tc', x, 0, s); const top = at.top as number;
  return <li ref={box as React.RefObject<HTMLLIElement | null>} className="hangs" style={{ ...at, top: 0, height: top + (y + s) * u, '--late': `${0.12 + i * 0.09}s`, '--i': i } as CSSProperties}><i className="thread" style={{ left: `${tip[0] * 100}%`, top: -frame.height * 2, height: frame.height * 2 + top + (y + s * tip[1]) * u }} /><Press className="hangs-picture" data-picture={nft.id} style={{ left: 0, top: top + y * u, width: s * u, height: s * u }} onPointerEnter={(event) => { if (event.pointerType !== 'touch') swing(box.current, event.clientX); }} onClick={() => go({ at: 'nft', id: nft.id })}><Picture nft={nft} /><span className="put say is-middle" style={{ left: '50%', top: (s + 12) * u, fontSize: letters(frame, phone ? 38 : 32) }}>{nft.title}</span></Press></li>;
}
/** The one that is near. */
function Near({ nft, x, y, s, tip }: { nft: Nft; x: number; y: number; s: number; tip: readonly [number, number] }) {
  const frame = useFrame(); const box = useGrown(nft.id); if (!frame) return null; const u = frame.unit; const at = place(frame, frame.phone ? 'tc' : 'mc', x, y, s, s); const top = at.top as number;
  return <div ref={box as React.RefObject<HTMLDivElement | null>} className="hangs is-near" style={{ left: at.left, top: 0, width: s * u, height: top + s * u }}><i className="thread" style={{ left: `${tip[0] * 100}%`, top: -frame.height * 2, height: frame.height * 2 + top + s * tip[1] * u }} /><span data-picture={nft.id} className="hangs-picture put" style={{ left: 0, top, width: s * u, height: s * u }}><Picture nft={nft} /></span></div>;
}
/** Where one was in a row of them: whoever comes back from one of them is there again. */
const WAS = new Map<string, number>();
export function NftsSheet({ owner }: { owner: string | null }) {
  const frame = useFrame(); const phone = frame?.phone ?? false; const long_ = !frame || phone ? 1 : Math.min(1, (frame.rows - 4) / 32); const every = useMemo(() => (phone ? PHONE : WIDE.map((one) => { const y = Math.round(one.y * long_); return { ...one, y, holes: [[one.holes[0][0], 0, one.holes[0][2], Math.ceil((y + one.s + 58) / 60)] as Hole] }; })), [phone, long_]); const found = usePages(`nfts ${owner ?? ''}`, (source, before) => source.nfts({ owner: owner ?? undefined, before }), (one) => one.id); const list = (found.value ?? []).filter((one) => one.kind !== 'goods'); const none = found.value !== undefined && !list.length && !found.next;
  /** They hang in groups, one beside the other; the tip of the next one is seen at the edge. A narrower page has one less in each. */
  const columns = frame?.columns ?? 64; const spots = !phone && columns < 64 && list.length > every.length ? every.slice(0, 4) : every; const apart = phone ? 13 : Math.min(54, Math.max(45, columns - 10)); const groups = Math.max(1, Math.ceil(list.length / spots.length)); const [at, setAt] = useState(() => WAS.get(owner ?? '') ?? 0); const here = Math.min(at, groups - 1); const { next } = found; const some = list.length > 0; useEffect(() => { if (some) WAS.set(owner ?? '', here); if (here === groups - 1) next?.(); }, [here, groups, owner, some, found.busy, next === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const seen = list.map((_, i) => { const { holes, ...spot } = spots[i % spots.length]; const by = (Math.floor(i / spots.length) - here) * apart; return { spot: { ...spot, holes, x: spot.x + Math.floor(i / spots.length) * apart * (phone ? 72 : 60) }, holes: holes.map(([c, r, w, h]): Hole => [c + by, r, w, h]).filter(([c, , w = 1]) => c + w > (phone ? 0 : -8) && c < (phone ? 16 : 72)) }; }); useEmpty('ground', 'rise', 'tc', [[0, 0]], !none); const { t } = useWords();
  useHoles('nfts', list.length ? [['tc', seen.flatMap(({ holes }) => holes)]] : null, (c, r) => r * 0.022 + ((c * 37) % 11) * 0.006); useLight('nfts', phone ? { hold: 'tc', x: 540, y: 1000, rx: 800, ry: 900 } : { hold: 'tc', x: 1920, y: 840, rx: 1600, ry: 1200 }); const leaving = useLeaving(); useEffect(() => { if (!none || leaving) return; stage.mood('sad'); return () => stage.mood('calm'); }, [none, leaving]); if (!frame) return null;
  const step = apart * frame.cell; return <>{some && <Rolls way="x" step={step} stops={groups} start={here} onAt={setAt}><ul className="hanging" aria-label="NFT">{list.map((nft, i) => <Hanging key={nft.id} nft={nft} spot={seen[i].spot} i={i % spots.length} moved={here * step} />)}</ul></Rolls>}<span className="hush" role="status">{none ? t('nothing') : ''}</span></>;
}

/** The cubes it takes when it is near: they follow its outline, one cube away from it, down to the end of the vine. */
const ISLE: { wide: readonly Hole[]; phone: readonly Hole[] } = {
  wide: [[21, 8, 4, 1], [20, 9, 7, 1], [20, 10, 7, 1], [19, 11, 8, 1], [18, 12, 10, 1], [17, 13, 11, 1], [16, 14, 13, 1], [13, 15, 17, 1], [13, 16, 20, 1], [13, 17, 20, 1], [14, 18, 19, 1], [16, 19, 15, 1], [16, 20, 13, 1], [17, 21, 10, 1], [17, 22, 9, 1], [17, 23, 9, 1], [17, 24, 8, 1], [18, 25, 6, 1], [19, 26, 5, 1], [19, 27, 3, 1], [19, 28, 3, 1]],
  phone: [[6, 3, 4, 1], [6, 4, 5, 1], [5, 5, 6, 1], [4, 6, 8, 1], [2, 7, 11, 1], [1, 8, 14, 1], [2, 9, 13, 1], [3, 10, 10, 1], [4, 11, 7, 1], [4, 12, 6, 1], [4, 13, 5, 1], [5, 14, 4, 1], [5, 15, 3, 1]],
};
/** And those of a cube. */
const SQUARE: typeof ISLE = { wide: [[17, 10, 12, 12]], phone: [[3, 5, 10, 10]] };
export function NftSheet({ id }: { id: string }) {
  const frame = useFrame(); const { t } = useWords(); const phone = frame?.phone ?? false; const found = useAsk(`way ${id}`, (source) => source.way(id)); const way = found.value; useEmpty('ground', 'rise', 'tc', [[0, 0]]); const leaving = useLeaving(); useEffect(() => { if (way) learn(way.who); if (way === null && !leaving) back(); }, [way, leaving]); const plain = usePlain(); const isle = way && plain(way.nft) ? SQUARE : ISLE; const steps = way?.steps ?? []; const last = steps.length - 1;
  /** So many hands have room; one begins with whoever has it now. */
  const room = phone ? 3 : 4; const stops = Math.max(1, steps.length - room + 1); const [stop, setStop] = useState<number | null>(null); const first = Math.min(stop ?? stops, stops - 1); const shown = steps.map((_, i) => i).slice(first, first + room); const down = phone ? 0 : downOf(frame, 9, 28); const y0 = 720 + down * 60; const apart = steps.length > 2 ? 324 : 480; const gap = 240;
  useHoles('nft', way ? (phone ? [['tc', [...isle.phone, [1, 17, 14, 5]]]] : [['mc', [...isle.wide.map(([c, r, w, h]): Hole => [c, r + down, w, h]), [37, 9 + down, 11, 2], ...shown.map((i): Hole => [37, (y0 + (i - first) * gap) / 60, i === last ? 11 : 9, i === last ? 3 : 2]), ...shown.filter((i) => i < last && i - first < room - 1).map((i): Hole => [37, (y0 + (i - first) * gap) / 60 + 2, 2, 2])]]]) : null, (c, r, f) => (Math.abs(c - f.columns / 2 + 9) + Math.abs(r - f.mid)) * 0.014); useLight('nft', phone ? { hold: 'tc', x: 540, y: 700, rx: 800, ry: 900, glow: 0.14 } : { hold: 'mc', x: 1380, y: 1080, rx: 1600, ry: 1200, glow: 0.14 }); if (!frame || !way) return null; const u = frame.unit;
  const [x, y, s] = plain(way.nft) ? (phone ? [252, 432, 576] : [1080, 660 + down * 60, 600]) : phone ? [144, 288, 792] : [825, 553 + down * 60, 1110]; const at = pointOf(frame, phone ? 'tc' : 'mc', phone ? 0 : 2160, phone ? 1332 : y0 - 60); const step = (phone ? apart : gap) * u; const who = (address: string) => way.who.find((one) => one.address === address) ?? { address, name: null };
  return <><Near nft={way.nft} x={x} y={y} s={s} tip={plain(way.nft) ? MIDDLE : tipOf(way.nft)} />
    <Say hold={phone ? 'tc' : 'mc'} x={phone ? 48 : 2220} y={phone ? 1236 : 554 + down * 60} size={phone ? 84 : 72} bold className="comes" style={{ '--late': '.36s' } as CSSProperties}>{way.nft.title}</Say>
    <Rolls way={phone ? 'x' : 'y'} step={step} stops={stops} start={stops - 1} clip={phone ? [at[1], 0, frame.height - at[1] - 256 * u, 0] : [at[1], 0, frame.height - at[1] - 1020 * u, at[0]]} onAt={setStop}><ol className="hands" aria-label={t('hands')}>{phone ? <li aria-hidden="true"><i className="put thread is-across fades" style={{ ...place(frame, 'tc', 108, 1434), width: Math.max(0, steps.length - 1) * apart * u, '--late': '.6s' } as CSSProperties} /></li> : <li aria-hidden="true"><i className="put thread fades" style={{ ...place(frame, 'mc', 2280, y0 + 60), height: Math.max(0, steps.length - 1) * gap * u, '--late': '.6s' } as CSSProperties} /></li>}
      {steps.map((step, i) => { const one = who(step.to); const now = i === last; const size = phone ? (now ? 162 : 108) : now ? 180 : 120; const px = phone ? 54 + i * apart - (now ? 7 : 0) : 2220; const py = phone ? (now ? 1353 : 1380) : y0 + i * gap; return <li key={step.hash}><Press hold={phone ? 'tc' : 'mc'} x={px} y={py} w={phone ? size : now ? 640 : 520} h={size} className="comes" style={{ '--late': `${0.44 + Math.max(0, i - stops + 1) * 0.08}s` } as CSSProperties} aria-label={nameOf(one)} onClick={() => go({ at: 'wallet', who: one.name ?? one.address, part: 'all' })}><span className="hand-who" style={{ width: size * u, height: size * u }}><Who cube={one} className="fills" /></span><span className={`put say${now ? ' is-bold' : ' tone-2'}${phone ? ' is-middle' : ''}`} style={phone ? { left: '50%', top: (now ? 178 : 124) * u, fontSize: letters(frame, now ? 46 : 38) } : { left: (size + 36) * u, top: '50%', translate: '0 -50%', fontSize: letters(frame, now ? 52 : 40) }}>{nameOf(one, 5)}</span></Press></li>; })}</ol></Rolls></>;
}
