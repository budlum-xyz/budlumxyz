/** The page: the land under everything, what stands on every screen, and what is open. */
import { useEffect, useMemo, useRef } from 'react';
import { numberOf } from '../../shared/chance.ts';
import { useLook } from './look/look.ts';
import { kindOf } from './own/living.ts';
import { Pointers } from './own/Pointers.tsx';
import { begin, onLive, useNetwork } from './net/network.ts';
import { back, go, now, useKept, useView } from './store.ts';
import { say, useWords } from './words.ts';
import { useFrame, useStage } from './ui/bits.tsx';
import { Behind } from './ui/Behind.tsx';
import { Opened } from './ui/Opened.tsx';
import { saidOf, Search } from './ui/Search.tsx';
import { Top } from './ui/Top.tsx';
import { stage } from './world/stage.ts';

function Land() {
  const host = useRef<HTMLDivElement>(null); const canvas = useRef<HTMLCanvasElement>(null); const flower = useRef<HTMLCanvasElement>(null); const { ground, hue } = useLook(); const { source } = useNetwork(); const { t } = useWords(); const side = useStage((shown) => shown.side);
  useEffect(() => (host.current && canvas.current && flower.current ? stage.open(host.current, canvas.current, flower.current) : undefined), []);
  useEffect(() => { void stage.dress(); }, [ground, hue]); useEffect(() => { stage.source_(source); }, [source]); useEffect(() => onLive((live) => stage.happen(live)), []);
  return <div ref={host} className="land" data-side={side} role="application" aria-label={t('land')} tabIndex={side === 'front' ? 0 : -1} data-testid="land"><canvas ref={canvas} /><canvas ref={flower} className="follower" hidden /></div>;
}
export function App() {
  const view = useView(); const frame = useFrame(); const { wallets } = useKept();
  useEffect(() => { void begin(); }, []);
  useEffect(() => { stage.press = ({ place, cube }) => { if (stage.now().which === 'own') return; const { at } = now(); if (cube?.address) go({ at: 'wallet', who: cube.name ?? cube.address, part: 'all' }); else if (at === 'land') { if (stage.now().z === 1) go({ at: 'place', ...place }); } else if (at === 'place') go({ at: 'place', ...place }, { instead: true }); else if (at === 'wallet' || at === 'transfer' || at === 'found') go({ at: 'land' }); }; }, []);
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) back(); }; const press = (event: PointerEvent) => stage.pressed(event.clientX, event.clientY); document.addEventListener('keydown', key); document.addEventListener('pointerdown', press, true); return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', press, true); }; }, []);
  // The name of the window says what is open, for the way back and for whoever keeps it.
  const { language } = useWords(); useEffect(() => { const said = saidOf(view) || (view.at === 'own' ? say('own') : view.at === 'land' || view.at === 'known' ? '' : view.at); document.title = said ? `${said.length > 40 ? `${said.slice(0, 8)}…${said.slice(-6)}` : said} · Budlum` : say('title'); }, [view, language]);
  useEffect(() => { stage.keep(wallets.filter((one) => one.mine).map(({ address, name, x, y, role }) => ({ address, name, x, y, role: role ?? 'person', empty: true, claimed: true }))); }, [wallets]);
  const first = wallets[0]?.address; const kind = useMemo(() => (first ? kindOf(numberOf(first)) : { n: 8 as const, tint: 'white' as const }), [first]); useEffect(() => { stage.flower(kind); }, [kind]);
  return <><div className="sky" /><Land />{frame && <main className={`page is-${view.at}`}><h1 className="hush">Budlum</h1><Behind /><Opened /><Top /><Search /></main>}<Pointers /></>;
}
