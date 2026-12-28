/**
 * How the page looks: the same three cubes and the same ring as in Garden 1.2
 * (budlum.com, src/look/look.ts). Beside white and black there is one colour,
 * taken from the brand's ring, and each of the three may be the ground or what
 * is written on it. The two are never the same: what one touches goes on to
 * the next that is free, and the other stays as it is wherever it can.
 *
 * It is said on the root of the document, and look.css makes every colour of
 * it. What is chosen stays in the browser, and the page begins with it the
 * next time (public/look.js). It is written the way Garden writes it, so that
 * it travels in the address from one to the other.
 */
import { useSyncExternalStore } from 'react';
import { calm } from '../own/paint.ts';

export type Ground = 'light' | 'dark' | 'colored';
/** In the order they follow one another: white, black, the colour. */
export const GROUNDS = ['light', 'dark', 'colored'] as const satisfies readonly Ground[];
/** The brand's own green on its ring, and the two that have no place there. */
export const GREEN = 96; export const WHITE = '#fbfcfa'; export const BLACK = '#060705';
export type Look = { ground: Ground; /** What is written. */ ink: Ground; hue: number };
/** The ring is turned in steps: thirty colours, and the brand's own green is one of them. */
export const STEP = 12;
export const snap = (hue: number) => (((Math.round(hue / STEP) * STEP) % 360) + 360) % 360;
/** A colour of the ring: all of them are as strong and as light as the green. */
export function ring(hue: number): string { const a = 0.186 * 0.39; const part = (n: number) => { const k = (n + hue / 30) % 12; return Math.round(255 * (0.61 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${part(0)}${part(8)}${part(4)}`; }

const after = (one: Ground): Ground => GROUNDS[(GROUNDS.indexOf(one) + 1) % GROUNDS.length];
/** What is written with on a ground when nobody has said otherwise. */
export const OWN: Readonly<Record<Ground, Ground>> = { light: 'dark', dark: 'light', colored: 'dark' };
/** The first cube: the ground goes on, and is written on as it is by itself. Whoever chose another writing keeps it for as long as it can be read. */
export function turnGround(look: Look): Look { const ground = after(look.ground); return { ...look, ground, ink: look.ink === OWN[look.ground] || look.ink === ground ? OWN[ground] : look.ink }; }
/** The second cube: the writing goes on, past the colour it stands on. */
export function turnInk(look: Look): Look { const next = after(look.ink); return { ...look, ink: next === look.ground ? after(next) : next }; }

const LETTER: Readonly<Record<Ground, string>> = { light: 'w', dark: 'k', colored: 'c' };
/** `light-276`, `dark` for the green one, and `-c` at its end where the writing has the colour. */
export function readLook(word: string | null | undefined): Look | null {
  const found = /^(light|dark|colored)(?:-(\d{1,3}))?(?:-([wkc]))?$/.exec(word ?? ''); const hue = Number(found?.[2] ?? GREEN); if (!found || hue >= 360) return null;
  const ground = found[1] as Ground; const ink = GROUNDS.find((one) => LETTER[one] === found[3]) ?? OWN[ground]; return { ground, ink: ink === ground ? OWN[ground] : ink, hue };
}
export const writeLook = ({ ground, ink, hue }: Look) => `${ground}${hue === GREEN ? '' : `-${hue}`}${ink === OWN[ground] ? '' : `-${LETTER[ink]}`}`;

const FIRST: Look = { ground: 'dark', ink: 'light', hue: GREEN }; let look = FIRST; /** What is seen, which is a moment later. */ let worn = FIRST; const watchers = new Set<() => void>();
/** Whatever has the colours of the ground painted into it puts on the new ones before the page is seen again. */
const dressers = new Set<() => Promise<unknown> | undefined>(); export const onWear = (one: () => Promise<unknown> | undefined) => { dressers.add(one); return () => { dressers.delete(one); }; };
/** Told that the ground changes: whoever has eyes blinks. */
let blinks: () => void = () => undefined; export const onChange = (one: () => void) => { blinks = one; return () => { blinks = () => undefined; }; };
/** The hue goes the short way round the ring, also over its end: there it counts on. */ let turned = GREEN;
function wear({ ground, ink, hue }: Look): Promise<unknown> {
  worn = look; const root = document.documentElement; root.dataset.ground = ground; root.dataset.ink = ink; turned += ((((hue - turned) % 360) + 540) % 360) - 180; if (turned === GREEN) root.style.removeProperty('--hue'); else root.style.setProperty('--hue', String(turned)); root.toggleAttribute('data-hued', hue !== GREEN);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ground === 'dark' ? BLACK : ground === 'light' ? WHITE : ring(hue)); watchers.forEach((watch) => watch()); return Promise.all([...dressers].map((one) => one()));
}
if (typeof window !== 'undefined') { let kept: string | null = null; try { kept = window.localStorage.getItem('budlum.look'); } catch { /* Nothing is kept there. */ } look = readLook(new URLSearchParams(window.location.search).get('look')) ?? readLook(kept) ?? FIRST; worn = look; }

/** Put a look on, and keep it for the next time. From one ground, or one writing, to the next the page goes over; the ring turns it as one turns it. */
export function putOn(next: Partial<Look>) {
  const before = look; look = { ...look, ...next }; try { window.localStorage.setItem('budlum.look', writeLook(look)); } catch { /* It is only not remembered. */ }
  // What the address asked for counts only until somebody chooses.
  const address = new URL(window.location.href); if (address.searchParams.has('look')) { address.searchParams.set('look', writeLook(look)); window.history.replaceState(window.history.state, '', address); }
  const same = before.ground === look.ground && before.ink === look.ink; if (same || !navigator.userActivation?.isActive || !('startViewTransition' in document) || calm()) { void wear(look); return; }
  blinks(); const goes = document.startViewTransition(() => wear(look)); for (const end of [goes.ready, goes.updateCallbackDone, goes.finished]) end.catch(() => undefined);
}
/** An address of Garden that opens in the colours of this page. */
export function sameLook(address: string): string { const url = new URL(address); if (/(^|\.)budlum\.(com|xyz)$/.test(url.hostname)) url.searchParams.set('look', writeLook(look)); return url.href; }
export function useLook(): Look { return useSyncExternalStore((watch) => { watchers.add(watch); return () => { watchers.delete(watch); }; }, () => worn, () => FIRST); }
