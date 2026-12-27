/**
 * The search, sunk into the ground: his sparkle on the left, his half sparkle
 * on the right, and the field between them. The sparkle goes over from the
 * land to the map of stones and back, for whatever is looked at. Whoever
 * writes nothing yet is shown the tokens of all the networks that come
 * together here.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Found, Token } from '../../../shared/types.ts';
import { readAsked } from '../../../shared/asked.ts';
import { amountOf, count, percent, shortOf } from '../../../shared/amounts.ts';
import { useAsk, useNetwork } from '../net/network.ts';
import { useTokens } from '../net/known.ts';
import { go, now, useView, type View } from '../store.ts';
import { useWords, type Word } from '../words.ts';
import { AppSign, CubeSign, Cut, Failed, nameOf, SignButton, TokenSign, useFrame, useRows, useSoft, Waits } from './bits.tsx';
import { planOf } from './plan.ts';
import { Sign } from '../own/Sign.tsx';
import { Thing } from './Thing.tsx';

/** Where a found thing leads. */
export function wayOf(found: Found): View {
  switch (found.kind) {
    case 'wallet': return { at: 'wallet', who: found.who.name ?? found.who.address, part: 'all' }; case 'site': return found.who ? { at: 'wallet', who: found.who.name ?? found.who.address, part: 'all' } : { at: 'land' }; case 'token': return { at: 'token', token: found.token.id }; case 'app': return { at: 'ecosystem', of: 'all' };
    case 'nft': return { at: 'nft', id: found.nft.id }; case 'block': return { at: 'block', block: found.block }; case 'transfer': return { at: 'transfer', hash: found.transfer.hash }; case 'place': return found.who ? { at: 'wallet', who: found.who.name ?? found.who.address, part: 'all' } : { at: 'place', ...found.place };
  }
}
/** What stands in the field while something is open. */
export const saidOf = (view: View): string => { switch (view.at) { case 'wallet': case 'map': return view.who; case 'token': return view.token; case 'found': case 'nfts': return view.words; case 'block': return `#${view.block}`; case 'transfer': return shortOf(view.hash, 8); case 'place': case 'open': return `x ${view.x} y ${view.y}`; case 'transfers': return view.who ?? ''; default: return ''; } };
/** The other side of what is looked at: the land or the stones. */
const turned = (view: View): View | null => { switch (view.at) { case 'wallet': return { at: 'map', who: view.who, other: null }; case 'map': return { at: 'wallet', who: view.who, part: 'all' }; case 'token': return null; default: return { at: 'token', token: 'BUD' }; } };

/** What somebody surely means: the wallet of exactly this name, this token, or the only thing there is. */
function exactOf(list: readonly Found[], words: string): Found | undefined { const { address, name, plain } = readAsked(words); const rest = list.filter((one) => one.kind !== 'nft'); return rest.find((one) => (one.kind === 'wallet' && (one.who.address === address || one.who.name === (name ?? `${plain}.bud`))) || (one.kind === 'token' && one.token.symbol.toLowerCase() === plain)) ?? (list.length === 1 ? rest[0] : undefined); }

export function Search() {
  const frame = useFrame(); const view = useView(); const { t } = useWords(); const [words, setWords] = useState(() => saidOf(view)); const [open, setOpen] = useState(view.at === 'found'); const [at, setAt] = useState(-1); const field = useRef<HTMLInputElement>(null); const [writes, setWrites] = useState(false); const place = useRef<HTMLDivElement>(null); const [late, setLate] = useState(words); /** Asked for before the answer was there: it is opened as soon as it comes. */ const eager = useRef<string | null>(view.at === 'found' ? words.trim() : null);
  useEffect(() => { setWords(saidOf(view)); setLate(saidOf(view)); setOpen(view.at === 'found'); setAt(-1); }, [view]);
  useEffect(() => { const timer = window.setTimeout(() => setLate(words), 170); return () => window.clearTimeout(timer); }, [words]); useEffect(() => { setAt(-1); }, [late]);
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === '/' && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) { event.preventDefault(); field.current?.focus(); } }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, []);
  useEffect(() => { if (!open) return; const press = (event: PointerEvent) => { if (event.target instanceof Node && !place.current?.contains(event.target)) { setOpen(false); if (now().at === 'found') go({ at: 'land' }); } }; document.addEventListener('pointerdown', press); return () => document.removeEventListener('pointerdown', press); }, [open]);
  const plain = late.trim(); const own = plain !== '' && plain === saidOf(view) && view.at !== 'found'; const found = useAsk(open && plain && !own ? `search ${plain}` : null, (source) => source.search(plain)); const list = useMemo(() => found.value ?? [], [found.value]); const nfts = list.filter((one) => one.kind === 'nft'); const rest = list.filter((one) => one.kind !== 'nft'); useEffect(() => { if (!found.value || eager.current === null || eager.current !== plain) return; eager.current = null; const exact = exactOf(found.value, plain); if (exact) { setOpen(false); field.current?.blur(); go(wayOf(exact), { instead: now().at === 'found' }); } }, [found.value, plain]); if (!frame) return null; const { search } = planOf(frame);
  const take = (one: Found) => { eager.current = null; setOpen(false); field.current?.blur(); go(wayOf(one)); };
  const send = () => {
    const picked = rest[at]; if (picked) { take(picked); return; } const now_ = words.trim(); if (!now_) { field.current?.focus(); setOpen(true); return; } const asked = readAsked(now_); if (asked.place) { go({ at: 'place', ...asked.place }); setOpen(false); field.current?.blur(); return; }
    if (now_ === plain && found.value) { const exact = exactOf(list, now_); if (exact) { take(exact); return; } if (!rest.length && nfts.length) { setOpen(false); go({ at: 'nfts', words: now_ }); return; } }
    if (/^nft/.test(asked.plain)) { go({ at: 'nfts', words: '' }); setOpen(false); return; } eager.current = now_; setLate(now_); setOpen(true); go({ at: 'found', words: now_ }, { instead: view.at === 'found' });
  };
  const other = turned(view); const stones = view.at === 'map' || view.at === 'token';
  return <div ref={place} className="search">
    <Cut at={search} className="search-row" role="search">
      <SignButton name="sparkle" className="search-sparkle" on={stones} label={t(stones ? 'toLand' : 'toMap')} size={frame.phone ? 26 : 24} onPress={() => { if (view.at === 'token') go({ at: 'land' }); else if (other) go(other); }} />
      <div className="search-field"><input ref={field} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCapitalize="off" spellCheck={false} value={!writes && words === saidOf(view) && /^[0-9a-f]{64}$/.test(words) ? shortOf(words, frame.phone ? 9 : 14) : words} aria-label={t('searchSays')} role="combobox" aria-expanded={open} aria-controls="found" aria-activedescendant={at >= 0 ? `found-${at}` : undefined} onFocus={(event) => { setWrites(true); setOpen(true); const { currentTarget } = event; if (saidOf(view) === words && words) requestAnimationFrame(() => currentTarget.select()); }} onBlur={() => setWrites(false)} onChange={(event) => { eager.current = null; setWords(event.target.value); setOpen(true); }}
        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); send(); } else if (event.key === 'Escape') { event.stopPropagation(); if (words && words !== saidOf(view)) setWords(''); else { setOpen(false); event.currentTarget.blur(); if (view.at === 'found') go({ at: 'land' }); } } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { if (!rest.length) return; event.preventDefault(); setAt((had) => { const next = had + (event.key === 'ArrowDown' ? 1 : -1); return next < 0 ? rest.length - 1 : next >= rest.length ? 0 : next; }); } }} />{!words && <span className="search-hint" aria-hidden="true">{t('search')}</span>}</div>
      <SignButton name="send" className="search-send" on={words.trim() !== '' && open} label={t('find')} size={frame.phone ? 26 : 24} onPress={send} /></Cut>
    {open && !own && <Results plain={plain} waiting={found.value === undefined && plain !== ''} failed={found.failed} again={found.again} rest={rest} nfts={nfts} at={at} onTake={take} onNfts={() => { setOpen(false); go({ at: 'nfts', words: plain }); }} />}
  </div>;
}

const GROUP: Record<Found['kind'], Word> = { wallet: 'wallets', site: 'sites', token: 'tokens', app: 'apps', nft: 'nfts', block: 'blocks', transfer: 'transfers', place: 'places' };
function Results({ plain, waiting, failed, again, rest, nfts, at, onTake, onNfts }: { plain: string; waiting: boolean; failed: boolean; again: () => void; rest: Found[]; nfts: Found[]; at: number; onTake: (one: Found) => void; onNfts: () => void }) {
  const frame = useFrame(); const { t, language } = useWords(); const [inner, rows] = useRows(frame?.cell ?? 30); const soft = useSoft(); if (!frame) return null; const { found: [c, r, w, h] } = planOf(frame); const high = Math.min(h, Math.max(2, rows)); let i = -1; const groups: [Found['kind'], Found[]][] = []; for (const one of rest) { const last = groups.at(-1); if (last?.[0] === one.kind) last[1].push(one); else groups.push([one.kind, [one]]); }
  return <Cut at={[c, r, w, high]} ref={soft} className="found comes" id="found" role={rest.length || nfts.length ? 'listbox' : 'region'} aria-label={t('find')}><div className="found-inner" ref={inner}>
    {!plain ? <Market /> : failed ? <Failed again={again} /> : waiting ? <Waits /> : !rest.length && !nfts.length ? <div className="found-none"><p><b>{t('nothing')}</b></p><p>{t('nothingSays')}</p></div> : <>
      {groups.map(([kind, all]) => <div key={kind} role="group" aria-label={t(GROUP[kind])}><h3 className="found-head" aria-hidden="true">{t(GROUP[kind])}</h3>{all.map((one) => { i += 1; const own = i; return <button key={own} type="button" id={`found-${own}`} role="option" aria-selected={at === own} className="line" onClick={() => onTake(one)}><Row one={one} language={language} /></button>; })}</div>)}
      {nfts.length > 0 && <div role="group" aria-label={t('nfts')}><h3 className="found-head" aria-hidden="true">{t('nfts')}</h3><div className="found-nfts">{nfts.slice(0, frame.phone ? 3 : 6).map((one) => one.kind === 'nft' && <button key={one.nft.id} type="button" role="option" aria-selected="false" className="found-nft" title={one.nft.title} aria-label={one.nft.title} onClick={() => onTake(one)}><Thing nft={one.nft} /></button>)}<button type="button" role="option" aria-selected="false" className="found-all" onClick={onNfts}><Sign name="tip" size={20} /><span>{t('more')}</span></button></div></div>}</>}
  </div></Cut>;
}
function Row({ one, language }: { one: Found; language: 'tr' | 'en' }) {
  const { t } = useWords();
  switch (one.kind) {
    case 'wallet': return <><CubeSign role={one.who.role} empty={one.who.empty} /><b>{nameOf(one.who, 9)}</b><span className="line-end">x {one.who.x} y {one.who.y}</span></>;
    case 'site': return <><Sign name="page" size={20} /><b>{one.site.title}</b><span className="line-more">{one.site.name}</span><span className="line-end">{t(one.site.kind)}</span></>;
    case 'token': return <TokenLine token={one.token} />;
    case 'app': return <><AppSign app={one.app} /><b>{one.app.name}</b><span className="line-end">{t(`of.${one.app.category}`)}</span></>;
    case 'block': return <><CubeSign /><b>{t('block')} {count(one.block, language)}</b></>;
    case 'transfer': return <><Sign name="swap" size={20} /><b>{shortOf(one.transfer.hash, 10)}</b><span className="line-end">{t(`kind.${one.transfer.kind}`)}</span></>;
    case 'place': return <><CubeSign role={one.who?.role ?? 'person'} empty={!one.who} /><b>x {one.place.x} y {one.place.y}</b><span className="line-end">{one.who ? nameOf(one.who) : t('placeFree')}</span></>;
    default: return null;
  }
}
function TokenLine({ token }: { token: Token }) {
  const { language } = useWords(); return <><TokenSign token={token} /><b>{token.symbol}</b><span className="line-more">{token.name}</span><span className="line-number">{token.price === null ? '—' : token.id === 'BUD' ? '1' : new Intl.NumberFormat(language, { maximumFractionDigits: token.price < 10 ? 2 : 0 }).format(token.price)}</span><span className={`line-week${(token.week ?? 0) < 0 ? ' is-down' : ''}`}>{token.week === null || token.id === 'BUD' ? '' : `${token.week > 0 ? '+' : ''}${percent(token.week, language)}`}</span><span className="line-end">{amountOf(token.supply, token.decimals, language)}</span></>;
}
/** What is on all the networks that come together here, each with its price in BUD. */
function Market() {
  const tokens = useTokens(); const { t } = useWords(); const { status } = useNetwork(); if (!tokens.length) return <Waits />;
  return <div className="tokens-all"><div className="line is-head"><span /><span>{t('tokens')}</span><span className="line-more" /><span className="line-number">{t('perBud')}</span><span className="line-week">{t('week')}</span><span className="line-end">{t('supply')}</span></div>{tokens.map((token) => <button key={token.id} type="button" className="line" onClick={() => go({ at: 'token', token: token.id })}><TokenLine token={token} /></button>)}{status?.example && <p className="note">{t('exampleSays')}</p>}</div>;
}
