/**
 * A wallet, seen from outside: whose it is, where it stands, what is in it,
 * and to whom, where and with which app it sent something. There is no wallet
 * inside this page: nothing here can be sent.
 */
import { useEffect, useMemo, useState } from 'react';
import { amountOf, BUD, count, exact, shortOf, whole } from '../../../shared/amounts.ts';
import type { Wallet } from '../../../shared/types.ts';
import { useAsk, useNews, usePages } from '../net/network.ts';
import { learn, useApps, useTokens } from '../net/known.ts';
import { Sign } from '../own/Sign.tsx';
import { dropWallet, go, keepWallet, useKept, type Part } from '../store.ts';
import { ago, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { AppSign, Copy, CubeSign, Failed, SignButton, TokenSign, useFrame, Waits } from './bits.tsx';
import { Panel } from './Panel.tsx';
import { planOf } from './plan.ts';
import { Thing } from './Thing.tsx';
import { More, TransferLine } from './Transfers.tsx';

/** Its cube is chosen on the land, and the land moves so that it is seen beside the panel. */
export function useSeen(cube: { x: number; y: number } | null | undefined) {
  const frame = useFrame(); const [x, y] = [cube?.x, cube?.y];
  useEffect(() => {
    if (x === undefined || y === undefined || !frame) return; stage.choose({ x, y }); const { side } = planOf(frame); if (stage.now().which === 'land' && !frame.phone) { const [px, py] = stage.cornerOf({ x, y }); const { cell } = frame; if (stage.now().z !== 1 || px < cell * 4 || px > frame.width - (side + 4) * cell || py < cell * 6 || py > frame.height - cell * 8) stage.fly({ x, y }, { side }); } else if (stage.now().which === 'land') stage.fly({ x, y });
    return () => stage.choose(null);
  }, [x, y, frame]);
}
export function WalletPanel({ who, part }: { who: string; part: Part }) {
  const found = useAsk(`wallet ${who}`, (source) => source.wallet(who)); const address = found.value?.cube.address ?? null; const news = useNews(address); const fresh = useAsk(address ? `wallet ${who}` : null, (source) => source.wallet(who), news); const wallet = fresh.value ?? found.value; const { t } = useWords(); const { wallets } = useKept(); const kept = wallets.find((one) => one.address === address); const own = stage.now().which === 'own'; const cube = wallet?.cube;
  useEffect(() => { if (cube) learn([cube]); }, [cube]); useSeen(own ? null : cube); const close = () => go(own ? { at: 'own' } : { at: 'land' }); const back = part === 'all' ? undefined : () => go({ at: 'wallet', who, part: 'all' }); const title = part === 'all' ? (wallet && wallet.cube.role !== 'person' ? t(wallet.cube.role) : t('wallet')) : part === 'tokens' ? t('tokens') : part === 'nfts' ? t('nfts') : t('transfers');
  return <Panel key={part} title={title} label={`${t('wallet')}, ${wallet?.cube.name ?? who}`} onClose={close} onBack={back} actions={wallet && <Keep wallet={wallet} kept={Boolean(kept)} />}>
    {found.failed ? <Failed again={found.again} /> : wallet === undefined ? <Waits /> : wallet === null ? <Nobody who={who} /> : part === 'tokens' ? <Tokens wallet={wallet} /> : part === 'nfts' ? <Nfts wallet={wallet} /> : part === 'transfers' ? <Sent who={wallet.cube.address} news={news} /> : <All wallet={wallet} news={news} />}</Panel>;
}
function Nobody({ who }: { who: string }) { const { t } = useWords(); return <div className="none"><p><b>{t('noSuch')}</b></p><p className="mono">{shortOf(who, 14)}</p></div>; }
/** The key: one's own place knows this wallet from now on. Taking it off is asked for twice. */
function Keep({ wallet, kept }: { wallet: Wallet; kept: boolean }) {
  const { t } = useWords(); const [sure, setSure] = useState(false); useEffect(() => { if (!sure) return; const timer = window.setTimeout(() => setSure(false), 3000); return () => window.clearTimeout(timer); }, [sure]); const { address, name, x, y, role } = wallet.cube;
  return <>{sure && <span className="sure" role="status">{t('sure')}</span>}<SignButton name="key" on={kept} label={kept ? (sure ? t('sure') : t('saved')) : t('save')} size={24} onPress={() => { if (!kept) keepWallet({ address, name, x, y, role, mine: false }); else if (sure) { dropWallet(address); setSure(false); } else setSure(true); }} /></>;
}
function All({ wallet, news }: { wallet: Wallet; news: number }) {
  const { cube, holdings, nfts, stake, apps, sites } = wallet; const { t, language } = useWords(); const known = useApps(); const last = useAsk(`last ${cube.address}`, (source) => source.transfers({ who: cube.address }), news); const bud = holdings.find((one) => one.token === BUD)?.amount ?? '0'; const list = last.value?.list.slice(0, 4) ?? []; const to = (part: Part) => go({ at: 'wallet', who: cube.name ?? cube.address, part });
  return <>
    <div className="face"><CubeSign role={cube.role} empty={cube.empty} /><div><p className="face-name">{cube.name ?? shortOf(cube.address)}</p><p className="mono">{shortOf(cube.address, 7)}<Copy text={cube.address} label={t('copy')} /></p><p><button type="button" className="is-link" onClick={() => stage.fly(cube)}><i>x</i> {cube.x} <i>y</i> {cube.y}</button></p>{!cube.claimed && <p className="is-soft">{t('claimedNot')}</p>}</div></div>
    <p className="large" title={`${exact(bud, 6, language)} BUD`}><b>{amountOf(bud, 6, language, whole(bud) >= 1e8)}</b> <span>BUD</span></p>{stake && <p className="is-soft staked"><Sign name="flower" size={18} />{amountOf(stake, 6, language)} BUD {t('staked')}</p>}
    <div className="holds"><button type="button" onClick={() => to('tokens')} disabled={!holdings.length}><b>{count(holdings.length, language)}</b> {t('oneToken')}</button><button type="button" onClick={() => to('nfts')} disabled={!nfts}><b>{count(nfts, language)}</b> NFT</button><button type="button" onClick={() => go({ at: 'map', who: cube.name ?? cube.address, other: null })}><Sign name="sparkle" size={18} />{t('whom')}</button></div>
    <h3 className="part-head">{t('last')}</h3>{last.value === undefined ? <Waits /> : list.length ? <>{list.map((one) => <TransferLine key={one.hash} one={one} of={cube.address} />)}<button type="button" className="button is-line" onClick={() => to('transfers')}>{t('allTransfers')}</button></> : <p className="note">{t('noTransfers')}</p>}
    {apps.length > 0 && <><h3 className="part-head">{t('lastApps')}</h3><ul className="apps-used">{apps.slice(0, 4).map(({ app: id, uses, last: at }) => { const app = known.find((one) => one.id === id); return app && <li key={id}><AppSign app={app} /><div><p>{app.name}</p><p className="is-green">{t(`of.${app.category}`)}</p></div><span className="line-end">{count(uses, language)} {t('uses')}<br />{ago(at, language)}</span></li>; })}</ul></>}
    {sites.length > 0 && <><h3 className="part-head">{t('its')}</h3>{sites.map((site) => <div key={site.name + site.title} className="line is-plain"><Sign name="page" size={20} /><b>{site.title}</b><span className="line-more">{site.name}</span>{site.url ? <a className="line-end is-link" href={site.url} target="_blank" rel="noopener noreferrer">{t('open')}</a> : <span className="line-end">{t(site.kind)}</span>}</div>)}</>}</>;
}
function Tokens({ wallet }: { wallet: Wallet }) {
  const tokens = useTokens(); const { t, language } = useWords(); const list = wallet.holdings.flatMap(({ token: id, amount }) => { const token = tokens.find((one) => one.id === id); return token ? [{ token, amount, worth: token.price === null ? null : whole(amount, token.decimals) * token.price }] : []; }); if (!list.length) return <Waits />;
  return <>{list.map(({ token, amount, worth }) => <button key={token.id} type="button" className="line holding" onClick={() => go({ at: 'token', token: token.id })}><TokenSign token={token} /><span className="holding-name"><b>{amountOf(amount, token.decimals, language)} {token.symbol}</b><span className="line-more">{token.name} {t('ofNetwork')}</span></span><span className="line-end">{worth === null || token.id === BUD ? '' : `≈ ${amountOf(String(Math.round(worth * 1e6)), 6, language)} BUD`}</span></button>)}</>;
}
function Nfts({ wallet }: { wallet: Wallet }) { const { cube } = wallet; const page = usePages(`nfts ${cube.address}`, (source, before) => source.nfts({ owner: cube.address, before })); const { t } = useWords(); if (page.failed) return <Failed again={page.again} />; if (!page.value) return <Waits />; if (!page.value.length) return <p className="note">{t('noNfts')}</p>; return <><ul className="things">{page.value.map((nft) => <li key={nft.id}><button type="button" onClick={() => go({ at: 'nft', id: nft.id })}><Thing nft={nft} /><span>{nft.title}</span></button></li>)}</ul>{page.next && <More onPress={page.next} busy={page.busy} />}</>; }
function Sent({ who, news }: { who: string; news: number }) { const page = usePages(`sent ${who}`, (source, before) => source.transfers({ who, before }), news); const { t } = useWords(); const list = useMemo(() => page.value ?? [], [page.value]); if (page.failed) return <Failed again={page.again} />; if (!page.value) return <Waits />; if (!list.length) return <p className="note">{t('noTransfers')}</p>; return <>{list.map((one) => <TransferLine key={one.hash} one={one} of={who} />)}{page.next && <More onPress={page.next} busy={page.busy} />}<button type="button" className="button is-line" onClick={() => go({ at: 'transfers', who })}>{t('allTransfers')}</button></>; }
