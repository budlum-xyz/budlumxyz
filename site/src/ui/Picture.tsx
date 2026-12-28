/** The picture of an NFT, or the cube of one that has none. */
import type { Nft } from '../../../shared/types.ts';
import { useNetwork } from '../net/network.ts';
import { pictureOf } from '../pictures.ts';

export function Picture({ nft }: { nft: Pick<Nft, 'title'> }) { const { source } = useNetwork(); const picture = pictureOf(nft, source?.example ?? false); return picture ? <i className="picture" style={{ backgroundImage: `url(${picture})` }} aria-hidden="true" /> : <i className="picture is-plain" aria-hidden="true"><i className="who is-cube fills" /></i>; }
