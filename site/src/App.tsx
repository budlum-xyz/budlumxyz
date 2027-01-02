/** The page: the land under everything, what stands on every screen, and what is open. */
import { useEffect, useMemo, useRef } from 'react';
import { brief } from '../../shared/amounts.ts';
import { numberOf } from '../../shared/chance.ts';
import { edges, onChange, onWear } from './look/look.ts';
import { Light } from './own/Filled.tsx';
import { kindOf } from './own/living.ts';
import { Pointers } from './own/Pointers.tsx';
import { useTokens } from './net/known.ts';
import { begin, onLive, useSource } from './net/network.ts';
import { back, go, isPlayed, now, useKept, useView } from './store.ts';
import { say, useWords } from './words.ts';
import { useFrame, useStage } from './ui/bits.tsx';
import { Behind } from './ui/Behind.tsx';
import { Pointed, Sums } from './ui/Beside.tsx';
import { pressed } from './ui/flies.ts';
import { takeAnswer } from './ui/garden.ts';
import { Opened } from './ui/Opened.tsx';
import { saidOf, Search } from './ui/Search.tsx';
import { Top } from './ui/Top.tsx';
import { stage } from './world/stage.ts';

function Land() {
  const host = useRef<HTMLDivElement>(null); const canvas = useRef<HTMLCanvasElement>(null); const ground = useRef<HTMLCanvasElement>(null); const source = useSource(); const side = useStage((shown) => shown.side);
  useEffect(() => (host.current && canvas.current && ground.current ? stage.open(host.current, canvas.current, ground.current, now().at === 'land') : undefined), []);
  useEffect(() => { const ends = [onWear(() => stage.dress()), onChange(() => stage.changes())]; return () => ends.forEach((end) => end()); }, []); useEffect(() => { stage.source_(source); }, [source]); const { t, language } = useWords(); const tokens = useTokens(); useEffect(() => onLive((live) => stage.happen(live, (one) => brief(one.amount, tokens.find((had) => had.id === one.token)?.decimals ?? 6, language))), [tokens, language]);
  return <div ref={host} className="land" data-side={side} role="application" aria-label={t('land')} tabIndex={side === 'front' ? 0 : -1} data-testid="land"><canvas ref={ground} className="land-ground" /><canvas ref={canvas} className="land-life" /></div>;
}
/** A wallet that is pressed from far away opens when one is close; whatever is done meanwhile counts more. */
let comes = 0; const stays = () => window.clearTimeout(comes);
export function App() {
  const view = useView(); const frame = useFrame(); const { wallets } = useKept(); const gives = useStage((shown) => shown.gives); const wakes = useStage((shown) => shown.wakes); const side = useStage((shown) => shown.side); const roams = useStage((shown) => shown.roams);
  /** Somebody can bring the whole page closer with two fingers, as every page. Then the land leaves the fingers to the browser: whoever had only land before them would never get out again. */
  useEffect(() => { const seen = window.visualViewport; if (!seen) return; const look = () => document.documentElement.toggleAttribute('data-near', seen.scale > 1.02); look(); seen.addEventListener('resize', look); return () => seen.removeEventListener('resize', look); }, []);
  useEffect(() => { edges(); void begin(); void takeAnswer(); }, []); useEffect(stays, [view]);
  useEffect(() => { stage.press = ({ place, cube }) => { if (stage.now().which === 'own') return; const { at } = now(); if (cube?.address) { const who = cube.name ?? cube.address; const wait = stage.nears(cube, stage.now().frame?.phone ? 0 : 15); stays(); if (wait) comes = window.setTimeout(() => go({ at: 'wallet', who, part: 'all' }), wait); else go({ at: 'wallet', who, part: 'all' }); } else if (stage.now().z < 1) stage.nears(place); else if (at === 'land') { if (stage.now().z === 1) go({ at: 'place', ...place }); } else if (at === 'place') go({ at: 'place', ...place }, { instead: true }); else if (at === 'wallet' || at === 'transfer' || at === 'found') go({ at: 'land' }); }; }, []);
  useEffect(() => { const key = (event: KeyboardEvent) => { stays(); stage.wake(); if (event.key === 'Escape' && !event.defaultPrevented) back(); }; const press = (event: PointerEvent) => { stays(); stage.wake(); stage.pressed(event.clientX, event.clientY); }; const click = (event: MouseEvent) => pressed(event.target); document.addEventListener('keydown', key); document.addEventListener('pointerdown', press, true); document.addEventListener('click', click, true); return () => { stays(); document.removeEventListener('click', click, true); document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', press, true); }; }, []);
  // The name of the window says what is open, for the way back and for whoever keeps it.
  const { language } = useWords(); useEffect(() => { const said = saidOf(view) || (view.at === 'own' || isPlayed(view.at) ? say(view.at) : view.at === 'land' || view.at === 'known' ? '' : view.at); document.title = said ? `${said.length > 40 ? `${said.slice(0, 8)}…${said.slice(-6)}` : said} · Budlum` : say('title'); }, [view, language]);
  useEffect(() => { stage.keep(wallets.filter((one) => one.mine).map(({ address, name, x, y, role }) => ({ address, name, x, y, role: role ?? 'person', empty: true, claimed: true }))); }, [wallets]);
  const first = wallets[0]?.address; const kind = useMemo(() => (first ? kindOf(numberOf(first)) : { n: 8 as const, tint: 'white' as const }), [first]); useEffect(() => { stage.flower(kind); }, [kind]);
  return <><Light /><div className={`sky${wakes ? ' is-waking' : ''}`} data-side={side} /><Land />{frame && <main className={`page is-${view.at}${gives ? ' gives' : ''}${roams ? ' roams' : ''}${wakes ? ' is-waking' : ''}`}><h1 className="hush">Budlum</h1><Sums /><Pointed /><Behind /><Opened /><Top /><Search /></main>}<Pointers /></>;
}
