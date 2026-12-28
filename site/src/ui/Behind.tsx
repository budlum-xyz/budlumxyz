/**
 * Behind the ground. A wallet is the sparkle, and round it lie those it dealt
 * with; a token breaks into everybody who holds it. A press on a stone brings
 * it to the middle with its own round it, and its wallet opens at the side;
 * what it hangs on stays in sight and leads back.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { brief, BUD, parted } from '../../../shared/amounts.ts';
import type { Cube, Tie } from '../../../shared/types.ts';
import { onWear, useLook } from '../look/look.ts';
import { learn, useTokens } from '../net/known.ts';
import { useAsk } from '../net/network.ts';
import { nameOf, plain, tokenSign } from '../pictures.ts';
import { go, now as seen_, useView, was, type View } from '../store.ts';
import { round, spread } from '../stones/arrange.ts';
import { Depth, middleOf, MIDST, type Own, type Scene, type Stone } from '../stones/depth.ts';
import { placeText, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { Digits, letters, place, TokenSign, useFrame, Who } from './bits.tsx';
import { Corners } from './Corners.tsx';
import { lately } from './flies.ts';

type Back = Extract<View, { at: 'map' | 'token' }>;
const isBack = (view: View): view is Back => view.at === 'map' || view.at === 'token';
/** One stone for each person, whatever it was that went between the two. */
function people(ties: readonly Tie[], me: string): { who: Cube; much: number; sum: bigint }[] { const all = new Map<string, { who: Cube; much: number; sum: bigint }>(); for (const { who, app, sent, got, out, in: in_ } of ties) { if (app || who.address === me) continue; const had = all.get(who.address) ?? { who, much: 0, sum: 0n }; had.sum += BigInt(sent) + BigInt(got); had.much += out + in_; all.set(who.address, had); } return [...all.values()].sort((a, b) => Number(b.sum - a.sum) || b.much - a.much); }
const same = (who: Pick<Cube, 'address' | 'name'>, said: string | null) => said !== null && (who.address === said || who.name === said || who.name === `${said}.bud`);

/** Whoever a stone dealt with itself, the few that have room round it. What it hangs on is in sight already. */
const ownOf = (ties: readonly Tie[] | null | undefined, me: string, but: string | null, phone: boolean): Own[] => { const all = ties ? people(ties, me).filter((one) => one.who.address !== but).slice(0, phone ? 4 : 6) : []; const laid = round(Math.max(all.length, 1), phone); return all.map(({ who }, i) => ({ id: who.address, name: nameOf(who, 4), shape: laid[i % laid.length].shape })); };

/** The picture of a token's cube. */
const signs = (token: string, ground: string) => tokenSign(token)?.replace('/assets/', '') ?? `token-bud-${ground}.webp`;

export function Behind() {
  const view = useView(); const frame = useFrame(); const { t, language } = useWords(); const { ground } = useLook(); const on = isBack(view); const [kept, setKept] = useState<Back | null>(on ? view : null); if (on && kept !== view) setKept(view); const now = on ? view : kept; const [there, setThere] = useState(on); const place_ = useRef<HTMLDivElement>(null); const canvas = useRef<HTMLCanvasElement>(null); const depth = useRef<Depth | null>(null); const phone = frame?.phone ?? false;
  useEffect(() => { if (on) { setThere(true); return; } const timer = window.setTimeout(() => setThere(false), 1150); return () => window.clearTimeout(timer); }, [on]);
  /** One came through a wallet's page: its head comes along, turns over and is the sparkle. Or a token was pressed: its cube comes from there. */
  const way = useRef<{ through: boolean; start: { x: number; y: number; s: number } | null } | null>(null);
  useLayoutEffect(() => {
    if (!on) { if (stage.now().side === 'behind') stage.goTo('front'); return; } stage.goTo('behind'); const before = was(); const spot = now?.at === 'token' ? lately() : null; way.current = { through: now?.at === 'map' && !now.near && (before.at === 'wallet' || before.at === 'transfer') && before.who !== null && plain(before.who) === plain(now.who) && document.querySelector('.head') !== null, start: spot && { x: spot.left + spot.width / 2, y: spot.top + spot.height / 2, s: Math.max(spot.width, spot.height) } };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  // Nobody is asked while nothing is open: whoever comes back sees what is so now.
  const who = there && now?.at === 'map' ? now.who : null; const token = there && now?.at === 'token' ? now.token : null; const near = now?.near ?? null;
  const wallet = useAsk(who ? `wallet ${who}` : null, (source) => source.wallet(who ?? '')); const ties = useAsk(who ? `ties ${who}` : null, (source) => source.ties(who ?? '')); const holders = useAsk(token ? `holders ${token}` : null, (source) => source.holders(token ?? '')); const tokens = useTokens();
  const all = useMemo(() => { if (who) return wallet.value && ties.value ? people(ties.value, wallet.value.cube.address) : null; return holders.value ? holders.value.holders.map((one) => ({ who: one.who, much: 0, sum: BigInt(one.amount) })) : null; }, [who, wallet.value, ties.value, holders.value]); useEffect(() => { if (all) learn(all.map((one) => one.who)); }, [all]);
  /** Whoever was asked for is among them, also where there is not room for everybody. */
  const wish = useRef<string | null>(null); if (near) wish.current = near; const asked = wish.current;
  const scene = useMemo((): Scene | null => {
    if (!all) return null; const laid = (who ? round(all.length, phone) : spread(all.length, phone)).slice(0, all.length); const here = all.slice(0, laid.length); const missed = asked === null ? undefined : all.slice(laid.length).find((had) => same(had.who, asked)); if (missed) here[here.length - 1] = missed; const stones: Stone[] = laid.map((one, i) => ({ ...one, id: here[i].who.address, name: nameOf(here[i].who, 5) })); const symbol = holders.value?.token.id ?? BUD; return { key: who ? `map ${wallet.value?.cube.address ?? who}` : `token ${symbol}`, middle: Boolean(who), side: Boolean(who) && !phone, token: who ? null : signs(symbol, ground), stones };
  }, [all, phone, who, asked]); // eslint-disable-line react-hooks/exhaustive-deps
  const one = near && all ? all.find((had) => same(had.who, near)) ?? null : null; const theirs = useAsk(one ? `ties ${one.who.address}` : null, (source) => source.ties(one?.who.address ?? '')); const has = useAsk(one ? `wallet ${one.who.address}` : null, (source) => source.wallet(one?.who.address ?? ''));
  const own = useMemo(() => (one ? ownOf(theirs.value, one.who.address, wallet.value?.cube.address ?? null, phone) : []), [one?.who.address, theirs.value, wallet.value?.cube.address, phone]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const paper = canvas.current; if (!there || !paper) return; const made = new Depth(paper); depth.current = made; return () => { made.close(); depth.current = null; }; }, [there]);
  useEffect(() => { if (frame && there) depth.current?.size(frame); }, [frame, there]); useEffect(() => { if (!there) return; const dress = () => (place_.current ? depth.current?.dress(place_.current) : undefined); void dress(); return onWear(dress); }, [there]);
  const last = useRef<{ key: string; near: string | null } | null>(null); const [awake, setAwake] = useState<string | null>(null); useEffect(() => { if (depth.current) depth.current.onWake = setAwake; }, [there]);
  useEffect(() => {
    const it = depth.current; if (!there || !it) return; if (!on) { const next = seen_(); it.hide(next.at === 'wallet' && now?.at === 'map' && !now.near && plain(next.who) === plain(now.who)); last.current = null; way.current = null; return; } if (way.current) { const { through, start } = way.current; way.current = null; it.stand(token ? signs(token.toUpperCase(), ground) : null, { arrives: through ? 0.86 : 0, start, side: !token && !phone }); } if (!scene) return; const had = last.current; const to_ = one?.who.address ?? null; last.current = { key: scene.key, near: to_ };
    if (had?.key !== scene.key) { if (had?.near && scene.key === `map ${had.near}`) { it.through(had.near, scene, to_); if (own.length) it.owns(own); return; } it.show(scene, { wait: had ? 0.1 : 0.34 }); } else it.show(scene); it.go_(to_, own);
  }, [there, on, scene, one?.who.address]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (one && own.length) depth.current?.owns(own); }, [own]); // eslint-disable-line react-hooks/exhaustive-deps
  const nothing = on && ((who !== null && wallet.value === null) || (token !== null && holders.value === null)); useEffect(() => { if (nothing) go({ at: 'land' }, { instead: true }); }, [nothing]);
  /** With the keyboard one goes through the same stones that are seen, in the same order; before one of them what it hangs on comes first, and leads back. */
  const seen = one ? [{ id: one.who.address, name: nameOf(one.who) }, ...own] : scene && all ? scene.stones.map(({ id, name }) => ({ id, name })) : [];
  if (!there || !frame || !now) return null; const to = (cube: Pick<Cube, 'address' | 'name'>) => cube.name ?? cube.address; const out = () => { if (near) go({ ...now, near: null }); else if (who) go({ at: 'wallet', who, part: 'all' }); };
  const press = (id: string) => { if (id === MIDST) { out(); return; } if (one) { if (id === one.who.address) go({ at: 'map', who: to(one.who), near: null }); else { const it = theirs.value?.find((had) => had.who.address === id); if (it) go({ at: 'map', who: to(one.who), near: to(it.who) }); } return; } const it = all?.find((had) => had.who.address === id); if (it) go({ ...now, near: to(it.who) }); };
  const symbol = token ? holders.value?.token.id : BUD; const coin = tokens.find((had) => had.id === symbol); /** On a phone there is no wallet's page beside the stones: a small one lies under them. */ const under = phone && on ? (one ? { cube: one.who, has: has.value } : who && wallet.value ? { cube: wallet.value.cube, has: wallet.value } : null) : null; const { x } = middleOf(frame, Boolean(who) && !phone);
  return <div ref={place_} className={`depths${awake ? ' is-over' : ''}`} data-off={!on || undefined} data-near={(on && one !== null) || undefined} data-testid="behind">
    <div className="depth-light" style={{ left: x }} /><Corners />
    <canvas ref={canvas} role="img" aria-label={who ? t('stones') : t('holders')} onPointerMove={(event) => { if (event.pointerType !== 'touch') depth.current?.point({ x: event.clientX, y: event.clientY }); }} onPointerLeave={() => depth.current?.point(null)} onClick={(event) => { const it = depth.current; if (!it) return; const id = it.hit(event.clientX, event.clientY) ?? (it.hitMiddle(event.clientX, event.clientY) ? MIDST : null); if (id) press(id); }} />
    <ul className="depth-list" aria-label={who ? t('stones') : t('holders')}>{[...(near || who ? [{ id: MIDST, name: near ? t('back') : t('wallet') }] : []), ...seen].map(({ id, name }) => <li key={id}><button type="button" onFocus={() => depth.current?.wake(id)} onBlur={() => depth.current?.wake(null)} onClick={() => press(id)}>{name}</button></li>)}</ul>
    {one && on && <Between key={`went ${one.who.address}`} id={one.who.address} much={one.sum} symbol={coin?.symbol ?? BUD} token={symbol ?? BUD} decimals={coin?.decimals ?? 6} depth={depth.current} />}{under && <Small key={`small ${under.cube.address}`} cube={under.cube} amount={under.has?.holdings.find((had) => had.token === BUD)?.amount ?? (under.has ? '0' : null)} language={language} />}</div>;
}
/** What went between the two, on the thread between them; before a token, how much of it is held. */
function Between({ id, much, symbol, token, decimals, depth }: { id: string; much: bigint; symbol: string; token: string; decimals: number; depth: Depth | null }) {
  const frame = useFrame(); const { language } = useWords(); const [at, setAt] = useState<ReturnType<Depth['thread']>>(null); /** As long as one is on the way through a stone there is no thread yet. */ useEffect(() => { let timer = 0; const look = () => { const got = depth?.thread(id) ?? null; if (got) setAt(got); else timer = window.setTimeout(look, 60); }; timer = window.setTimeout(look, 60); return () => window.clearTimeout(timer); }, [depth, frame, id]); if (!frame || !at || much <= 0n) return null; const s = (frame.phone ? 48 : 40) * frame.unit;
  return <div className="told"><div className="put thread-mark comes" style={{ left: at.x, top: at.y, '--late': '.5s' } as CSSProperties} role="note"><span style={{ width: s, height: s }}><TokenSign token={token} className="fills" /></span><span className="say" style={{ fontSize: letters(frame, frame.phone ? 34 : 30) }}>{brief(much.toString(), decimals, language)}<i className="tone-3"> {symbol}</i></span></div></div>;
}
/** A wallet in one row: who it is, where it stands and what it has. A press opens all of it. */
function Small({ cube, amount, language }: { cube: Cube; amount: string | null; language: 'tr' | 'en' }) {
  const frame = useFrame(); if (!frame) return null; const u = frame.unit; const [n, rest] = amount === null ? ['', ''] : parted(brief(amount, 6, language)); return <div className="told"><button type="button" className="press put small-wallet comes" style={{ ...place(frame, 'bl', 36, 1640, 1008, 168), '--late': '.3s' } as CSSProperties} onClick={() => go({ at: 'wallet', who: cube.name ?? cube.address, part: 'all' })}><span className="own-who" style={{ width: 152 * u, height: 152 * u }}><Who cube={cube} className="fills" /></span><span className="own-said"><b className="say is-bold" style={{ fontSize: letters(frame, 46) }}>{nameOf(cube)}</b><span className="say tone-0" style={{ fontSize: letters(frame, 32) }}>{placeText(cube.x, cube.y)}</span></span>{n && <span className="amount"><Digits value={n} high={56} /><span className="say tone-2" style={{ fontSize: letters(frame, 30) }}>{`${rest}${rest ? ' ' : ''}BUD`}</span></span>}</button></div>;
}
