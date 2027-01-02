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

/** A wallet that is kept goes to the key: a second one of it leaves the head, turns once on its way and is gone in the key. */
export function goesToKey(done: (x: number, y: number) => void) {
  const page = document.querySelector('.page'); const head = document.querySelector<HTMLElement>(`${OPEN}.head`); const key = document.querySelector<HTMLElement>('.lock'); if (!page || !head || !key || calm()) return; const from = spotOf(head); const to = spotOf(key); const [x, y] = [to.left + to.width / 2, to.top + to.height / 2];
  const copy = head.cloneNode(true) as HTMLElement; copy.removeAttribute('data-testid'); copy.setAttribute('aria-hidden', 'true'); puts(copy, from); copy.style.transformOrigin = '50% 50%'; page.append(copy);
  copy.querySelector('.head-body')?.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(540deg)' }], { duration: 950, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'both' });
  const way = copy.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.9 }, { transform: `translate(${x - from.left - from.width / 2}px, ${y - from.top - from.height / 2}px) scale(.16)`, opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
  void way.finished.then(() => { copy.remove(); const mark = key.querySelector<SVGElement>('.filled'); mark?.animate([{ rotate: '0deg', scale: 1 }, { rotate: '-10deg', scale: 1.14, offset: 0.24, easing: 'cubic-bezier(.34,1.45,.5,1)' }, { rotate: '0deg', scale: 1 }], { duration: 640, easing: 'cubic-bezier(.23,1,.32,1)' }); done(x, y); }, () => copy.remove());
}

/** A second one of the head goes to the middle of the page behind the ground, and what comes round there is the sparkle; or it comes back from there and lies down on the first. */
export function turnsOver(head: HTMLElement, middle: string, away: boolean, long: number) {
  const copy = head.cloneNode(true) as HTMLElement; copy.removeAttribute('data-testid'); copy.setAttribute('aria-hidden', 'true'); copy.classList.add('is-through'); const front = copy.querySelector('.head-side:not(.is-back)'); if (front) front.className = 'head-side is-sparkle-stone'; copy.style.pointerEvents = 'none'; copy.style.zIndex = '1'; head.after(copy); const timing = { duration: long, fill: 'both' } as const;
  copy.querySelector('.head-body')?.animate(away ? [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(360deg)' }] : [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], { ...timing, easing: 'cubic-bezier(.45,0,.3,1)' });
  const way = copy.animate(away ? [{ transform: 'none' }, { transform: middle }] : [{ transform: middle }, { transform: 'none' }], { ...timing, easing: 'cubic-bezier(.5,0,.2,1)' }); void way.finished.then(() => copy.remove(), () => copy.remove());
}
