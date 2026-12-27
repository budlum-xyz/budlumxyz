/**
 * What stands on every screen, where it is drawn: the name in the middle, the
 * sparkle above on the right with the three cubes beside it, the four words
 * below on the left, the key in the middle below, and on the right the place
 * one is at. None of it lies on anything: the cubes are missing there.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { count } from '../../../shared/amounts.ts';
import { CubesOf, Ring } from '../look/Choose.tsx';
import { putOn, useLook } from '../look/look.ts';
import { KEY } from '../own/key.ts';
import { SIGNS } from '../own/signs.ts';
import { useGoing } from '../own/going.ts';
import { go, nextFree, useFresh, useKept, useView, type View } from '../store.ts';
import { useNetwork } from '../net/network.ts';
import { speak, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { Cut, on, useFrame, useStage } from './bits.tsx';
import { showMenu, useMenu } from './menu.ts';
import { wideOf } from './Names.tsx';
import { planOf } from './plan.ts';

export function Name() {
  const frame = useFrame(); const { t } = useWords(); if (!frame) return null; const { logo } = planOf(frame);
  return <Cut at={logo} className="name"><button type="button" aria-label={`Budlum, ${t('home')}`} title={t('home')} onClick={() => { go({ at: 'land' }); stage.home(); }}><span className="wordmark" /></button></Cut>;
}

/** The sparkle turns into the cross, and beside it are the colours: the ground, the writing, and the ring under the third. */
export function Sparkle() {
  const frame = useFrame(); const open = useMenu(); const look = useLook(); const { t, language } = useWords(); const place = useRef<HTMLDivElement>(null); const button = useRef<HTMLButtonElement>(null); const going = useGoing(open, 240); const view = useView();
  useEffect(() => {
    if (!open) return; const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); showMenu(false); button.current?.focus(); } }; const press = (event: PointerEvent) => { if (!(event.target instanceof Node) || place.current?.contains(event.target)) return; if (frame?.phone || !(event.target instanceof Element) || !event.target.closest('.panel')) showMenu(false); };
    document.addEventListener('keydown', key, true); document.addEventListener('pointerdown', press); return () => { document.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', press); };
  }, [open, frame]);
  useEffect(() => { if (frame?.phone) showMenu(false); }, [view, frame?.phone]);
  if (!frame) return null; const { sparkle: [c, r], cubes, ring, inner, more } = planOf(frame, open); const cross = `${c} ${r + 1} 3 1;${c + 1} ${r} 1 1;${c + 1} ${r + 2} 1 1`;
  return <div ref={place}>
    <div className="sparkle" style={on([c, r, 3, 3])} data-hole={cross}><button ref={button} type="button" className={open ? 'is-open' : ''} aria-label={t('menu')} title={t('menu')} aria-expanded={open} aria-controls="colours" onClick={() => showMenu(!open)}><svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="sparkle-light" x1="0.08" y1="0" x2="1" y2="0"><stop offset="0" className="sparkle-1" /><stop offset="1" className="sparkle-2" /></linearGradient></defs><path d={SIGNS.sparkle.body?.[0]} fill="url(#sparkle-light)" /></svg></button></div>
    <div id="colours" hidden={!open && !going}>{(open || going) && <div className={going === 'goes' ? 'is-going' : 'comes is-quick'}>
      <Cut at={cubes} className="colour-cubes"><CubesOf look={look} onLook={(next) => putOn(next)} names={{ ground: t('ground'), ink: t('ink'), ring: t('ring'), hue: t('hue') }} shown onShown={() => place.current?.querySelector<HTMLElement>('.ring')?.focus()} /></Cut>
      <Cut at={ring} className="colour-ring"><Ring hue={look.hue} label={t('hue')} goes={going === 'goes'} onHue={(hue) => putOn({ hue })} /></Cut>
      {frame.phone && <Cut at={inner}><Words inside /></Cut>}
      <Cut at={more} className="colour-more"><button type="button" lang={language === 'tr' ? 'en' : 'tr'} onClick={() => speak(language === 'tr' ? 'en' : 'tr')}>{t('language')}</button><a href="https://budlum.com/" rel="noopener">budlum.com</a><a href="https://github.com/budlum-xyz" rel="noopener">GitHub</a></Cut></div>}</div></div>;
}

const FOUR: readonly { word: string; view: View }[] = [{ word: 'go', view: { at: 'go', way: null } }, { word: 'market', view: { at: 'market' } }, { word: 'ecosystem', view: { at: 'ecosystem', of: 'all' } }, { word: 'participation', view: { at: 'participation' } }];
/** Go, market, ecosystem and participation, in the letters of the brand. */
export function Words({ inside = false }: { inside?: boolean }) {
  const frame = useFrame(); const view = useView(); if (!frame || (frame.phone && !inside)) return null; const { words: [c, r] } = planOf(frame);
  const all = FOUR.map(({ word, view: to }, i) => { const here = view.at === to.at; return <button key={word} type="button" className={`word${here ? ' is-here' : ''}`} style={inside ? undefined : { ...on([c, r + i, 8, 1]), width: 'auto' }} data-hole={inside ? undefined : ''} aria-current={here ? 'page' : undefined} onClick={() => go(here ? { at: 'land' } : to)}><span>{word}</span></button>; });
  return <nav className={`words${inside ? ' is-inside' : ''}`} aria-label="Budlum">{all}</nav>;
}

/** The key of the brand page. It turns, and one's own place is open. */
export function KeyOf() {
  const frame = useFrame(); const view = useView(); const which = useStage((shown) => shown.which); const { t } = useWords(); if (!frame) return null; const own = which === 'own'; const { key, turned } = planOf(frame); const at = own ? turned : key;
  return <div className="key-place" style={on([key[0], key[1] - 1, 4, 3])} data-hole={at.join(' ')}><button type="button" className={`key${own ? ' is-turned' : ''}`} aria-label={t(own ? 'keyBack' : 'key')} title={t(own ? 'keyBack' : 'key')} aria-pressed={own} onClick={() => go(own ? { at: 'land' } : view.at === 'own' ? { at: 'land' } : { at: 'own' })}><KeyDrawing /></button></div>;
}
export function KeyDrawing() {
  return <svg viewBox="0 0 400 192" aria-hidden="true"><defs><linearGradient id="key-light" x1="0" y1="0.42" x2="1" y2="0.58"><stop offset="0" className="key-1" /><stop offset="0.24" className="key-2" /><stop offset="0.49" className="key-3" /><stop offset="0.77" className="key-2" /><stop offset="1" className="key-1" /></linearGradient></defs><path className="key-body" d={KEY} /><path d={KEY} fill="url(#key-light)" /></svg>;
}

/** For whoever is here for the first time: what this is, and where to begin. It is gone as soon as somebody does anything here. */
export function Hint() {
  const frame = useFrame(); const view = useView(); const which = useStage((shown) => shown.which); const { t } = useWords(); const fresh = useFresh(); const { wallets } = useKept(); if (!frame || !fresh || wallets.length || view.at !== 'land' || which !== 'land') return null; const { mid, hint: [, row, most, high] } = planOf(frame); const parts = t('hint').split(/(?<=\.) /); const face = '400 14.5px "Bricolage Grotesque", sans-serif'; const wide = Math.min(most, 2 * Math.ceil(((high > 1 ? Math.max(...parts.map((one) => wideOf(one, face))) : wideOf(t('hint'), face)) + 34) / frame.cell / 2));
  return <Cut at={[mid - wide / 2, row, wide, high]} className="hint comes"><button type="button" onClick={() => go({ at: 'place', ...nextFree() })}>{parts.map((one, i) => <span key={one}>{i ? ` ${one}` : one}</span>)}</button></Cut>;
}

/** Where one is, or where the pointer is, and which block the network has made last. */
export function Foot() {
  const frame = useFrame(); const at = useStage((shown) => shown.at); const point = useStage((shown) => shown.point); const which = useStage((shown) => shown.which); const { status } = useNetwork(); const { t, language } = useWords(); if (!frame) return null; const { foot: [c, r] } = planOf(frame); const right: CSSProperties = frame.phone ? { ...on([c, r, 16, 1]) } : { position: 'absolute', right: `calc(100vw - var(--x0) - var(--c) * ${c})`, top: `calc(var(--y0) + var(--c) * ${r})`, height: 'var(--c)' };
  const own = frame.phone ? '' : undefined; return <div className="foot" style={right} data-hole={frame.phone ? undefined : ''}>
    {which === 'land' && <button type="button" className="foot-at" data-at={`${at.x} ${at.y}`} data-hole={own} title={t('home')} onClick={() => { go({ at: 'land' }); stage.home(); }}><span className="hush">{t('place')}</span><i>x</i>{(point ?? at).x}<i>y</i>{(point ?? at).y}</button>}
    {status && <button type="button" className="foot-block" data-hole={own} onClick={() => go({ at: 'transfers', who: null })}>{t('block')} <b>{count(status.block, language)}</b></button>}{status?.example && <span className="foot-example" data-hole={own} title={t('exampleSays')} tabIndex={0} role="note" aria-label={`${t('example')}. ${t('exampleSays')}`}>{t('example')}</span>}</div>;
}
