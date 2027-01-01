/** Whatever is open, and what was open a moment ago: one goes while the other comes, and nothing is cut off. */
import { plain } from '../pictures.ts';
import { useState } from 'react';
import { useView, was, type View } from '../store.ts';
import { say, type Word } from '../words.ts';
import { Leaving, useStays } from './bits.tsx';
import { EcosystemSheet } from './Ecosystem.tsx';
import { GameSheet } from './Game.tsx';
import { GoSheet } from './Go.tsx';
import { MarketSheet } from './Market.tsx';
import { KnownSheet, OpenSheet, PlaceSheet } from './Open.tsx';
import { OwnSheet } from './Own.tsx';
import { saidOf } from './Search.tsx';
import { SwapSheet } from './Swap.tsx';
import { Later } from './later.tsx';
import { WalletSheet } from './Wallet.tsx';

/** What a page is called for whoever listens to it. */
const NAMED: Partial<Record<View['at'], Word>> = { transfer: 'transfer', known: 'words', own: 'own', go: 'way', market: 'price', ecosystem: 'app', participation: 'change', game: 'game', tetris: 'tetris', mines: 'mines' };
/** Views with the same key are one page: it stays, and only a part of it changes. */
const phone = () => document.documentElement.dataset.shape === 'phone';
function keyOf(view: View): string { switch (view.at) { /** Behind the ground the wallet stays open beside its stones, and so does the one a stone belongs to; on a phone there is no room for it. */ case 'map': return phone() ? 'map' : `wallet ${plain(view.near ?? view.who)}`; case 'token': return phone() || !view.near ? 'token' : `wallet ${plain(view.near)}`; case 'wallet': return `wallet ${plain(view.who)}`; case 'transfer': return view.who ? `wallet ${plain(view.who)}` : `transfer ${view.hash}`; case 'place': case 'open': case 'known': return `${view.at} ${view.x} ${view.y}`; default: return view.at; } }
function Sheet({ view }: { view: View }) { switch (view.at) { case 'wallet': case 'transfer': return <WalletSheet view={view} />; case 'map': return phone() ? null : <WalletSheet view={view} />; case 'token': return phone() || !view.near ? null : <WalletSheet view={view} />;
  case 'place': return <PlaceSheet x={view.x} y={view.y} />; case 'open': return <OpenSheet x={view.x} y={view.y} />; case 'known': return <KnownSheet x={view.x} y={view.y} />; case 'own': return <OwnSheet />;
  case 'go': return <GoSheet id={view.id} />; case 'market': return <MarketSheet price={view.price} />; case 'ecosystem': return <EcosystemSheet />; case 'participation': return <SwapSheet />; case 'game': return <GameSheet />; case 'tetris': return <Later game="tetris" />; case 'mines': return <Later game="mines" />; default: return null; } }
export function Opened() {
  const view = useView(); /** Whoever goes behind the ground is longer on the way. */ const all = useStays(view, keyOf, view.at === 'map' ? 900 : 520);
  return <>{all.map(({ value, key, leaves }) => <Page key={key} view={value} leaves={leaves} />)}</>;
}
/** A page knows what was there before it: some things need a moment until they are out of the way. */
function Page({ view, leaves }: { view: View; leaves: boolean }) { const [after] = useState(() => was().at); return <section className={`sheet is-${view.at}`} data-after={after} data-leaves={leaves || undefined} inert={leaves} aria-hidden={leaves || undefined} aria-label={saidOf(view) || say(NAMED[view.at] ?? 'land')}><Leaving value={leaves}><Sheet view={view} /></Leaving></section>; }
