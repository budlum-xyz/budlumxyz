/** Whatever is open, and what was open a moment ago: one goes while the other comes, and nothing is cut off. */
import { plain } from '../pictures.ts';
import { useView, type View } from '../store.ts';
import { say, type Word } from '../words.ts';
import { Leaving, useStays } from './bits.tsx';
import { EcosystemSheet } from './Ecosystem.tsx';
import { GoSheet } from './Go.tsx';
import { MarketSheet } from './Market.tsx';
import { NftSheet, NftsSheet } from './Nfts.tsx';
import { KnownSheet, OpenSheet, PlaceSheet } from './Open.tsx';
import { OwnSheet } from './Own.tsx';
import { saidOf } from './Search.tsx';
import { SwapSheet } from './Swap.tsx';
import { WalletSheet } from './Wallet.tsx';

/** What a page is called for whoever listens to it. */
const NAMED: Partial<Record<View['at'], Word>> = { transfer: 'transfer', known: 'words', own: 'own', nfts: 'nft', nft: 'nft', go: 'way', market: 'price', ecosystem: 'app', participation: 'change' };
/** Views with the same key are one page: it stays, and only a part of it changes. */
function keyOf(view: View): string { switch (view.at) { case 'wallet': return `wallet ${plain(view.who)}`; case 'transfer': return view.who ? `wallet ${plain(view.who)}` : `transfer ${view.hash}`; case 'place': case 'open': case 'known': return `${view.at} ${view.x} ${view.y}`; case 'nfts': return `nfts ${view.owner ?? ''}`; case 'nft': return `nft ${view.id}`; default: return view.at; } }
function Sheet({ view }: { view: View }) { switch (view.at) { case 'wallet': case 'transfer': return <WalletSheet view={view} />;
  case 'place': return <PlaceSheet x={view.x} y={view.y} />; case 'open': return <OpenSheet x={view.x} y={view.y} />; case 'known': return <KnownSheet x={view.x} y={view.y} />; case 'own': return <OwnSheet />; case 'nfts': return <NftsSheet owner={view.owner} />; case 'nft': return <NftSheet id={view.id} />;
  case 'go': return <GoSheet />; case 'market': return <MarketSheet price={view.price} />; case 'ecosystem': return <EcosystemSheet open={view.open} />; case 'participation': return <SwapSheet />; default: return null; } }
export function Opened() {
  const view = useView(); /** Whoever goes behind the ground is longer on the way. */ const all = useStays(view, keyOf, view.at === 'map' ? 900 : 520);
  return <>{all.map(({ value, key, leaves }) => <section key={key} className={`sheet is-${value.at}`} data-leaves={leaves || undefined} inert={leaves} aria-hidden={leaves || undefined} aria-label={saidOf(value) || say(NAMED[value.at] ?? 'land')}><Leaving value={leaves}><Sheet view={value} /></Leaving></section>)}</>;
}
