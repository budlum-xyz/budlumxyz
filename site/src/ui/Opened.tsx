/** Whatever is open right now, and what is just going. */
import { useGoing } from '../own/going.ts';
import { addressOf, useView, type View } from '../store.ts';
import { Goes, useStage } from './bits.tsx';
import { Ecosystem } from './Ecosystem.tsx';
import { Go } from './Go.tsx';
import { TokenMap, WalletMap } from './Map.tsx';
import { Market } from './Market.tsx';
import { NftPanel, Nfts } from './Nfts.tsx';
import { KnownPanel, OpenPanel, PlacePanel } from './Open.tsx';
import { Own, useOwn } from './Own.tsx';
import { Swap } from './Swap.tsx';
import { BlockOf, One, Table } from './Transfers.tsx';
import { WalletPanel } from './Wallet.tsx';

/** What stays the same place while something in it changes. */
const nameOf = (view: View): string => { switch (view.at) { case 'wallet': return `wallet ${view.who}`; case 'map': return `map ${view.who}`; case 'go': case 'ecosystem': case 'place': return view.at; default: return addressOf(view) || 'land'; } };
function Whatever({ view }: { view: View }) {
  switch (view.at) {
    case 'wallet': return <WalletPanel who={view.who} part={view.part} />; case 'map': return <WalletMap who={view.who} other={view.other} />; case 'token': return <TokenMap token={view.token} />; case 'nfts': return <Nfts words={view.words} />; case 'nft': return <NftPanel id={view.id} />;
    case 'transfers': return <Table who={view.who} />; case 'block': return <BlockOf block={view.block} />; case 'transfer': return <One hash={view.hash} />; case 'place': return <PlacePanel x={view.x} y={view.y} />; case 'open': return <OpenPanel x={view.x} y={view.y} />; case 'known': return <KnownPanel x={view.x} y={view.y} />;
    case 'go': return <Go way={view.way} />; case 'ecosystem': return <Ecosystem of={view.of} />; case 'participation': return <Swap />; default: return null;
  }
}
export function Opened() {
  const view = useView(); const which = useStage((shown) => shown.which); const { cubes } = useOwn(); const market = useGoing(view.at === 'market', 1000);
  return <>{market && <Market open={market === 'here'} />}{which === 'own' && <div className="comes"><Own cubes={cubes} /></div>}<Goes of={nameOf(view)}><Whatever view={view} /></Goes></>;
}
