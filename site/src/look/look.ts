/**
 * The ground the page stands on: black, white or the colour, and for the
 * colour a hue from the brand's ring. It is said on the root of the document,
 * and look.css makes every colour of it. What is chosen stays in the browser,
 * and the page begins with it the next time (public/look.js).
 */
import { useSyncExternalStore } from 'react';
import { calm } from '../own/paint.ts';

export type Ground = 'dark' | 'colored' | 'light';
/** In the order his three cubes lie in: black, green, white. */
export const GROUNDS = ['dark', 'colored', 'light'] as const satisfies readonly Ground[];
/** The brand's own green on its ring. */
export const GREEN = 96; export const WHITE = '#fbfcfa'; export const BLACK = '#060705';
export type Look = { ground: Ground; hue: number };
/** The ring is turned in steps: thirty colours, and the brand's own green is one of them. */
export const STEP = 12;
export const snap = (hue: number) => (((Math.round(hue / STEP) * STEP) % 360) + 360) % 360;
/** A colour of the ring: all of them are as strong and as light as the green. */
export function ring(hue: number): string { const a = 0.186 * 0.39; const part = (n: number) => { const k = (n + hue / 30) % 12; return Math.round(255 * (0.61 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${part(0)}${part(8)}${part(4)}`; }

/** `light`, `dark`, `colored-276`. What the page wrote before had a letter at its end: it is read past. */
export function readLook(word: string | null | undefined): Look | null { const found = /^(light|dark|colored)(?:-(\d{1,3}))?(?:-[wkc])?$/.exec(word ?? ''); const hue = Number(found?.[2] ?? GREEN); return found && hue < 360 ? { ground: found[1] as Ground, hue } : null; }
export const writeLook = ({ ground, hue }: Look) => `${ground}${hue === GREEN ? '' : `-${hue}`}`;

const FIRST: Look = { ground: 'dark', hue: GREEN }; let look = FIRST; const watchers = new Set<() => void>();
function wear({ ground, hue }: Look) {
  const root = document.documentElement; root.dataset.ground = ground; if (ground !== 'colored' || hue === GREEN) root.style.removeProperty('--hue'); else root.style.setProperty('--hue', String(hue));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ground === 'dark' ? BLACK : ground === 'light' ? WHITE : ring(hue)); watchers.forEach((watch) => watch());
}
if (typeof window !== 'undefined') { let kept: string | null = null; try { kept = window.localStorage.getItem('budlum.look'); } catch { /* Nothing is kept there. */ } look = readLook(new URLSearchParams(window.location.search).get('look')) ?? readLook(kept) ?? FIRST; }

/** Put a look on, and keep it for the next time. From one ground to the next the page goes over; the ring turns it as one turns it. */
export function putOn(next: Partial<Look>) {
  const before = look; look = { ...look, ...next }; try { window.localStorage.setItem('budlum.look', writeLook(look)); } catch { /* It is only not remembered. */ }
  if (before.ground !== look.ground && navigator.userActivation?.isActive && 'startViewTransition' in document && !calm()) { const goes = document.startViewTransition(() => wear(look)); for (const end of [goes.ready, goes.updateCallbackDone, goes.finished]) end.catch(() => undefined); } else wear(look);
}
export function useLook(): Look { return useSyncExternalStore((watch) => { watchers.add(watch); return () => { watchers.delete(watch); }; }, () => look, () => FIRST); }
