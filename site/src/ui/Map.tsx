/**
 * The two maps. For a wallet: to whom it sent something and from whom it got
 * something. A stone opens that wallet and whom it leads to; a line shows what
 * went between the two. For a token: everybody who holds it, each stone as
 * large as the share.
 */
import { useEffect, useMemo, useState } from 'react';
import { amountOf, BUD, count, percent, shortOf } from '../../../shared/amounts.ts';
import type { Cube, Tie } from '../../../shared/types.ts';
import { useAsk, useNetwork } from '../net/network.ts';
import { learn, useApps, useTokens } from '../net/known.ts';
import { Sign } from '../own/Sign.tsx';
import type { Hole } from '../own/ground.ts';
import { go } from '../store.ts';
import { branch, heaps, round } from '../stones/layout.ts';
import { Stones, type Line, type Stone } from '../stones/Stones.tsx';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { CubeSign, Cut, Failed, nameOf, TokenSign, useClear, useFrame, Waits } from './bits.tsx';
import { Panel } from './Panel.tsx';
import { planOf, type Plan } from './plan.ts';
import { TransferLine, useAmount } from './Transfers.tsx';
import type { Frame } from '../world/frame.ts';

/** The clearing the stones lie in, and where the panel is beside it. */
const roomOf = (frame: Frame, plan: Plan): { clearing: Hole; panel?: (most: Hole, rows: number) => Hole } => (frame.phone ? { clearing: [0, 6, frame.columns, frame.rows - 21], panel: (_, rows) => [1, frame.rows - 14, 16, Math.min(10, rows)] } : frame.low ? { clearing: [1, 3, frame.columns - plan.side - 2, frame.rows - 9] } : { clearing: [2, 5, frame.columns - plan.side - 3, frame.rows - 13] });
type Over = { id: string; x: number; y: number; size: number } | null;
/** What is said of a stone under the pointer: beside it, on the ground of the clearing. */
function Said({ over, title, more }: { over: Over; title: string; more: string }) { const frame = useFrame(); if (!over || !frame) return null; if (!over.size) return <div className="said is-line" style={{ left: over.x, top: over.y - 24 }} aria-hidden="true"><b>{more}</b><span>{title}</span></div>; const right = over.x + over.size * 0.8 + 180 < frame.width; return <div className={`said${right ? '' : ' is-left'}`} style={{ left: over.x + (right ? 1 : -1) * (over.size * 0.78 + 6), top: over.y }} aria-hidden="true"><b>{more}</b><span>{title}</span></div>; }
const MOST = 26;

export function WalletMap({ who, other }: { who: string; other: string | null }) {
  useClear(); const frame = useFrame(); const { t, language } = useWords(); const wallet = useAsk(`wallet ${who}`, (source) => source.wallet(who)); const ties = useAsk(`ties ${who}`, (source) => source.ties(who)); const apps = useApps(); const amount = useAmount(); const [over, setOver] = useState<Over>(null); const [real, setReal] = useState(false); const [line, setLine] = useState<string | null>(null); const [near, setNear] = useState<string | null>(null);
  const address = wallet.value?.cube.address ?? ''; const list = useMemo(() => (ties.value ?? []).slice(0, MOST), [ties.value]); const keyOf = (tie: Tie) => `${tie.who.address}${tie.app ? ` ${tie.app}` : ''}`; const chosen = other ? list.find((tie) => tie.who.address === other || tie.who.name === other) ?? null : null; const chosenKey = chosen ? keyOf(chosen) : null; const beyond = useAsk(chosen ? `ties ${chosen.who.address}` : null, (source) => source.ties(chosen?.who.address ?? ''));
  useEffect(() => { learn((ties.value ?? []).map((tie) => tie.who)); }, [ties.value]); useEffect(() => { if (other) setReal(true); setLine(null); }, [other]);
  const drawn = useMemo(() => {
    const most = Math.max(1, ...list.map((tie) => tie.out + tie.in)); const laid = round(list.map((tie) => (tie.out + tie.in) / most)); const stones: Stone[] = [{ id: address || 'middle', x: 0, y: 0, size: 2.9, shape: -1, middle: true }, ...laid.map((one, i) => ({ ...one, id: keyOf(list[i]) }))]; const lines: Line[] = list.map((tie) => ({ id: `line ${keyOf(tie)}`, from: address || 'middle', to: keyOf(tie), thick: (tie.out + tie.in) / most }));
    const at = chosenKey ? stones.find((one) => one.id === chosenKey) : null; if (at && beyond.value) { const more = beyond.value.filter((tie) => tie.who.address !== address && !stones.some((one) => one.id.startsWith(tie.who.address))).slice(0, 6); branch(stones, at, more.length).forEach((one, i) => { const id = `far ${more[i].who.address}`; stones.push({ ...one, id, late: 0.06 + i * 0.05 }); lines.push({ id: `line ${id}`, from: at.id, to: id, thick: 0.1, branch: true }); }); }
    return { stones, lines };
  }, [list, address, chosenKey, beyond.value]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!frame) return null; const plan = planOf(frame); const { clearing, panel } = roomOf(frame, plan); const cube = wallet.value?.cube; const whoOf = (id: string): Pick<Cube, 'address' | 'name'> | null => list.find((tie) => keyOf(tie) === id)?.who ?? beyond.value?.find((tie) => `far ${tie.who.address}` === id)?.who ?? (cube && id === cube.address ? cube : null);
  const press = (id: string | null) => { if (!id) { setLine(null); if (other) go({ at: 'map', who, other: null }); else setReal(false); return; } setReal(true); if (id.startsWith('line ')) { const to = id.slice(5); if (to.startsWith('far ')) { go({ at: 'map', who: to.slice(4), other: null }); return; } setLine(to); return; } if (id.startsWith('far ')) { const next = whoOf(id); if (next) go({ at: 'map', who: next.name ?? next.address, other: null }); return; } if (id === cube?.address) { go({ at: 'wallet', who, part: 'all' }); return; } const next = whoOf(id); if (next) go({ at: 'map', who, other: next.name ?? next.address }); };
  const tieOver = over ? list.find((tie) => keyOf(tie) === over.id.replace(/^line /, '')) : undefined; const overWho = over ? whoOf(over.id.replace(/^line /, '')) : null; const appOf = (id: string | null) => apps.find((one) => one.id === id)?.name; const lineTie = line ? list.find((tie) => keyOf(tie) === line) : null;
  return <>
    <Cut at={clearing} className="clearing comes">{ties.value && wallet.value ? list.length ? <Stones stones={drawn.stones} lines={drawn.lines} real={real} over={near ?? over?.id ?? null} chosen={line ? `line ${line}` : chosenKey} label={`${t('whom')}: ${cube ? nameOf(cube) : who}`} onOver={(id, at) => setOver(id && at ? { id, ...at } : null)} onPress={press} /> : <p className="note is-middle">{t('noTies')}</p> : !ties.failed && <div className="is-middle"><Waits /></div>}</Cut>
    <Said over={over && over.id === chosenKey ? null : over} title={tieOver?.app ? appOf(tieOver.app) ?? '' : overWho ? nameOf(overWho) : ''} more={tieOver ? `${count(tieOver.out + tieOver.in, language)} ${t('count')}` : overWho ? t('wallet') : ''} />
    <Panel key={chosenKey ?? line ?? 'all'} at={panel} title={lineTie ? t('betweenThem') : chosen ? nameOf(chosen.who) : cube ? nameOf(cube) : t('whom')} label={t('whom')} onClose={() => go({ at: 'wallet', who, part: 'all' })} onBack={line ? () => setLine(null) : chosen ? () => go({ at: 'map', who, other: null }) : undefined}>
      {ties.failed || wallet.failed ? <Failed again={() => { ties.again(); wallet.again(); }} /> : wallet.value === null ? <p className="note">{t('noSuch')}</p> : lineTie || chosen ? <Between who={address} tie={(lineTie ?? chosen) as Tie} onOpen={() => go({ at: 'wallet', who: (lineTie ?? chosen)?.who.name ?? (lineTie ?? chosen)?.who.address ?? '', part: 'all' })} /> : <><p className="note">{t('mapWallet')}</p>
        <ul className="ties">{list.map((tie) => <li key={keyOf(tie)}><button type="button" className="line" onClick={() => press(keyOf(tie))} onPointerEnter={() => setNear(keyOf(tie))} onPointerLeave={() => setNear(null)} onFocus={() => setNear(keyOf(tie))} onBlur={() => setNear(null)}><CubeSign role={tie.who.role} empty={tie.who.empty} /><b>{tie.app ? appOf(tie.app) : nameOf(tie.who)}</b><span className="ties-ways">{tie.out > 0 && <span title={t('sent')}><Sign name="send" size={14} />{count(tie.out, language)}</span>}{tie.in > 0 && <span className="is-in" title={t('got')}><Sign name="send" size={14} />{count(tie.in, language)}</span>}</span><span className="line-end">{amount(BUD, (BigInt(tie.sent) + BigInt(tie.got)).toString())}</span></button></li>)}</ul></>}</Panel></>;
}
/** What went between two wallets, one after another. */
function Between({ who, tie, onOpen }: { who: string; tie: Tie; onOpen: () => void }) {
  const { t, language } = useWords(); const amount = useAmount(); const page = useAsk(`between ${who} ${tie.who.address}`, (source) => source.transfers({ who, other: tie.who.address }));
  return <><div className="between-sums"><p><span className="is-soft">{t('sent')}</span><b>{amount(BUD, tie.sent)}</b><span className="is-soft">{count(tie.out, language)} {t('count')}</span></p><p><span className="is-soft">{t('got')}</span><b>{amount(BUD, tie.got)}</b><span className="is-soft">{count(tie.in, language)} {t('count')}</span></p></div>{page.failed ? <Failed again={page.again} /> : page.value === undefined ? <Waits /> : page.value.list.map((one) => <TransferLine key={one.hash} one={one} of={who} />)}<button type="button" className="button is-line" onClick={onOpen}>{nameOf(tie.who)}</button></>;
}

export function TokenMap({ token: id }: { token: string }) {
  useClear(); const frame = useFrame(); const { t, language } = useWords(); const { status } = useNetwork(); const asked = useAsk(`holders ${id}`, (source) => source.holders(id)); const tokens = useTokens(); const [over, setOver] = useState<Over>(null); const [real, setReal] = useState(false); const [chosen, setChosen] = useState<string | null>(null); const [near, setNear] = useState<string | null>(null); const token = asked.value?.token ?? tokens.find((one) => one.id.toLowerCase() === id.toLowerCase());
  const holders = useMemo(() => asked.value?.holders ?? [], [asked.value]); useEffect(() => { learn(holders.map((one) => one.who)); }, [holders]); useEffect(() => { setChosen(null); setReal(false); }, [id]);
  const drawn = useMemo(() => { const ties = asked.value?.ties ?? []; const laid = heaps(holders.map((one) => one.share), ties); const most = Math.max(1, ...ties.map(([, , times]) => times)); const pairs = new Map<string, Line>(); for (const [a, b, times] of ties) { const key = a < b ? `${a} ${b}` : `${b} ${a}`; const had = pairs.get(key); pairs.set(key, { id: `line ${key}`, from: holders[a].who.address, to: holders[b].who.address, thick: Math.min(1, (had?.thick ?? 0) + times / most) }); } return { stones: laid.map((one, i): Stone => ({ ...one, id: holders[i].who.address })), lines: [...pairs.values()] }; }, [holders, asked.value]);
  if (!frame) return null; const plan = planOf(frame); const { clearing, panel } = roomOf(frame, plan); const of = (address: string | null) => holders.find((one) => one.who.address === address); const overOne = of(over?.id ?? null); const one = of(chosen); const press = (key: string | null) => { if (!key) { setChosen(null); setReal(false); return; } setReal(true); if (key.startsWith('line ')) return; if (chosen === key) { const who = of(key)?.who; if (who) go({ at: 'wallet', who: who.name ?? who.address, part: 'all' }); return; } setChosen(key); };
  return <>
    <Cut at={clearing} className="clearing comes">{asked.value ? <Stones stones={drawn.stones} lines={drawn.lines} real={real} over={near ?? over?.id ?? null} chosen={chosen} label={`${token?.symbol ?? id}: ${count(holders.length, language)} ${t('holders')}`} onOver={(key, at) => setOver(key && at ? { id: key, ...at } : null)} onPress={press} /> : asked.value === null ? <p className="note is-middle">{t('nothing')}</p> : !asked.failed && <div className="is-middle"><Waits /></div>}</Cut>
    <Said over={overOne && over?.id !== chosen ? over : null} title={overOne ? nameOf(overOne.who) : ''} more={overOne ? percent(overOne.share, language) : ''} />
    <Panel key={id} at={panel} title={token ? <><TokenSign token={token} />{token.symbol}</> : id} label={token?.name ?? id} onClose={() => go({ at: 'land' })}>{asked.failed ? <Failed again={asked.again} /> : !token ? asked.value === null ? <p className="note">{t('nothing')}</p> : <Waits /> : <>
      {token.price !== null && token.id !== BUD && <p className="large"><b>{new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(token.price)}</b> <span>BUD</span></p>}
      <dl className="facts"><div className="fact"><dt>{t('ofNetwork')}</dt><dd>{token.name}</dd></div><div className="fact"><dt>{t('supply')}</dt><dd>{amountOf(token.supply, token.decimals, language)} {token.symbol}</dd></div><div className="fact"><dt>{t('holders')}</dt><dd>{count(token.holders, language)}</dd></div>{token.week !== null && token.id !== BUD && <div className="fact"><dt>{t('week')}</dt><dd className={token.week < 0 ? 'is-down' : ''}>{token.week > 0 ? '+' : ''}{percent(token.week, language)}</dd></div>}</dl>{status?.example && token.id !== BUD && <p className="note">{t('exampleSays')}</p>}
      {one && <button type="button" className="line is-chosen" onClick={() => go({ at: 'wallet', who: one.who.name ?? one.who.address, part: 'all' })}><CubeSign role={one.who.role} picked /><b>{nameOf(one.who)}</b><span className="line-more">{amountOf(one.amount, token.decimals, language)}</span><span className="line-end">{percent(one.share, language)}</span></button>}
      <h3 className="part-head">{t('largest')}</h3><p className="note">{t('mapToken')}</p><ul className="ties">{holders.map(({ who, amount, share }) => <li key={who.address}><button type="button" className={`line${chosen === who.address ? ' is-chosen' : ''}`} onClick={() => press(who.address)} onPointerEnter={() => setNear(who.address)} onPointerLeave={() => setNear(null)} onFocus={() => setNear(who.address)} onBlur={() => setNear(null)}><CubeSign role={who.role} /><b>{who.name ?? shortOf(who.address)}</b><span className="line-more">{amountOf(amount, token.decimals, language)}</span><span className="line-end">{percent(share, language)}</span></button></li>)}</ul></>}</Panel></>;
}
export { stage };
