/**
 * NFTs. Whoever looks for them sees them come down from above, each into a
 * place of its own among the cubes; when more are asked for, these fall out
 * below and the next ones come. And one alone, with every hand it went
 * through.
 */
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { shortOf } from '../../../shared/amounts.ts';
import { useAsk, usePages } from '../net/network.ts';
import { learn } from '../net/known.ts';
import { Sign } from '../own/Sign.tsx';
import { go } from '../store.ts';
import { ago, exactly, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { Copy, Cut, Failed, Goes, useClear, useFrame, Waits } from './bits.tsx';
import { Panel } from './Panel.tsx';
import { planOf } from './plan.ts';
import { Thing } from './Thing.tsx';
import { Title } from './Title.tsx';
import { Fact, Who } from './Transfers.tsx';

export function Nfts({ words }: { words: string }) {
  const frame = useFrame(); const { t } = useWords(); const page = usePages(`nfts ${words}`, (source, before) => source.nfts({ words: words || undefined, before })); const [at, setAt] = useState(0); useEffect(() => setAt(0), [words]); const list = page.value ?? [];
  useClear(); const side = frame ? (frame.phone ? 7 : frame.cell >= 26 ? 5 : 6) : 5; const cap = frame && !frame.phone && frame.cell < 24 ? 2 : 1; const across = frame ? Math.max(2, Math.floor((frame.columns - (frame.phone ? 1 : 8) + 1) / (side + 1))) : 6; const plan = frame ? planOf(frame) : null; const top = plan && !frame?.phone ? plan.first : 7; const down = frame ? Math.max(1, Math.floor((frame.rows - top - (frame.phone ? 4 : frame.low ? 2 : 5)) / (side + cap + 1))) : 3; const many = across * down; const shown = list.slice(at * many, (at + 1) * many); const further = list.length > (at + 1) * many || page.next !== null;
  useEffect(() => { if (list.length < (at + 2) * many && page.next && !page.busy) page.next(); }, [at, many, list.length, page]);
  useEffect(() => { let last = 0; const turn = (by: number) => { const now = performance.now(); if (now - last < 520) return; last = now; setAt((had) => Math.max(0, by > 0 ? (further ? had + 1 : had) : had - 1)); }; const wheel = (event: WheelEvent) => { if (event.ctrlKey) return; event.preventDefault(); event.stopPropagation(); if (Math.abs(event.deltaY) > 6) turn(event.deltaY); }; const key = (event: KeyboardEvent) => { if (event.target instanceof HTMLInputElement) return; if (event.key === 'PageDown') turn(1); else if (event.key === 'PageUp') turn(-1); }; window.addEventListener('wheel', wheel, { passive: false, capture: true }); window.addEventListener('keydown', key); return () => { window.removeEventListener('wheel', wheel, { capture: true }); window.removeEventListener('keydown', key); }; }, [further]);
  if (!frame || !plan) return null; const left = Math.round((frame.columns - (across * (side + 1) - 1)) / 2);
  return <><Title word={words ? `NFT · ${words}` : 'NFT'} onClose={() => go({ at: 'land' })} />{page.failed ? <Cut at={[plan.mid - 6, 10, 12, 5]}><Failed again={page.again} /></Cut> : !page.value ? <Cut at={[plan.mid - 3, 10, 6, 2]}><Waits /></Cut> : !list.length ? <Cut at={[plan.mid - 6, 10, 12, 2]}><p className="note">{t('noNfts')}</p></Cut>
    : <Goes of={`${words} ${at}`} long={420}><ul className="falls">{shown.map((nft, i) => { const [column, row] = [i % across, Math.floor(i / across)]; const hole = [left + column * (side + 1), top + row * (side + cap + 1), side, side + cap] as const; return <li key={nft.id}><Cut at={hole} className="fallen" style={{ '--i': (down - 1 - row) * 3 + ((column * 7) % across) * 0.8 } as CSSProperties}><button type="button" onClick={() => go({ at: 'nft', id: nft.id })}><Thing nft={nft} /><span>{nft.title}</span></button></Cut></li>; })}</ul></Goes>}
    {(at > 0 || further) && <div className="turns">{at > 0 && <Cut at={[plan.mid - (frame.phone ? 7 : 9), frame.rows - 3, 2, 2]}><button type="button" className="turn is-up" aria-label={t('back')} title={t('back')} onClick={() => setAt(at - 1)}><Sign name="tip" size={24} /></button></Cut>}{further && <Cut at={[plan.mid + (frame.phone ? 5 : 7), frame.rows - 3, 2, 2]}><button type="button" className="turn" aria-label={t('nftDown')} title={t('nftDown')} onClick={() => setAt(at + 1)}><Sign name="tip" size={24} /></button></Cut>}</div>}</>;
}
export function NftPanel({ id }: { id: string }) {
  const { t, language } = useWords(); const { value: way, failed, again } = useAsk(`way ${id}`, (source) => source.way(id)); const owner = useMemo(() => way?.who.find((one) => one.address === way.nft.owner), [way]); const frame = useFrame();
  useEffect(() => { if (!way) return; learn(way.who); if (owner && frame) { stage.choose(owner); stage.fly(owner, { side: frame.phone ? 0 : planOf(frame).side }); return () => stage.choose(null); } }, [way, owner, frame]);
  return <Panel title={way?.nft.title ?? 'NFT'} label="NFT" onClose={() => go({ at: 'land' })}>{failed ? <Failed again={again} /> : way === undefined ? <Waits /> : way === null ? <p className="note">{t('nothing')}</p> : <>
    <div className="thing-large"><Thing nft={way.nft} /></div><dl><Fact name={t('nftOwner')}><Who address={way.nft.owner} /></Fact><Fact name={t('nftAuthor')}><Who address={way.nft.author} /></Fact><Fact name={t('what')}>{t(`thing.${way.nft.kind}`)}{way.nft.tags.length > 0 && <span className="is-soft"> {way.nft.tags.join(' ')}</span>}{!way.nft.open && <span className="is-soft"> · {t('nftSealed')}</span>}</Fact><Fact name={t('when')}><span title={exactly(way.nft.at, language)}>{ago(way.nft.at, language)}</span></Fact><Fact name={t('sign')}><span className="mono">{shortOf(way.nft.object, 7)}</span><Copy text={way.nft.object} label={t('copy')} /></Fact></dl>
    {way.steps.length > 1 && <><h3 className="part-head">{t('steps')}</h3><ol className="steps">{way.steps.map((step) => <li key={step.hash}><Who address={step.to} /><button type="button" className="is-link step-when" title={exactly(step.at, language)} onClick={() => go({ at: 'block', block: step.block })}>{ago(step.at, language)}</button></li>)}</ol><button type="button" className="button is-line" onClick={() => go({ at: 'go', way: way.nft.id })}>go</button></>}{way.nft.url && <a className="button" href={way.nft.url} target="_blank" rel="noopener noreferrer">{t('open')}</a>}</>}</Panel>;
}
