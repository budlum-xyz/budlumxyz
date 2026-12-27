/** What was sent: one line of it, the whole table, one alone, and a block. */
import { useEffect, type ReactNode } from 'react';
import { amountOf, BUD, count, exact, shortOf } from '../../../shared/amounts.ts';
import { GRADES, type Transfer } from '../../../shared/types.ts';
import { useAsk, useNetwork, usePages } from '../net/network.ts';
import { useApps, useCubes, useTokens } from '../net/known.ts';
import { Sign } from '../own/Sign.tsx';
import { go } from '../store.ts';
import { ago, exactly, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { AppSign, Copy, CubeSign, Cut, Failed, nameOf, Petals, SignButton, TokenSign, useClear, useFrame, useSoft, Waits } from './bits.tsx';
import { Panel } from './Panel.tsx';
import { planOf } from './plan.ts';

/** The unit something is counted in, and how it is written. */
export function useAmount(): (token: string, amount: string, short?: boolean) => string { const tokens = useTokens(); const { language } = useWords(); return (token, amount, short = true) => { const one = tokens.find(({ id }) => id === token); return `${amountOf(amount, one?.decimals ?? 6, language, short)} ${one?.symbol ?? token}`; }; }
/** Somebody in a list: their cube and their name. It leads to them. */
export function Who({ address, plain = false }: { address: string; plain?: boolean }) { const who = useCubes([address])(address); const inside = <><CubeSign role={who.role} empty={who.empty} /><span>{nameOf(who)}</span></>; return plain ? <span className="who">{inside}</span> : <button type="button" className="who" onClick={() => go({ at: 'wallet', who: who.name ?? address, part: 'all' })}>{inside}</button>; }

/** One line: what went, which way, and with whom. Seen from nobody in particular it shows both of them. */
export function TransferLine({ one, of }: { one: Transfer; /** Seen from this wallet. */ of?: string }) {
  const { t, language } = useWords(); const tokens = useTokens(); const apps = useApps(); const amount = useAmount(); const token = tokens.find(({ id }) => id === one.token) ?? { symbol: one.token, network: one.token === BUD ? 'budlum' : '' }; const out = one.from === of || of === undefined; const self = one.from === one.to; const app = one.app ? apps.find(({ id }) => id === one.app) : undefined; const find = useCubes([one.from, one.to]); const who = find(out ? one.to : one.from); const from = find(one.from); const much = one.kind === 'nft' ? 'NFT' : amount(one.token, one.amount);
  const other = out && app ? <span className="who"><AppSign app={app} /><span>{app.name}</span></span> : self ? <span className="who"><span className="is-soft">{t(`kind.${one.kind}`)}</span></span> : <span className="who"><CubeSign role={who.role} empty={who.empty} /><span>{nameOf(who)}</span></span>;
  const way = <span className={`transfer-way${out ? ' is-out' : ''}`} title={t(out ? 'sent' : 'got')}><Sign name="send" size={16} /><span className="hush">{t(out ? 'sentTo' : 'gotFrom')}</span></span>; const sign = one.kind === 'nft' ? <span className="token"><Sign name="flower" size={16} /></span> : <TokenSign token={token} />;
  return <button type="button" className={`line transfer${of === undefined ? ' is-whole' : ''}`} onClick={() => go({ at: 'transfer', hash: one.hash })}>
    <span className="hush">{t(`kind.${one.kind}`)}</span>{sign}<b className="transfer-much">{much}</b>{of === undefined && <span className="who"><CubeSign role={from.role} empty={from.empty} /><span>{nameOf(from)}</span></span>}{way}{other}{of !== undefined && <span className="line-end">{ago(one.at, language)}</span>}</button>;
}

/** The table of all transfers, or of one wallet's. */
export function Table({ who }: { who: string | null }) {
  useClear(); const frame = useFrame(); const soft = useSoft(); const { t, language } = useWords(); const { status } = useNetwork(); const page = usePages(`transfers ${who ?? ''}`, (source, before) => source.transfers({ who: who ?? undefined, before }), who ? null : Math.floor((status?.block ?? 0) / 4)); const amount = useAmount(); const list = page.value ?? []; const own = useAsk(who ? `wallet ${who}` : null, (source) => source.wallet(who ?? '')).value?.cube; if (!frame) return null; const { clearing: [c, r, w, h] } = planOf(frame);
  const wide = Math.min(w - 4, Math.max(40, Math.round(1240 / frame.cell))); const left = Math.max(c + 2, Math.round((frame.columns - wide) / 2));
  // Nine columns need their room: where it is not there, one transfer takes a line of its own as in a panel.
  if (frame.phone || wide * frame.cell < 1040) return <Panel title={t('transfers')} label={t('transfers')} onClose={() => go(who ? { at: 'wallet', who, part: 'all' } : { at: 'land' })} at={frame.phone ? undefined : () => [Math.round((frame.columns - Math.min(wide, 28)) / 2), r, Math.min(wide, 28), h]} full>{page.failed ? <Failed again={page.again} /> : !page.value ? <Waits /> : <>{list.map((one) => <TransferLine key={one.hash} one={one} of={who ? own?.address ?? '' : undefined} />)}{page.next && <More onPress={page.next} busy={page.busy} />}</>}</Panel>;
  return <Cut at={[left, r, wide, h]} className="table"><section aria-label={t('transfers')} className="table-page">
    <header className="panel-head"><SignButton name="cross" label={t('close')} size={18} onPress={() => go(who ? { at: 'wallet', who, part: 'all' } : { at: 'land' })} /><h2>{t('transfers')}</h2>{own && <Who address={own.address} plain />}<span className="table-count">{page.total !== null && `${count(page.total, language)} ${t('total')}`}</span></header>
    {page.failed ? <Failed again={page.again} /> : !page.value ? <Waits /> : <div role="table" aria-label={t('transfers')} className="table-rows"><div role="rowgroup"><div className="row is-head" role="row">{(['when', 'what', 'from', 'to', 'amount', 'fee', 'block', 'confirmed', 'sign'] as const).map((name) => <span key={name} role="columnheader">{t(name)}</span>)}</div></div><div ref={soft} className="table-scroll" tabIndex={0} role="rowgroup">
      {list.map((one) => <div key={one.hash} className="row" role="row"><span role="cell" title={exactly(one.at, language)}>{ago(one.at, language)}</span><span role="cell">{t(`kind.${one.kind}`)}</span><span role="cell"><Who address={one.from} /></span><span role="cell">{one.from === one.to ? '—' : <Who address={one.to} />}</span><span role="cell">{one.kind === 'nft' ? 'NFT' : amount(one.token, one.amount)}</span><span role="cell">{exact(one.fee, 6, language)}</span><span role="cell"><button type="button" className="is-link" onClick={() => go({ at: 'block', block: one.block })}>{count(one.block, language)}</button></span><span role="cell"><Petals grade={one.grade} /></span><span role="cell"><button type="button" className="is-link" onClick={() => go({ at: 'transfer', hash: one.hash })}>{shortOf(one.hash, 4)}</button></span></div>)}{(!list.length || page.next) && <div role="row" className="row-more"><span role="cell">{page.next ? <More onPress={page.next} busy={page.busy} /> : <span className="note">{t('noTransfers')}</span>}</span></div>}</div></div>}</section></Cut>;
}
export function More({ onPress, busy }: { onPress: () => void; busy: boolean }) { const { t } = useWords(); return <button type="button" className="more" disabled={busy} onClick={onPress}><Sign name="down" size={18} /><span>{t('more')}</span></button>; }
/** What something is, on the left, and what it is here, on the right. */
export function Fact({ name, children }: { name: string; children: ReactNode }) { return <div className="fact"><dt>{name}</dt><dd>{children}</dd></div>; }

/** One transfer alone, and how far it is confirmed. */
export function One({ hash }: { hash: string }) {
  const { t, language } = useWords(); const { status } = useNetwork(); const { value, failed, again } = useAsk(`transfer ${hash}`, (source) => source.transfer(hash), Math.floor((status?.block ?? 0) / 4)); const tokens = useTokens(); const apps = useApps(); const who = useCubes(value ? [value.from, value.to] : []);
  useEffect(() => { if (!value) return; const [a, b] = [who(value.from), who(value.to)]; if (a.x !== undefined && b.x !== undefined) stage.happen({ block: value.block, at: value.at, producer: null, transfers: [value] }); }, [value?.hash]); // eslint-disable-line react-hooks/exhaustive-deps
  const token = tokens.find(({ id }) => id === value?.token); const app = apps.find(({ id }) => id === value?.app);
  return <Panel title={value ? t(`kind.${value.kind}`) : t('transfers')} label={t('transfers')} onClose={() => go({ at: 'land' })}>{failed ? <Failed again={again} /> : value === undefined ? <Waits /> : value === null ? <p className="note">{t('nothing')}</p> : <>
    <p className="large"><b>{value.kind === 'nft' ? 'NFT' : amountOf(value.amount, token?.decimals ?? 6, language)}</b> {value.kind !== 'nft' && <span>{token?.symbol ?? value.token}</span>}</p>
    <div className="between"><Who address={value.from} />{value.from !== value.to && <><Sign name="send" size={18} className="between-way" />{app ? <button type="button" className="who" onClick={() => go({ at: 'ecosystem', of: 'all' })}><AppSign app={app} /><span>{app.name}</span></button> : <Who address={value.to} />}</>}</div>
    <ol className="grades">{GRADES.map((grade, i) => <li key={grade} className={i <= GRADES.indexOf(value.grade) ? 'is-done' : ''}><Petals grade={grade} /><span>{t(`grade.${grade}`)}</span></li>)}</ol>
    <dl><Fact name={t('when')}>{exactly(value.at, language)}</Fact><Fact name={t('block')}><button type="button" className="is-link" onClick={() => go({ at: 'block', block: value.block })}>{count(value.block, language)}</button></Fact><Fact name={t('amount')}>{value.kind === 'nft' ? '—' : `${exact(value.amount, token?.decimals ?? 6, language)} ${token?.symbol ?? value.token}`}</Fact><Fact name={t('fee')}>{exact(value.fee, 6, language)} BUD</Fact>{value.nft && <Fact name="NFT"><button type="button" className="is-link" onClick={() => value.nft && go({ at: 'nft', id: value.nft })}>#{value.nft}</button></Fact>}<Fact name={t('sign')}><span className="mono">{shortOf(value.hash, 7)}</span><Copy text={value.hash} label={t('copy')} /></Fact></dl></>}</Panel>;
}

/** A block: who made it, and what is in it. */
export function BlockOf({ block }: { block: number }) {
  const { t, language } = useWords(); const { status } = useNetwork(); const { value, failed, again } = useAsk(`block ${block}`, (source) => source.block(block), Math.floor((status?.block ?? 0) / 4)); const move = (by: number) => go({ at: 'block', block: Math.max(0, block + by) }, { instead: true });
  return <Panel title={<>{t('block')} <span className="figure">{count(block, language)}</span></>} label={`${t('block')} ${block}`} onClose={() => go({ at: 'land' })} actions={<><SignButton name="tip" className="is-left" label={`${block - 1}`} size={16} onPress={() => move(-1)} /><SignButton name="tip" className="is-right" label={`${block + 1}`} size={16} onPress={() => { if (!status || block < status.block) move(1); }} /></>}>{failed ? <Failed again={again} /> : value === undefined ? <Waits /> : value === null ? <p className="note">{t('nothing')}</p> : <>
    <dl><Fact name={t('when')}>{exactly(value.at, language)}</Fact>{value.producer && <Fact name={t('maker')}><Who address={value.producer} /></Fact>}<Fact name={t('confirmed')}><Petals grade={value.grade} /><span>{t(`grade.${value.grade}`)}</span></Fact><Fact name={t('sign')}><span className="mono">{shortOf(value.hash, 7)}</span><Copy text={value.hash} label={t('copy')} /></Fact></dl>
    <h3 className="part-head">{t('transfers')}</h3>{value.transfers.length ? value.transfers.map((one) => <TransferLine key={one.hash} one={one} />) : <p className="note">{t('noneInBlock')}</p>}</>}</Panel>;
}
