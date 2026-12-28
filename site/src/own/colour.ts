/** The colours of look.css as they are going to be, for what is painted: a canvas cannot read a variable, and while one colour goes over into the next the page itself has one between them. */
import type { Colours } from './flower.ts';

let probe: HTMLSpanElement | null = null; const said = new Map<string, HTMLSpanElement>();
/** It wears what the root wears, but is there at once: one of it for all colours, so that they are worked out together. */
function worn(): HTMLSpanElement {
  if (!probe) { probe = document.createElement('span'); probe.hidden = true; probe.setAttribute('aria-hidden', 'true'); probe.style.transition = 'none'; } if (!probe.isConnected) document.body.append(probe); const { dataset, style } = document.documentElement; const hue = style.getPropertyValue('--hue') || '96'; if (probe.dataset.ground !== dataset.ground) probe.dataset.ground = dataset.ground; if (probe.dataset.ink !== dataset.ink) probe.dataset.ink = dataset.ink ?? ''; if (probe.style.getPropertyValue('--hue') !== hue) probe.style.setProperty('--hue', hue); return probe;
}
/** The colour the variable `name` has on this ground. */
export function colourOf(name: string): string { const all = worn(); let one = said.get(name); if (!one) { one = document.createElement('span'); one.style.color = `var(--${name})`; said.set(name, one); all.append(one); } return getComputedStyle(one).color; }
/** The same as a colour without its part of light, and that part. */
export function inkOf(name: string): readonly [colour: string, part: number] { const [r = 0, g = 0, b = 0, a = 1] = colourOf(name).match(/[\d.]+/g)?.map(Number) ?? []; return [`rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`, a]; }
const TINTS = ['white', 'green', 'purple', 'deep'] as const; const PARTS = ['petal', 'foot', 'line'] as const;
export function flowerColours(): Colours { return Object.fromEntries([...TINTS.flatMap((tint) => PARTS.map((part) => [`${tint}-${part}`, colourOf(`${tint}-${part}`)])), ['shine', colourOf('shine')]]) as Colours; }
