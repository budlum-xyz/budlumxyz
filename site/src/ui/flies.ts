/**
 * What is on one page and on the next is the same thing: it goes there. Here
 * is kept where it stood last, so that it can begin there and end in its new
 * place. Whoever wants less motion finds everything where it belongs.
 */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { calm } from '../own/paint.ts';
import { onLeave } from '../store.ts';

/** Something heavy: it begins slowly and settles for a long time. */
const WAY = 'cubic-bezier(.5,0,.1,1)';
export type Spot = { left: number; top: number; width: number; height: number };
const every = (which: string) => [...document.querySelectorAll<HTMLElement>(which)]; /** What is open, not what is on its way out. */ const OPEN = '.sheet:not([data-leaves]) ';
const spotOf = (one: Element): Spot => { const { left, top, width, height } = one.getBoundingClientRect(); return { left, top, width, height }; };

const puts = (one: HTMLElement, { left, top, width, height }: Spot) => Object.assign(one.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, pointerEvents: 'none' });
let last: { spot: Spot; at: number } | null = null;
/** Something was pressed: the sign on it, or else all of it, is where the next thing comes from. */
export function pressed(target: EventTarget | null) { const one = target instanceof Element ? target.closest('button, a, [role="option"]') : null; if (!one) return; last = { spot: spotOf(one.querySelector('.token, .found-picture, .who') ?? one), at: performance.now() }; }
/** Where that was, if it was only just now. */
export const lately = (): Spot | null => (last && performance.now() - last.at < 1500 ? last.spot : null);

/** Something goes from where it stood to where it is. */
export function comesFrom(one: HTMLElement, from: Spot, { long = 620, wait = 0 }: { long?: number; wait?: number } = {}) {
  if (calm()) return; const to = spotOf(one); if (!to.width || !to.height || !from.width) return; const k = from.height / to.height; const said = getComputedStyle(one).transform; /** What stands in the middle of its place is moved there already. */ const { e, f } = said === 'none' ? { e: 0, f: 0 } : new DOMMatrix(said); one.style.transformOrigin = '0 0';
  one.animate([{ translate: `${from.left - to.left + e * (1 - k)}px ${from.top - to.top + f * (1 - k)}px`, scale: k }, { translate: '0 0', scale: 1 }], { duration: long, delay: wait, easing: WAY, fill: 'backwards' });
}

/**
 * Whatever is on a page and on the one after it, by what it is: a line of a
 * list and the page it opens are made of the same things. `data-part` names
 * them. When one page goes, it is written down where each of them stood.
 */
let parts: { at: number; spots: ReadonlyMap<string, Spot> } = { at: -9999, spots: new Map() };
onLeave(() => { parts = { at: performance.now(), spots: new Map(every(`${OPEN}[data-part]`).map((one) => [one.dataset.part ?? '', spotOf(one)])) }; });
/** Where it stood, if that was only just now. */
export const partOf = (name: string): Spot | null => (!calm() && performance.now() - parts.at < 900 ? parts.spots.get(name) ?? null : null);
/** What has a name in this box goes from where it stood to where it is. `flown` says so before it is there: then it does not come once more. */
export function useParts<T extends HTMLElement>(of: string, /** So far the list it is in will be moved up right after. */ up = 0): { box: RefObject<T | null>; flown: boolean } {
  const box = useRef<T | null>(null); const [flown] = useState(() => partOf(of) !== null);
  useLayoutEffect(() => { for (const one of box.current?.querySelectorAll<HTMLElement>('[data-part]') ?? []) { const from = partOf(one.dataset.part ?? ''); if (from) comesFrom(one, up ? { ...from, top: from.top + up } : from); } }, []); /* eslint-disable-line react-hooks/exhaustive-deps */ return { box, flown };
}

/**
 * A menu is made of cubes, and so is the next one: each goes where it is
 * needed and turns on its way, and what comes round on its other side is what
 * stands there. `data-cube` says which they are. One that is a `place` has no
 * picture: there stands the flower of the market.
 */
type Turns = { spot: Spot; copy: HTMLElement | null; seen: number; /** How far it is turned already. */ turned: number };
const TURN = 700; const FLIES = '.page > [data-flies]'; const holderOf = (one: Element) => one.closest<HTMLElement>('.comes, .flown'); const seenOf = (one: Element) => Number(getComputedStyle(one).opacity); /** A cube that turns is narrower, but not lower. */ const squareOf = (one: Element): Spot => { const { left, top, width, height } = spotOf(one); return { left: left + (width - height) / 2, top, width: height, height }; }; const isPlace = (one: HTMLElement) => one.dataset.cube === 'place'; const turnedOf = (one: Element) => { const said = getComputedStyle(one).transform; if (said === 'none') return 0; const { m11, m13 } = new DOMMatrix(said); return Math.max(-88, Math.min(88, (Math.atan2(-m13, m11) * 180) / Math.PI)); };
let cubes: { at: number; all: readonly Turns[] } = { at: -9999, all: [] };
onLeave(() => {
  const flies = every(FLIES).filter((one) => one.dataset.flies !== 'joins' && seenOf(one) > 0.05).map((one): Turns => ({ spot: squareOf(one), copy: one.firstElementChild as HTMLElement | null, seen: seenOf(one), turned: turnedOf(one) }));
  const stand = every(`${OPEN}[data-cube]`).filter((one) => (isPlace(one) ? !flies.length : seenOf(one) > 0.05)).map((one): Turns => ({ spot: squareOf(one), copy: isPlace(one) ? null : one, seen: seenOf(one), turned: isPlace(one) ? 0 : turnedOf(one) })); cubes = { at: performance.now(), all: [...flies, ...stand].map((one) => ({ ...one, copy: (one.copy?.cloneNode(true) as HTMLElement | undefined) ?? null })) };
});
/** The cubes of the page before go to those of this one, as soon as it is `ready`. */
export function useTurns(leaving: boolean, ready = true) {
  useLayoutEffect(() => {
    if (leaving || !ready || calm()) return; const { at, all } = cubes; const page = document.querySelector('.page'); const here = every(`${OPEN}[data-cube]`); if (!page || !all.length || !here.length || performance.now() - at > 900) return; cubes = { at: -9999, all: [] };
    for (const one of every(FLIES)) one.remove(); /** What stood there is on its way; what comes does not come once more. */ const light = (one: HTMLElement, on: boolean) => { one.style.visibility = on ? '' : 'hidden'; const holder = holderOf(one); if (!holder) return; holder.style.boxShadow = on ? '' : 'none'; if (on) holder.classList.replace('comes', 'flown'); }; for (const one of every('.sheet[data-leaves] [data-cube]')) light(one, false); for (const one of here) light(one, true);
    const ends = here.map(squareOf); for (let i = 0; i < Math.max(all.length, here.length); i++) turnsInto(page, all[i % all.length], here[i % here.length], ends[i % here.length], i >= here.length);
    // Whoever goes to a page without cubes meanwhile does not see them go on.
    return () => { for (const one of every(FLIES)) void one.animate([{ opacity: 0 }], { duration: 180, fill: 'forwards' }).finished.then(() => one.remove(), () => undefined); };
  }, [leaving, ready]);
}
function turnsInto(page: Element, { spot, copy, seen, turned }: Turns, to: HTMLElement, end: Spot, /** There is one already: this one only goes into it. */ joins: boolean) {
  if (!end.height || !spot.height) return; const x = spot.left + spot.width / 2 - end.left - end.width / 2; const y = spot.top + spot.height / 2 - end.top - end.height / 2; /** It comes in its full size, whatever it does there. */ const k = spot.height / end.height * (Number.parseFloat(getComputedStyle(to).scale) || 1); const timing = { duration: TURN, easing: WAY } as const; const only = joins || isPlace(to); /** One turns away until it is seen from its edge, and from there on it is the other. */ const edge = (90 - turned) / (180 - turned);
  if (copy) {
    const box = document.createElement('span'); box.dataset.flies = joins ? 'joins' : ''; box.setAttribute('aria-hidden', 'true'); puts(box, spot); box.style.position = 'absolute'; const sign = copy.cloneNode(true) as HTMLElement; sign.removeAttribute('data-cube'); Object.assign(sign.style, { animation: 'none', visibility: '' }); box.append(sign); page.prepend(box); const deep = `perspective(${spot.height * 3.4}px)`;
    const way = box.animate([{ translate: '0 0', scale: 1, transform: `${deep} rotateY(${turned}deg)` }, { translate: `${-x}px ${-y}px`, scale: 1 / k, transform: `${deep} rotateY(${only ? 90 : 180}deg)` }], { ...timing, fill: 'both' }); box.animate(only ? [{ opacity: seen }, { opacity: 1, offset: 0.3 }, { opacity: 1 }] : [{ opacity: seen }, { opacity: 1, offset: edge * 0.6 }, { opacity: 1, offset: edge }, { opacity: 0, offset: edge }, { opacity: 0 }], { ...timing, fill: 'both' }); void way.finished.then(() => box.remove(), () => undefined);
  }
  if (only) return; to.style.transformOrigin = '50% 50%'; const deep = `perspective(${end.height * 3.4}px)`;
  const comes = [to.animate([{ translate: `${x}px ${y}px`, scale: k, transform: `${deep} rotateY(${copy ? turned - 180 : -90}deg)` }, { translate: '0 0', scale: 1, transform: `${deep} rotateY(0deg)` }], { ...timing, fill: 'both' }), to.animate(copy ? [{ opacity: 0 }, { opacity: 0, offset: edge }, { opacity: 1, offset: edge }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 1 }], { ...timing, fill: 'both' })]; void comes[0].finished.then(() => { /** From there on it is as it is there, small or dim. */ to.animate([{ scale: 1, opacity: 1, offset: 0 }], 300); for (const one of comes) one.cancel(); }, () => undefined);
  // What is written beside it waits until it is there.
  for (const said of holderOf(to)?.querySelectorAll('.say') ?? []) said.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }], timing);
}

/** A wallet that is kept goes to the key: a second one of it leaves the head, turns once on its way and is gone in the key. */
export function goesToKey(done: (x: number, y: number) => void) {
  const page = document.querySelector('.page'); const head = document.querySelector<HTMLElement>(`${OPEN}.head`); const key = document.querySelector<HTMLElement>('.lock'); if (!page || !head || !key || calm()) return; const from = spotOf(head); const to = spotOf(key); const [x, y] = [to.left + to.width * 0.24, to.top + to.height / 2];
  const copy = head.cloneNode(true) as HTMLElement; copy.removeAttribute('data-testid'); copy.setAttribute('aria-hidden', 'true'); puts(copy, from); copy.style.transformOrigin = '50% 50%'; page.append(copy);
  copy.querySelector('.head-body')?.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(540deg)' }], { duration: 950, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'both' });
  const way = copy.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.9 }, { transform: `translate(${x - from.left - from.width / 2}px, ${y - from.top - from.height / 2}px) scale(.16)`, opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
  void way.finished.then(() => { copy.remove(); const mark = key.querySelector<HTMLElement>('.mark'); mark?.animate([{ rotate: '0deg', scale: 1 }, { rotate: '-14deg', scale: 1.22, offset: 0.24, easing: 'cubic-bezier(.34,1.45,.5,1)' }, { rotate: '0deg', scale: 1 }], { duration: 640, easing: 'cubic-bezier(.23,1,.32,1)' }); done(x, y); }, () => copy.remove());
}
