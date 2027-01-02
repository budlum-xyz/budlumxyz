/**
 * Behind the ground. A wallet is the sparkle, and round it lie those it dealt
 * with; a token breaks into everybody who holds it. A press on a stone brings
 * it to the middle with its own round it, and its wallet opens at the side;
 * what it hangs on stays in sight and leads back. From there one goes on, from
 * stone to stone: everybody one was with stays on the way, closed, and only
 * the last one that was pressed is open.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { brief, BUD, parted } from '../../../shared/amounts.ts';
import type { Cube, Tie } from '../../../shared/types.ts';
import { onWear, useLook } from '../look/look.ts';
import { learn, useTokens } from '../net/known.ts';
import { useAsk } from '../net/network.ts';
import { nameOf, plain, tokenSign } from '../pictures.ts';
import { go, now as seen_, onTo, useView, was, wayOf, type Hand, type View } from '../store.ts';
import { round, spread } from '../stones/arrange.ts';
import { Depth, middleOf, MIDST, type Link, type Own, type Scene, type Stone } from '../stones/depth.ts';
import { placeText, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { Digits, letters, place, TokenSign, useFrame, Who } from './bits.tsx';
import { Corners } from './Corners.tsx';
import { lately } from './flies.ts';

type Back = Extract<View, { at: 'map' | 'token' }>;
const isBack = (view: View): view is Back => view.at === 'map' || view.at === 'token';
/** One stone for each person, whatever it was that went between the two. */
function people(ties: readonly Tie[], me: string): { who: Cube; much: number; sum: bigint }[] { const all = new Map<string, { who: Cube; much: number; sum: bigint }>(); for (const { who, app, sent, got, out, in: in_ } of ties) { if (app || who.address === me) continue; const had = all.get(who.address) ?? { who, much: 0, sum: 0n }; had.sum += BigInt(sent) + BigInt(got); had.much += out + in_; all.set(who.address, had); } return [...all.values()].sort((a, b) => Number(b.sum - a.sum) || b.much - a.much); }
const same = (who: Pick<Cube, 'address' | 'name'>, said: string | null) => said !== null && (who.address === said || who.name === said || (who.name !== null && plain(who.name) === plain(said)));

/** Whoever a stone dealt with itself, as many as have room round it; who is on the way already is in sight there. A press on the open stone shows the next ones. */
const manyOf = (phone: boolean) => (phone ? 4 : 6);
/** Somebody is the same stone wherever they are met. */
const shapes = new Map<string, number>(); const shapeOf = (id: string, wish: number) => { const had = shapes.get(id); if (had !== undefined) return had; shapes.set(id, wish); return wish; };
type Step = { cube: Cube; from: number };
/** The picture of a token's cube. */
const signs = (token: string, ground: string) => tokenSign(token)?.replace('/assets/', '') ?? `token-bud-${ground}.webp`;

export function Behind() {
  const view = useView(); const frame = useFrame(); const { t, language } = useWords(); const { ground } = useLook(); const on = isBack(view); const [kept, setKept] = useState<Back | null>(on ? view : null); if (on && kept !== view) setKept(view); const now = on ? view : kept; const [there, setThere] = useState(on); const place_ = useRef<HTMLDivElement>(null); const canvas = useRef<HTMLCanvasElement>(null); const depth = useRef<Depth | null>(null); const phone = frame?.phone ?? false;
  useEffect(() => { if (on) { setThere(true); return; } const timer = window.setTimeout(() => setThere(false), 1150); return () => window.clearTimeout(timer); }, [on]);
  /** One came through a wallet's page: its head comes along, turns over and is the sparkle. Or a token was pressed: its cube comes from there. */
  const enters = useRef<{ through: boolean; start: { x: number; y: number; s: number } | null } | null>(null);
  useLayoutEffect(() => {
    if (!on) { if (stage.now().side === 'behind') stage.goTo('front'); return; } stage.goTo('behind'); const before = was(); const spot = now?.at === 'token' ? lately() : null; enters.current = { through: now?.at === 'map' && !now.near && (before.at === 'wallet' || before.at === 'transfer') && before.who !== null && plain(before.who) === plain(now.who) && document.querySelector('.head') !== null, start: spot && { x: spot.left + spot.width / 2, y: spot.top + spot.height / 2, s: Math.max(spot.width, spot.height) } };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  // Nobody is asked while nothing is open: whoever comes back sees what is so now.
  const who = there && now?.at === 'map' ? now.who : null; const token = there && now?.at === 'token' ? now.token : null; const near = now?.near ?? null;
  const wallet = useAsk(who ? `wallet ${who}` : null, (source) => source.wallet(who ?? '')); const ties = useAsk(who ? `ties ${who}` : null, (source) => source.ties(who ?? '')); const holders = useAsk(token ? `holders ${token}` : null, (source) => source.holders(token ?? '')); const tokens = useTokens();
  const all = useMemo(() => { if (who) return wallet.value && ties.value ? people(ties.value, wallet.value.cube.address) : null; return holders.value ? holders.value.holders.map((one) => ({ who: one.who, much: 0, sum: BigInt(one.amount) })) : null; }, [who, wallet.value, ties.value, holders.value]); useEffect(() => { if (all) learn(all.map((one) => one.who)); }, [all]);
  /** Everybody one went through, the first one first. */ const way = useMemo((): readonly Hand[] => (now ? wayOf(now) : []), [now]); const entry = way[0]?.who ?? null;
  /** Whoever was asked for is among them, also where there is not room for everybody. */
  const wish = useRef<string | null>(null); if (entry) wish.current = entry; const asked = wish.current;
  const scene = useMemo((): Scene | null => {
    if (!all) return null; const laid = (who ? round(all.length, phone) : spread(all.length, phone)).slice(0, all.length); const here = all.slice(0, laid.length); const missed = asked === null ? undefined : all.slice(laid.length).find((had) => same(had.who, asked)); if (missed) here[here.length - 1] = missed; const stones: Stone[] = laid.map((one, i) => ({ ...one, id: here[i].who.address, name: nameOf(here[i].who, 5) })); stones.forEach(({ id, shape }) => shapes.set(id, shape)); const symbol = holders.value?.token.id ?? BUD; return { key: who ? `map ${wallet.value?.cube.address ?? who}` : `token ${symbol}`, middle: Boolean(who), side: Boolean(who) && !phone, token: who ? null : signs(symbol, ground), stones };
  }, [all, phone, who, asked]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The stones of the way are known from the ones they were pressed beside; whoever comes by an address asks for them. */
  const met = useRef(new Map<string, Cube>()); const find = (said: string) => [...met.current.values()].find((had) => same(had, said)) ?? null; const first = entry && all ? all.find((had) => same(had.who, entry)) ?? null : null; const missed = way.slice(1).map((hand) => hand.who).filter((said) => !find(said)); const came = useAsk(missed.length ? `way ${missed.join(' ')}` : null, (source) => Promise.all(missed.map((said) => source.wallet(said).then((had) => had?.cube ?? null)))); for (const cube of came.value ?? []) if (cube) met.current.set(cube.address, cube);
  const steps = useMemo((): readonly Step[] => { if (!first) return []; const out: Step[] = [{ cube: first.who, from: -1 }]; for (const { who: said, from } of way.slice(1)) { const cube = find(said); if (!cube) break; out.push({ cube, from }); } return out; }, [first?.who.address, way, came.value]); // eslint-disable-line react-hooks/exhaustive-deps
  /** As long as somebody on the way is not known, nothing is opened; whoever does not exist ends it. */ const waits = first !== null && missed.length > 0 && came.value === undefined; const at = near ? steps.findIndex(({ cube }) => same(cube, near)) : -1; const open = waits ? -1 : at >= 0 ? at : near ? steps.length - 1 : -1; const one = steps[open]?.cube ?? null; const root = wallet.value?.cube ?? null;
  const theirs = useAsk(one ? `ties ${one.address}` : null, (source) => source.ties(one?.address ?? '')); const has = useAsk(one ? `wallet ${one.address}` : null, (source) => source.wallet(one?.address ?? '')); const dealt = useMemo(() => (one && theirs.value ? people(theirs.value, one.address) : []), [one?.address, theirs.value]); // eslint-disable-line react-hooks/exhaustive-deps
  const [more, setMore] = useState(0); useEffect(() => { setMore(0); }, [one?.address]);
  const rest = useMemo(() => { const there_ = new Set(steps.map(({ cube }) => cube.address)); if (root) there_.add(root.address); return dealt.filter(({ who: had }) => !there_.has(had.address)); }, [dealt, steps, root?.address]); // eslint-disable-line react-hooks/exhaustive-deps
  const own = useMemo((): Own[] => { const many = manyOf(phone); const pages = Math.max(1, Math.ceil(rest.length / many)); const all_ = rest.slice((more % pages) * many, ((more % pages) + 1) * many); const laid = round(Math.max(all_.length, 1), phone); return all_.map(({ who: had }, i) => ({ id: had.address, name: nameOf(had, 4), shape: shapeOf(had.address, laid[i % laid.length].shape) })); }, [rest, phone, more]);
  const links = useMemo((): Link[] => steps.map(({ cube, from }, i) => ({ id: cube.address, name: nameOf(cube, 4), shape: shapeOf(cube.address, (i * 5 + 3) % 13), from })), [steps]);
  /** Whoever of the way the open one dealt with as well, although no thread led from one to the other. */
  const ties_ = useMemo((): number[] => { if (!one) return []; const known = new Set(dealt.map(({ who: had }) => had.address)); const from = steps[open]?.from; const out = steps.flatMap(({ cube, from: its }, i) => (i !== open && i !== from && its !== open && known.has(cube.address) ? [i] : [])); return root && from !== -1 && known.has(root.address) ? [-1, ...out] : out; }, [one?.address, dealt, steps, open, root?.address]); // eslint-disable-line react-hooks/exhaustive-deps
  /** What went between it and the one that led to it. */ const between = open <= 0 ? first?.sum ?? 0n : dealt.find(({ who: had }) => had.address === steps[steps[open].from]?.cube.address)?.sum ?? 0n; const title = root ? nameOf(root, 4) : '';
  useEffect(() => { const paper = canvas.current; if (!there || !paper) return; const made = new Depth(paper); depth.current = made; return () => { made.close(); depth.current = null; }; }, [there]);
  useEffect(() => { if (frame && there) depth.current?.size(frame); }, [frame, there]); useEffect(() => { if (!there) return; const dress = () => (place_.current ? depth.current?.dress(place_.current) : undefined); void dress(); return onWear(dress); }, [there]);
  const last = useRef<{ key: string; near: string | null; many: number } | null>(null); const [awake, setAwake] = useState<string | null>(null); useEffect(() => { if (depth.current) depth.current.onWake = setAwake; }, [there]);
  useEffect(() => {
    const it = depth.current; if (!there || !it) return; if (!on) { const next = seen_(); it.hide(next.at === 'wallet' && now?.at === 'map' && !now.near && plain(next.who) === plain(now.who)); last.current = null; enters.current = null; return; } if (enters.current) { const { through, start } = enters.current; enters.current = null; it.stand(token ? signs(token.toUpperCase(), ground) : null, { arrives: through ? 0.86 : 0, start, side: !token && !phone }); } if (!scene) return; const had = last.current; const to_ = one ? links[0].id : null; last.current = { key: scene.key, near: to_, many: links.length };
    if (had?.key !== scene.key) { if (had?.near && had.many === 1 && links.length < 2 && scene.key === `map ${had.near}`) { it.through(had.near, scene, to_); if (own.length) it.owns(own); return; } it.show(scene, { wait: had ? 0.1 : 0.34 }); } else it.show(scene); if (!waits) it.walk(one ? links : [], open, own, { title, ties: ties_ });
  }, [there, on, scene, links, open, waits]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (one) depth.current?.walk(links, open, own, { title, ties: ties_ }); if (one && own.length) depth.current?.owns(own); }, [own, ties_]); // eslint-disable-line react-hooks/exhaustive-deps
  const nothing = on && ((who !== null && wallet.value === null) || (token !== null && holders.value === null)); useEffect(() => { if (nothing) go({ at: 'land' }, { instead: true }); }, [nothing]);
  /** With the keyboard one goes through the same stones that are seen, in the same order; before one of them what it hangs on comes first, and leads back. */
  const seen = one ? [...steps.filter((_, i) => i !== open).map(({ cube }) => ({ id: cube.address, name: nameOf(cube) })), { id: one.address, name: nameOf(one) }, ...own] : scene && all ? scene.stones.map(({ id, name }) => ({ id, name })) : [];
  /** The way is moved with a finger or the mouse, and two fingers or the wheel show more of it. */
  const held = useRef(new Map<number, { x: number; y: number }>()); const dragged = useRef(false);
  useEffect(() => { const paper = canvas.current; if (!there || !paper) return; const wheel = (event: WheelEvent) => { const it = depth.current; if (!it?.walks) return; event.preventDefault(); it.zoom(Math.exp(-Math.max(-60, Math.min(60, event.deltaY * (event.deltaMode ? 16 : 1))) * (event.ctrlKey ? 0.01 : 0.004)), event.clientX, event.clientY); }; paper.addEventListener('wheel', wheel, { passive: false }); return () => paper.removeEventListener('wheel', wheel); }, [there, frame === null]); // eslint-disable-line react-hooks/exhaustive-deps
  /** A stone is taken in the hand: with the right button, or with a finger that stays on it. Then no menu opens over it, and letting go presses nothing. */
  const stays = useRef(0); const inHand = useRef(false); const takes = (x: number, y: number, paper: HTMLCanvasElement, id: number) => { if (!depth.current?.take(x, y)) return false; inHand.current = true; dragged.current = true; paper.setPointerCapture(id); return true; }; useEffect(() => () => window.clearTimeout(stays.current), []);
  const holds = (event: ReactPointerEvent<HTMLCanvasElement>) => { inHand.current = false;
    const [x, y, id, paper] = [event.clientX, event.clientY, event.pointerId, event.currentTarget]; window.clearTimeout(stays.current); if (event.button === 2 || (event.ctrlKey && /Mac/.test(navigator.platform))) { takes(x, y, paper, id); return; } if (event.button) return; if (event.pointerType === 'touch' && event.isPrimary) stays.current = window.setTimeout(() => { const at = held.current.get(id); if (at && held.current.size === 1 && !dragged.current && takes(at.x, at.y, paper, id)) held.current.clear(); }, 360); /** The first finger is alone, whoever let go somewhere else before. */ if (event.isPrimary) held.current.clear(); if (!held.current.size) dragged.current = false; held.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); }; const lets = (event: ReactPointerEvent) => { window.clearTimeout(stays.current); held.current.delete(event.pointerId); if (depth.current?.holds) { depth.current.lets(); if (event.pointerType === 'touch') depth.current.point(null); } };
  const moves = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!event.buttons) held.current.delete(event.pointerId); const it = depth.current; const had = held.current.get(event.pointerId); const next = { x: event.clientX, y: event.clientY }; if (!it) return; if (it.holds) { it.turns(next.x, next.y); return; } if (had && Math.hypot(next.x - had.x, next.y - had.y) > 7) window.clearTimeout(stays.current); if (!had || !it.walks) { if (event.pointerType !== 'touch') it.point(next); return; } if (!dragged.current && held.current.size < 2 && Math.hypot(next.x - had.x, next.y - had.y) < 7) return; if (!dragged.current) { dragged.current = true; event.currentTarget.setPointerCapture(event.pointerId); it.point(null); }
    const other = [...held.current].find(([id]) => id !== event.pointerId)?.[1]; held.current.set(event.pointerId, next); if (!other) { it.shift(next.x - had.x, next.y - had.y); return; } const was_ = Math.hypot(had.x - other.x, had.y - other.y) || 1; it.shift((next.x - had.x) / 2, (next.y - had.y) / 2); it.zoom(Math.hypot(next.x - other.x, next.y - other.y) / was_, (next.x + other.x) / 2, (next.y + other.y) / 2);
  };
  if (!there || !frame || !now) return null; const to = (cube: Pick<Cube, 'address' | 'name'>) => cube.name ?? cube.address; const out = () => { if (near) go({ ...now, near: null, way: undefined }); else if (who) go({ at: 'wallet', who, part: 'all' }); };
  const press = (id: string) => {
    if (id === MIDST || (one && id === root?.address)) { out(); return; } if (!one) { const it = all?.find((had) => had.who.address === id); if (it) go({ ...now, near: to(it.who), way: undefined }); return; }
    if (id === one.address) { if (rest.length > manyOf(phone)) setMore((n) => n + 1); else depth.current?.again(); return; }
    // One that was opened before is opened again where it stands; a new one hangs on the open one. Nobody of the others is lost.
    const known = way.find((hand) => { const cube = steps.find((had) => had.cube.address === id)?.cube; return cube !== undefined && same(cube, hand.who); }); if (known) { go({ ...now, ...onTo(now, known.who) }); return; } const next = rest.find((had) => had.who.address === id)?.who; if (!next) return; met.current.set(next.address, next); go({ ...now, ...onTo(now, to(next)) });
  };
  const symbol = token ? holders.value?.token.id : BUD; const coin = tokens.find((had) => had.id === symbol); /** On a phone there is no wallet's page beside the stones: a small one lies under them. */ const under = phone && on ? (one ? { cube: one, has: has.value } : who && wallet.value ? { cube: wallet.value.cube, has: wallet.value } : null) : null; const { x } = middleOf(frame, Boolean(who) && !phone);
  return <div ref={place_} className={`depths${awake ? ' is-over' : ''}`} data-off={!on || undefined} data-near={(on && one !== null) || undefined} data-testid="behind">
    <div className="depth-light" style={{ left: x }} /><Corners />
    <canvas ref={canvas} role="img" aria-label={who ? t('stones') : t('holders')} onPointerDown={holds} onPointerUp={lets} onPointerCancel={lets} onPointerMove={moves} onPointerLeave={() => depth.current?.point(null)} onContextMenu={(event) => { if (inHand.current || depth.current?.hit(event.clientX, event.clientY)) event.preventDefault(); }} onClick={(event) => { const it = depth.current; if (!it) return; if (dragged.current) { dragged.current = false; return; } const id = it.hit(event.clientX, event.clientY) ?? (it.hitMiddle(event.clientX, event.clientY) ? MIDST : null); if (id) press(id); }} />
    <ul className="depth-list" aria-label={who ? t('stones') : t('holders')}>{[...(near || who ? [{ id: MIDST, name: near ? (steps.length > 1 && title) || t('back') : t('wallet') }] : []), ...seen].map(({ id, name }) => <li key={id}><button type="button" onFocus={() => depth.current?.wake(id)} onBlur={() => depth.current?.wake(null)} onClick={() => press(id)}>{name}</button></li>)}</ul>
    {one && on && <Between key={`went ${one.address}`} id={one.address} much={between} {...(open > 0 ? { symbol: BUD, token: BUD, decimals: 6 } : { symbol: coin?.symbol ?? BUD, token: symbol ?? BUD, decimals: coin?.decimals ?? 6 })} depth={depth.current} />}{under && <Small key={`small ${under.cube.address}`} cube={under.cube} amount={under.has?.holdings.find((had) => had.token === BUD)?.amount ?? (under.has ? '0' : null)} language={language} />}</div>;
}
/** What went between the two, on the thread between them; before a token, how much of it is held. */
function Between({ id, much, symbol, token, decimals, depth }: { id: string; much: bigint; symbol: string; token: string; decimals: number; depth: Depth | null }) {
  const frame = useFrame(); const { language } = useWords(); const [at, setAt] = useState<ReturnType<Depth['thread']>>(null); const [amount, size, s] = [brief(much.toString(), decimals, language), frame ? letters(frame, frame.phone ? 34 : 30) : 0, (frame?.phone ? 48 : 40) * (frame?.unit ?? 0)];
  /** As long as one is on the way through a stone there is no thread yet. */ useEffect(() => { if (!frame) return; const place_ = () => depth?.thread(id, `${amount} ${symbol}`, size, s + 16 * frame.unit) ?? null; let timer = 0; const look = () => { const got = place_(); if (got) setAt(got); else timer = window.setTimeout(look, 60); }; timer = window.setTimeout(look, 60); const stop = depth?.onEye(() => { const got = place_(); if (got) setAt(got); }); return () => { window.clearTimeout(timer); stop?.(); }; }, [depth, frame, id, amount, symbol, size, s]); if (!frame || !at || much <= 0n) return null;
  return <div className="told"><div className="put thread-mark comes" style={{ left: at.x, top: at.y, '--late': '.5s' } as CSSProperties} role="note"><span style={{ width: s, height: s }}><TokenSign token={token} className="fills" /></span><span className="say" style={{ fontSize: size }}>{amount}<i className="tone-3"> {symbol}</i></span></div></div>;
}
/** A wallet in one row: who it is, where it stands and what it has. A press opens all of it. */
function Small({ cube, amount, language }: { cube: Cube; amount: string | null; language: 'tr' | 'en' }) {
  const frame = useFrame(); if (!frame) return null; const u = frame.unit; const [n, rest] = amount === null ? ['', ''] : parted(brief(amount, 6, language)); return <div className="told"><button type="button" className="press put small-wallet comes" style={{ ...place(frame, 'bl', 36, 1640, 1008, 168), '--late': '.3s' } as CSSProperties} onClick={() => go({ at: 'wallet', who: cube.name ?? cube.address, part: 'all' })}><span className="own-who" style={{ width: 152 * u, height: 152 * u }}><Who cube={cube} className="fills" /></span><span className="own-said"><b className="say is-bold" style={{ fontSize: letters(frame, 46) }}>{nameOf(cube)}</b><span className="say tone-0" style={{ fontSize: letters(frame, 32) }}>{placeText(cube.x, cube.y)}</span></span>{n && <span className="amount"><Digits value={n} high={56} /><span className="say tone-2" style={{ fontSize: letters(frame, 30) }}>{`${rest}${rest ? ' ' : ''}BUD`}</span></span>}</button></div>;
}
