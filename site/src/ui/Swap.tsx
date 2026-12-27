/**
 * Participation: from the token of one network to that of another. The page
 * reckons and shows the way; it has no wallet, so nothing is sent from here.
 */
import { useEffect, useMemo, useState } from 'react';
import { BUD, percent } from '../../../shared/amounts.ts';
import { GRADES, type Token } from '../../../shared/types.ts';
import { useNetwork } from '../net/network.ts';
import { useTokens } from '../net/known.ts';
import { Sign } from '../own/Sign.tsx';
import { go } from '../store.ts';
import { useWords } from '../words.ts';
import { Cut, Petals, TokenSign, useClear, useFrame, useRows, Waits } from './bits.tsx';
import { planOf } from './plan.ts';
import { Title } from './Title.tsx';

/** `1.250,5` and `1,250.5` are both read; a mark alone is the point. */
function numberOf(text: string): number | null { const bare = text.replace(/\s/g, ''); if (!bare) return null; const last = Math.max(bare.lastIndexOf(','), bare.lastIndexOf('.')); const plain = last < 0 ? bare : bare.slice(0, last).replace(/[.,]/g, '') + '.' + bare.slice(last + 1); return /^\d*\.?\d*$/.test(plain) && plain !== '.' ? Number(plain) : null; }
export function Swap() {
  const frame = useFrame(); const tokens = useTokens(); const { t, language } = useWords(); const { status } = useNetwork(); const [pair, setPair] = useState<[string, string]>(['ETH', BUD]); const [amount, setAmount] = useState('1'); const [choosing, setChoosing] = useState<0 | 1 | null>(null); const [asked, setAsked] = useState(false); const [inner, rows] = useRows(frame?.cell ?? 30);
  useClear(); useEffect(() => { if (tokens.length && !tokens.some((one) => one.id === pair[0])) setPair([tokens.find((one) => one.id !== BUD)?.id ?? BUD, BUD]); }, [tokens, pair]); useEffect(() => { setAsked(false); }, [pair, amount]);
  const alone = tokens.length === 1; const [give, take] = useMemo(() => pair.map((id, i) => (alone && i ? undefined : tokens.find((one) => one.id === id))), [pair, tokens, alone]); const n = numberOf(amount); const rate = give?.price != null && take?.price ? give.price / take.price : null; const write = (value: number) => new Intl.NumberFormat(language, { maximumFractionDigits: value >= 1000 ? 0 : value >= 1 ? 2 : 6 }).format(value); if (!frame) return null; const { mid, first } = planOf(frame);
  const wide = frame.phone ? 16 : Math.max(14, Math.round(440 / frame.cell)); const high = frame.low ? Math.min(frame.rows - 5, rows) : Math.max(6, rows); const top = frame.phone ? first : frame.low ? 3 : Math.max(first, Math.round((frame.rows - high) / 2) - 1); const choose = (id: string) => { if (choosing === null) return; setPair((had) => { const next: [string, string] = [...had]; const other = choosing ? 0 : 1; if (next[other] === id) next[other] = next[choosing]; next[choosing] = id; return next; }); setChoosing(null); };
  const pick = (which: 0 | 1, token: Token | undefined) => <button type="button" className="swap-token" disabled={alone} aria-expanded={choosing === which} aria-label={`${t('chooseToken')}: ${token?.symbol ?? ''}`} onClick={() => setChoosing(choosing === which ? null : which)}>{token && <TokenSign token={token} />}<b>{token?.symbol ?? '—'}</b><Sign name="tip" size={14} className="is-down-sign" /></button>;
  return <><Title word="participation" onClose={() => go({ at: 'land' })} /><Cut at={[Math.round(mid - wide / 2) + (frame.low ? 2 : 0), top, wide, high]} className="swap comes"><section ref={inner} aria-label={t('kind.swap')} className="swap-page">{!tokens.length ? <Waits /> : choosing !== null ? <><h3 className="part-head">{t('chooseToken')}</h3><ul>{tokens.map((one) => <li key={one.id}><button type="button" className="line" aria-selected={pair[choosing] === one.id} onClick={() => choose(one.id)}><TokenSign token={one} /><b>{one.symbol}</b><span className="line-more">{one.name}</span><span className="line-end">{one.price === null ? '—' : `${write(one.price)} BUD`}</span></button></li>)}</ul></> : <>
    <div className="swap-side"><label htmlFor="swap-give">{t('give')}</label><div><input id="swap-give" type="text" inputMode="decimal" autoComplete="off" value={amount} maxLength={16} aria-invalid={amount !== '' && n === null} onChange={(event) => setAmount(event.target.value)} />{pick(0, give)}</div></div>
    <div className="swap-turn"><button type="button" disabled={alone} aria-label={t('swapTurn')} title={t('swapTurn')} onClick={() => setPair(([a, b]) => [b, a])}><Sign name="swap" size={26} /></button></div>
    <div className="swap-side"><label htmlFor="swap-take">{t('take')}</label><div><output id="swap-take" htmlFor="swap-give">{n !== null && rate !== null ? write(n * rate) : '—'}</output>{pick(1, take)}</div></div>
    <p className="swap-rate">{rate !== null && give && take ? <><span>1 {give.symbol} = {write(rate)} {take.symbol}</span>{give.week !== null && give.id !== BUD && <span className={give.week < 0 ? 'is-down' : ''}>{give.week > 0 ? '+' : ''}{percent(give.week, language)} · {t('week')}</span>}</> : t(alone ? 'oneOnly' : 'noRate')}</p>
    {!alone && <><div className="swap-way" aria-label={t('swapHow')}><span>{give?.name}</span><span className="swap-grades">{GRADES.map((grade) => <Petals key={grade} grade={grade} />)}</span><span>{take?.name}</span></div><p className="note">{t('swapSays')}</p></>}
    <div className="does"><button type="button" className="button" disabled={!n || rate === null} onClick={() => setAsked(true)}>{t('swapMake')}</button></div>{asked && <p className="note" role="status">{t(status?.example ? 'swapExample' : 'swapSoon')}</p>}</>}</section></Cut></>;
}
