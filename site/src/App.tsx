/** The page: the land under everything, what stands on every screen, and what is open. */
import { useEffect, useMemo, useRef } from 'react';
import { useLook } from './look/look.ts';
import { kindOf } from './own/living.ts';
import { Light } from './own/Sign.tsx';
import { Pointers } from './own/Pointers.tsx';
import { numberOf } from '../../shared/chance.ts';
import { marksOf } from './marks.ts';
import { useApps } from './net/known.ts';
import { begin, onLive, useNetwork } from './net/network.ts';
import { begun, go, now, useKept, useView } from './store.ts';
import { say, useWords } from './words.ts';
import { Foot, Hint, KeyOf, Name, Sparkle, Words } from './ui/Top.tsx';
import { saidOf, Search } from './ui/Search.tsx';
import { Tag } from './ui/Tag.tsx';
import { useFrame, useStage } from './ui/bits.tsx';
import { Opened } from './ui/Opened.tsx';
import { stage } from './world/stage.ts';

function Land() {
  const host = useRef<HTMLDivElement>(null); const low = useRef<HTMLCanvasElement>(null); const high = useRef<HTMLCanvasElement>(null); const flower = useRef<HTMLCanvasElement>(null); const { ground, ink, hue } = useLook(); const { source } = useNetwork(); const apps = useApps(); const { t } = useWords();
  useEffect(() => (host.current && low.current && high.current && flower.current ? stage.open(host.current, low.current, high.current, flower.current) : undefined), []);
  useEffect(() => { stage.dress(); }, [ground, ink, hue]); useEffect(() => { stage.from(source); }, [source]); useEffect(() => onLive((live) => stage.happen(live)), []);
  useEffect(() => { let here = true; void marksOf(apps).then((marks) => { if (here) stage.marks(marks); }); return () => { here = false; }; }, [apps]);
  return <div ref={host} className="land ground is-there" role="application" aria-label={t('land')} tabIndex={0} data-testid="land"><canvas ref={low} /><canvas ref={high} /><canvas ref={flower} className="follower" hidden /></div>;
}
const FULL = ['go', 'market', 'ecosystem', 'participation'] as const;
export function App() {
  const view = useView(); const frame = useFrame(); const { wallets } = useKept(); const which = useStage((shown) => shown.which);
  useEffect(() => { void begin(); }, []);
  useEffect(() => { stage.press = ({ place, cube, tile }) => { if (cube) { if (cube.address) go({ at: 'wallet', who: cube.name ?? cube.address, part: 'all' }); } else if (tile) go({ at: 'ecosystem', of: 'all' }); else if (stage.now().which === 'land') { if (now().at === 'land') { if (stage.now().z === 1) go({ at: 'place', ...place }); } else go({ at: 'land' }); } else if (now().at !== 'own') go({ at: 'own' }); }; }, []);
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && now().at !== 'land') go(stage.now().which === 'own' && now().at !== 'own' ? { at: 'own' } : { at: 'land' }); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, []);
  useEffect(() => { stage.hand = begun; }, []); useEffect(() => { if (view.at !== 'land') begun(); }, [view]);
  // The name of the window says what is open, for the way back and for whoever keeps it.
  const { language } = useWords(); useEffect(() => { const said = saidOf(view) || (FULL as readonly string[]).find((one) => one === view.at) || (view.at === 'own' ? say('accounts') : ''); document.title = said ? `${said.length > 40 ? `${said.slice(0, 8)}…${said.slice(-6)}` : said} · Budlum` : say('title'); }, [view, language]);
  const first = wallets[0]?.address; const kind = useMemo(() => (first ? kindOf(numberOf(first)) : { n: 8 as const, tint: 'white' as const }), [first]); useEffect(() => { stage.flower(kind); }, [kind]);
  return <><Light /><Land />{frame && <main className={`page is-${view.at}${frame.phone ? ' is-phone' : frame.low ? ' is-low' : ''}`} data-which={which}><h1 className="hush">Budlum</h1><Name /><Opened /><Words /><KeyOf /><Hint /><Foot /><Tag /><Search /><Sparkle /></main>}<Pointers /></>;
}
