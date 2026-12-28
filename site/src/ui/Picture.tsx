/** The picture of an NFT: in the example it is one of his flowers, standing on the bare ground, and elsewhere the cube of one that has none. */
import { useLayoutEffect, useRef, useState } from 'react';
import type { Nft } from '../../../shared/types.ts';
import { useNetwork } from '../net/network.ts';
import { flowerOf } from '../pictures.ts';
import { Flower } from './Flower.tsx';

export function Picture({ nft }: { nft: Pick<Nft, 'title'> }) {
  const { source } = useNetwork(); const kind = flowerOf(nft, source?.example ?? false); const box = useRef<HTMLElement>(null); /** As it is laid out, whatever it grows to on its way. */ const [side, setSide] = useState(0);
  useLayoutEffect(() => { const one = box.current; if (!one) return; const look = () => setSide(one.offsetWidth); look(); const watch = new ResizeObserver(look); watch.observe(one); return () => watch.disconnect(); }, [kind]);
  /** The flower has its place on the paper as in the market. */ const size = side / 420;
  return kind ? <i ref={box} className="picture" aria-hidden="true">{side > 0 && <Flower kind={kind} width={side} height={side} x={size * 210} y={size * 372} size={size} />}</i> : <i className="picture is-plain" aria-hidden="true"><i className="who is-cube fills" /></i>;
}
