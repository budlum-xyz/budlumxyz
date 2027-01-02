/**
 * The search. The sparkle at its beginning goes behind the ground, to the
 * stones of whatever is looked at; as long as something is open it is the
 * cross, and leads one step back. What is found stands under it as itself.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { readAsked } from '../../../shared/asked.ts';
import type { Found } from '../../../shared/types.ts';
import { useTokens } from '../net/known.ts';
import { useAsk } from '../net/network.ts';
import { WORDS } from '../art/drawings.ts';
import { Picture } from './Picture.tsx';
import { GARDEN, leadsTo, nameOf, plain, signOf } from '../pictures.ts';
import { back, go, now, useView, type View } from '../store.ts';
import { placeText, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import type { Hole } from '../world/frame.ts';
import { pressed } from './flies.ts';
import { Filling, letters, Press, Put, Say, tightOf, TokenSign, useFrame, useHoles, useRaised, useStage, wideOf, Who, Written } from './bits.tsx';

/** Where a found thing leads. */
export function wayOf(found: Found): View {
  switch (found.kind) {
    case 'wallet': return { at: 'wallet', who: found.who.name ?? found.who.address, part: 'all' }; case 'token': return { at: 'token', token: found.token.id, near: null }; case 'app': return { at: 'ecosystem', id: found.app.id === GARDEN.id ? null : found.app.id }; case 'nft': return { at: 'go', id: found.nft.id }; case 'transfer': return { at: 'transfer', hash: found.transfer.hash, who: null };
    case 'site': return found.who ? { at: 'wallet', who: found.who.name ?? found.who.address, part: 'all' } : { at: 'land' }; case 'place': return found.who ? { at: 'wallet', who: found.who.name ?? found.who.address, part: 'all' } : { at: 'place', ...found.place }; default: return { at: 'land' };
  }
}
const titled = (who: string) => (/^[0-9a-f]{64}$/.test(who) ? `${who.slice(0, 9)}…${who.slice(-7)}` : nameOf({ name: who, address: who }));
/** What stands in the field while something is open. */
export const saidOf = (view: View): string => { switch (view.at) { case 'map': return titled(view.near ?? view.who); case 'token': return view.near ? titled(view.near) : view.token; case 'wallet': return titled(view.who); case 'place': case 'open': return placeText(view.x, view.y); case 'found': return view.words; default: return ''; } };
/** Only behind the ground the field says who one is with: before it, the page itself does. */
const shownOf = (view: View) => (view.at === 'map' || view.at === 'token' || view.at === 'found' ? saidOf(view) : '');
/** Whose stones the sparkle leads to. */
const behindOf = (view: View): View | null => { switch (view.at) { case 'land': return { at: 'token', token: 'BUD', near: null }; case 'wallet': return { at: 'map', who: view.who, near: null }; case 'transfer': return view.who ? { at: 'map', who: view.who, near: null } : { at: 'token', token: 'BUD', near: null }; default: return null; } };
/** What somebody surely means: the wallet of exactly this name, this token, or the only thing there is. */
function exactOf(list: readonly Found[], words: string): Found | undefined { const { address, name, plain: word } = readAsked(words); const is = (one: Found) => (one.kind === 'wallet' && (one.who.address === address || one.who.name === (name ?? word))) || (one.kind === 'token' && one.token.symbol.toLowerCase() === word); return list.find(is) ?? list.find((one) => one.kind === 'wallet' && one.who.name !== null && plain(one.who.name) === plain(word)) ?? (list.length === 1 ? list[0] : undefined); }
/** What is shown, and in which order: people first, unless it is called exactly so. */
const ORDER: readonly Found['kind'][] = ['wallet', 'place', 'token', 'nft', 'app', 'transfer']; const SHOWN = new Set<Found['kind']>(ORDER);
function sorted(list: readonly Found[], words: string): Found[] { const exact = exactOf(list, words); return [...list].sort((a, b) => Number(b === exact) - Number(a === exact) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)); }

export function Search() {
  const frame = useFrame(); const view = useView(); const { t } = useWords(); const tokens = useTokens(); const phone = frame?.phone ?? false; const said = shownOf(view); const [words, setWords] = useState(said); const [late, setLate] = useState(said); const [writes, setWrites] = useState(false); const [typed, setTyped] = useState(view.at === 'found'); const [at, setAt] = useState(-1); const field = useRef<HTMLInputElement>(null); const eager = useRef<string | null>(view.at === 'found' ? said.trim() : null); const rows_ = useRef<readonly Found[]>([]);
  useEffect(() => { setWords(said); setLate(said); setTyped(view.at === 'found'); setAt(-1); }, [view, said]); useEffect(() => { const timer = window.setTimeout(() => setLate(words), 130); return () => window.clearTimeout(timer); }, [words]); useEffect(() => { setAt(-1); }, [late]);
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === '/' && !(event.target instanceof HTMLInputElement)) { event.preventDefault(); field.current?.focus(); } }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, []);
  const asks = typed ? late.trim() : ''; const found = useAsk(asks ? `search ${asks}` : null, (source) => source.search(asks)); /** What was found last stays until the next answer is there. */ const last = useRef<readonly Found[]>([]); if (found.value || !asks) last.current = found.value ?? []; const heard = last.current; const list = useMemo(() => sorted(heard.filter((one) => SHOWN.has(one.kind)), asks), [heard]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Nothing has come yet, and one waits for it already. */
  const quiet = Boolean(asks) && found.value === undefined; const [waits, setWaits] = useState(false); useEffect(() => { if (!quiet) { setWaits(false); return; } const timer = window.setTimeout(() => setWaits(true), 420); return () => window.clearTimeout(timer); }, [quiet, asks]);
  const none = Boolean(asks) && found.value !== undefined && !list.length;
  const front = view.at === 'land' || view.at === 'found'; const awake = asks && front && list.length ? list.flatMap((one) => (one.kind === 'wallet' ? [one.who.address] : one.kind === 'place' && one.who ? [one.who.address] : [])).join() : null; useEffect(() => { if (awake === null) return; stage.only(awake ? awake.split(',') : []); return () => stage.only(null); }, [awake]);
  const take = (one: Found) => { const i = rows_.current.indexOf(one); if (i >= 0) pressed(document.getElementById(`found-${i}`)); eager.current = null; setTyped(false); field.current?.blur(); go(wayOf(one), { instead: now().at === 'found' }); };
  useEffect(() => { if (!found.value || eager.current === null || eager.current !== asks) return; eager.current = null; const exact = exactOf(list, asks); if (exact) take(exact); }, [found.value, asks]); // eslint-disable-line react-hooks/exhaustive-deps
  const up = useRaised(writes); /** The words of a wallet are written in this place: then they have it. */ const elsewhere = useStage((shown) => shown.writes); const open = typed && words.trim() !== '';
  // On a phone what is found stands over the field, on a wide page under it.
  /** How much room a row needs: what is found, and what says that it is an example. */ const longOf = (one: Found, big: number, small: number) => titleOf(one).length * big + (isExample(one) ? (t(one.kind === 'nft' || one.kind === 'token' ? 'example' : 'exampleWallet').length + 3) * small : 0);
  const row = phone ? 27 - up : 3; const most = frame ? (phone ? Math.max(1, Math.min(6, Math.floor((row + frame.rows - 32 - 4) / 2))) : Math.max(1, Math.min(7, Math.floor((frame.rows - 9) / 2)))) : 1; const rows = open ? list.slice(0, most) : []; rows_.current = rows; const turns = open && waits && !rows.length;
  const tight = tightOf(frame) * 60; const other = behindOf(view); const steps = !other || (open && view.at === 'land'); const holes = (phone ? [['bl', [[1, row, 14, 1], ...rows.map((one, i): Hole => [1, row - 3 - i * 2, Math.min(14, 4 + Math.ceil(longOf(one, 0.52, 0.38))), 2]), ...(turns ? [[1, row - 3, 2, 2] as Hole] : none && open ? [[1, row - 2, 6, 1] as Hole] : [])]]] : [['tc', [[21 + tight / 60, 3, 22 - tight / 30, 1], ...(turns ? [[23 + tight / 60, 5, 2, 2] as Hole] : none && open ? [[22 + tight / 60, 5, 6, 1] as Hole] : rows.map((one, i): Hole => [23 + tight / 60, 5 + i * 2, Math.min(16, 4 + Math.ceil(longOf(one, 0.42, 0.29))), 2]))]]]) as Parameters<typeof useHoles>[1]; const gives = useStage((shown) => shown.gives); useHoles('search', elsewhere || gives ? null : holes, (c, r, f) => (phone ? null : r <= 3 ? 0 : (c - f.columns / 2 + 9) * 0.018 + Math.max(0, r - 5) * 0.02)); const lists = rows.length > 0 || turns; useEffect(() => { stage.finds(lists); }, [lists]); if (!frame || elsewhere) return null;
  const send = () => {
    const plain_ = words.trim(); const picked = plain_ === asks && found.value ? rows[at] : undefined; if (picked) { take(picked); return; } if (!plain_ || !typed) { field.current?.focus(); return; } const asked = readAsked(plain_); if (asked.place) { setTyped(false); field.current?.blur(); go({ at: 'place', ...asked.place }); return; }
    if (found.value && plain_ === asks) { const exact = exactOf(list, plain_); if (exact) { take(exact); return; } } eager.current = plain_; setLate(plain_); field.current?.blur(); go({ at: 'found', words: plain_ }, { instead: view.at === 'found' });
  };
  const step = () => { if (open && view.at !== 'found') { setTyped(false); setWords(said); field.current?.blur(); } else if (steps) back(); else if (other) go(other); }; const place = phone ? { plus: [36, 1944, 72], word: [274, 1966, 532, 29], send: [972, 1944, 72], field: [132, 1944, 816, 72] } : { plus: [1260 + tight, 180, 60], word: [1698, 198, 443, 24], send: [2520 - tight, 180, 60], field: [1380 + tight, 180, 1080 - tight * 2, 60] };
  /** Among those who hold a token that only examples have, the field says so behind its name. */ const made = view.at === 'token' && !view.near && !typed && tokens.some((one) => one.id.toLowerCase() === view.token.toLowerCase() && one.example === true);
  const hold = phone ? 'bc' : 'tc'; const [fx, fy, fw, fh] = place.field; const hint = { fontSize: letters(frame, 30) };
  return <div className={`find stands is-down${words ? ' is-written' : ''}${open || writes ? ' is-open' : ''}`} role="search">
    <div style={up ? { translate: `0 ${-up * frame.cell}px` } : undefined} className="find">
      <Filling name="plus" turned={steps} hold={hold} x={place.plus[0]} y={place.plus[1]} w={place.plus[2]} h={place.plus[2]} className={`turns${steps ? ' is-on' : ''}`} aria-label={t(steps ? 'back' : 'behind')} onClick={step}><span className="says is-left" style={hint}>{t(steps ? 'back' : 'behind')}</span></Filling>
      {!words && <Put hold={hold} x={place.word[0]} y={place.word[1]} w={place.word[2]} h={place.word[3]} className="find-word">{phone && view.at === 'land' ? <Here /> : <Written one={WORDS.search} />}</Put>}
      <FieldAt x={fx} y={fy} w={fw} h={fh} hold={hold}><input ref={field} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={120} value={words} style={{ inset: 0, width: '100%', fontSize: Math.max(phone ? 16 : 13, letters(frame, phone ? 40 : 32)) }} aria-label={t('search')} role="combobox" aria-expanded={open} aria-controls="found" aria-activedescendant={at >= 0 ? `found-${at}` : undefined}
        onFocus={(event) => { setWrites(true); const { currentTarget } = event; if (said) requestAnimationFrame(() => currentTarget.select()); }} onBlur={() => setWrites(false)} onChange={(event) => { eager.current = null; setWords(event.target.value); setTyped(true); }}
        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); send(); } else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (view.at === 'found') back(); setWords(shownOf(now())); setTyped(false); event.currentTarget.blur(); } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && rows.length) { event.preventDefault(); setAt((had) => (had + (event.key === 'ArrowDown' ? 1 : -1) + rows.length + (had < 0 && event.key === 'ArrowUp' ? 1 : 0)) % rows.length); } }} /></FieldAt>
      {made && <Say hold={hold} x={fx + fw / 2 + wideOf(said, phone ? 40 : 32, frame) / 2 + (phone ? 14 : 12)} y={fy + fh / 2} size={phone ? 30 : 25} tone={2} className="field-says fades">{`(${t('example')})`}</Say>}
      <Filling name="send" hold={hold} x={place.send[0]} y={place.send[1]} w={place.send[2]} h={place.send[2]} aria-label={t('send')} onClick={send}><span className="says is-right" style={hint}>{t('send')}</span></Filling>
    </div>
    {turns && <Put hold={phone ? 'bl' : 'tc'} {...(phone ? { x: 48, y: (row - 3) * 72 + 20, w: 104, h: 104 } : { x: 1398 + tight, y: 318, w: 84, h: 84 })} className="turning comes"><i className="who is-cube fills" /></Put>}
    <div id="found" role="listbox" aria-label={t('results')} className="found">{rows.map((one, i) => <Row key={keyOf(one)} one={one} i={i} phone={phone} row={row} chosen={at === i} onTake={() => take(one)} />)}</div>
    {none && open && <Say hold={phone ? 'bl' : 'tc'} x={phone ? 132 : fx} y={phone ? (row - 2) * 72 + 16 : 310} size={phone ? 34 : 28} tone={2} className="comes">{t('nothing')}</Say>}
    <span className="hush" role="status">{none ? t('nothing') : waits ? t('waits') : ''}</span>
  </div>;
}
/** On a phone, away from where the land begins, the row says where one is. */
function Here() { const { x, y } = useStage((shown) => shown.at); const frame = useFrame(); if (!frame || (x === 0 && y === 0)) return <Written one={WORDS.search} />; return <span className="say find-here fades" style={{ fontSize: letters(frame, 40) }}>{placeText(x, y)}</span>; }
const FieldAt = ({ children, ...at }: { hold: 'bc' | 'tc'; x: number; y: number; w: number; h: number; children: React.ReactNode }) => <Put {...at}>{children}</Put>;
const keyOf = (one: Found) => (one.kind === 'wallet' ? /** Somebody can be found by each of their names. */ `${one.who.address} ${one.who.name}` : one.kind === 'token' ? one.token.id : one.kind === 'nft' ? `nft ${one.nft.id}` : one.kind === 'app' ? `app ${one.app.id}` : one.kind === 'transfer' ? one.transfer.hash : one.kind === 'place' ? `at ${one.place.x} ${one.place.y}` : one.kind === 'site' ? `site ${one.site.name}` : `block ${one.block}`);
/** Somebody, or something of theirs, that is only an example. */
const isExample = (one: Found) => (one.kind === 'wallet' || one.kind === 'place' ? one.who?.example === true : one.kind === 'nft' ? one.nft.example === true : one.kind === 'token' && one.token.example === true);
export function titleOf(one: Found): string { switch (one.kind) { case 'wallet': return nameOf(one.who); case 'token': return one.token.symbol; case 'nft': return one.nft.title; case 'app': return one.app.name; case 'place': return one.who ? nameOf(one.who) : placeText(one.place.x, one.place.y); case 'transfer': return `${one.transfer.hash.slice(0, 8)}…${one.transfer.hash.slice(-8)}`; case 'site': return one.site.title; default: return String(one.block); } }
function Row({ one, i, phone, row, chosen, onTake }: { one: Found; i: number; phone: boolean; row: number; chosen: boolean; onTake: () => void }) {
  const { t } = useWords(); const frame = useFrame(); if (!frame) return null; const tight = tightOf(frame) * 60; const [x, y, s, tx, ty, big, small, w] = phone ? [48, (row - 3 - i * 2) * 72 + 20, 104, 184, 2, 42, 30, 960] : [1398 + tight, 300 + i * 120 + 18, 84, 1512 + tight, 0, 34, 25, 1020 - tight * 2]; const hold = phone ? 'bl' : 'tc';
  const who = one.kind === 'wallet' ? one.who : one.kind === 'place' ? one.who : null; const picture = one.kind === 'app' ? signOf(one.app) : null; const under = one.kind === 'wallet' ? placeText(one.who.x, one.who.y) : one.kind === 'place' ? (one.who ? placeText(one.place.x, one.place.y) : t('place')) : one.kind === 'app' ? leadsTo(one.app) ?? t('app') : t(one.kind === 'token' ? 'token' : one.kind === 'nft' ? 'nft' : 'transfer'); const inner: CSSProperties = { left: 0, top: 0, width: s * frame.unit, height: s * frame.unit };
  return <Press hold={hold} x={x} y={y} w={w} h={s} id={`found-${i}`} role="option" aria-selected={chosen} className={`comes${chosen ? ' is-chosen' : ''}`} style={{ '--late': `${0.08 + i * 0.05}s` } as CSSProperties} onClick={onTake}>
    {one.kind === 'token' || one.kind === 'transfer' ? <span className="found-picture" style={inner}><TokenSign token={one.kind === 'token' ? one.token.id : one.transfer.token} className="fills" /></span> : one.kind === 'nft' ? <span className="found-picture" style={inner}><Picture /></span> : picture ? <span className="found-picture" style={{ ...inner, backgroundImage: `url(${picture})` }} /> : <span className="found-picture" style={inner}><Who cube={who ?? { name: null, empty: one.kind === 'place', ...(one.kind === 'app' ? { role: 'developer' } : {}) }} className="fills" /></span>}
    <span className="put with-it" style={{ left: (tx - x) * frame.unit, top: ty * frame.unit, gap: big * 0.34 * frame.unit, maxWidth: (w - tx + x) * frame.unit }}><span className="say is-bold cuts" style={{ fontSize: letters(frame, big) }}>{titleOf(one)}</span>{isExample(one) && <span className="say tone-2" style={{ fontSize: letters(frame, small) }}>{`(${t(one.kind === 'nft' || one.kind === 'token' ? 'example' : 'exampleWallet')})`}</span>}</span><span className={`put say ${who || one.kind === 'place' ? 'tone-0' : 'tone-2'}`} style={{ left: (tx - x) * frame.unit, top: (ty + (phone ? 58 : 46)) * frame.unit, fontSize: letters(frame, small) }}>{under}</span>
  </Press>;
}
export { plain };
