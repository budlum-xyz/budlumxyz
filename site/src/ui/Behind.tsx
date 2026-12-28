/**
 * Behind the ground. A wallet is the sparkle, and round it lie those it dealt
 * with; a token breaks into everybody who holds it. One goes up to a stone,
 * sees what it holds, and through it to its own.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BUD } from '../../../shared/amounts.ts';
import type { Cube, Tie } from '../../../shared/types.ts';
import { useLook } from '../look/look.ts';
import { learn, useTokens } from '../net/known.ts';
import { useAsk } from '../net/network.ts';
import { nameOf, tokenSign } from '../pictures.ts';
import { go, useView, type View } from '../store.ts';
import { round, spread } from '../stones/arrange.ts';
import { Depth, type Scene, type Stone } from '../stones/depth.ts';
import { placeText, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { Digits, letters, place, Say, TokenSign, useFrame } from './bits.tsx';
import { Corners } from './Corners.tsx';
import { short } from './Wallet.tsx';

type Back = Extract<View, { at: 'map' | 'token' }>;
const isBack = (view: View): view is Back => view.at === 'map' || view.at === 'token';
/** One stone for each person, whatever it was that went between the two. */
function people(ties: readonly Tie[], me: string): { who: Cube; much: number; sum: bigint }[] { const all = new Map<string, { who: Cube; much: number; sum: bigint }>(); for (const { who, app, sent, got, out, in: in_ } of ties) { if (app || who.address === me) continue; const had = all.get(who.address) ?? { who, much: 0, sum: 0n }; had.sum += BigInt(sent) + BigInt(got); had.much += out + in_; all.set(who.address, had); } return [...all.values()].sort((a, b) => Number(b.sum - a.sum) || b.much - a.much); }
const same = (who: Pick<Cube, 'address' | 'name'>, said: string | null) => said !== null && (who.address === said || who.name === said || who.name === `${said}.bud`);

export function Behind() {
  const view = useView(); const frame = useFrame(); const { t, language } = useWords(); const { ground, hue } = useLook(); const on = isBack(view); const [kept, setKept] = useState<Back | null>(on ? view : null); if (on && kept !== view) setKept(view); const now = on ? view : kept; const [there, setThere] = useState(on); const place_ = useRef<HTMLDivElement>(null); const canvas = useRef<HTMLCanvasElement>(null); const depth = useRef<Depth | null>(null); const phone = frame?.phone ?? false;
  useEffect(() => { if (on) { setThere(true); return; } const timer = window.setTimeout(() => setThere(false), 1150); return () => window.clearTimeout(timer); }, [on]);
  useLayoutEffect(() => { if (on) stage.goTo('behind'); else if (stage.now().side === 'behind') stage.goTo('front'); }, [on]);
  // Nobody is asked while nothing is open: whoever comes back sees what is so now.
  const who = there && now?.at === 'map' ? now.who : null; const token = there && now?.at === 'token' ? now.token : null; const near = now?.near ?? null;
  const wallet = useAsk(who ? `wallet ${who}` : null, (source) => source.wallet(who ?? '')); const ties = useAsk(who ? `ties ${who}` : null, (source) => source.ties(who ?? '')); const holders = useAsk(token ? `holders ${token}` : null, (source) => source.holders(token ?? '')); const tokens = useTokens();
  const all = useMemo(() => { if (who) return wallet.value && ties.value ? people(ties.value, wallet.value.cube.address) : null; return holders.value ? holders.value.holders.map((one) => ({ who: one.who, much: 0, sum: BigInt(one.amount) })) : null; }, [who, wallet.value, ties.value, holders.value]); useEffect(() => { if (all) learn(all.map((one) => one.who)); }, [all]);
  /** Whoever was asked for is among them, also where there is not room for everybody. */
  const wish = useRef<string | null>(null); if (near) wish.current = near; const asked = wish.current;
  const scene = useMemo((): Scene | null => {
    if (!all) return null; const laid = (who ? round(all.length, phone) : spread(all.length, phone)).slice(0, all.length); const here = all.slice(0, laid.length); const missed = asked === null ? undefined : all.slice(laid.length).find((had) => same(had.who, asked)); if (missed) here[here.length - 1] = missed; const stones: Stone[] = laid.map((one, i) => ({ ...one, id: here[i].who.address, name: nameOf(here[i].who, 5) })); const symbol = holders.value?.token.id ?? BUD; const sign = tokenSign(symbol); return { key: who ? `map ${wallet.value?.cube.address ?? who}` : `token ${symbol}`, middle: Boolean(who), token: who ? null : sign ? sign.replace('/assets/', '') : `token-bud-${ground}.webp`, stones };
  }, [all, phone, who, asked]); // eslint-disable-line react-hooks/exhaustive-deps
  const one = near && all ? all.find((had) => same(had.who, near)) ?? null : null; const theirs = useAsk(one ? `ties ${one.who.address}` : null, (source) => source.ties(one?.who.address ?? '')); const has = useAsk(one ? `wallet ${one.who.address}` : null, (source) => source.wallet(one?.who.address ?? ''));
  useEffect(() => { const paper = canvas.current; if (!there || !paper) return; const made = new Depth(paper); depth.current = made; return () => { made.close(); depth.current = null; }; }, [there]);
  useEffect(() => { if (frame && there) depth.current?.size(frame); }, [frame, there]); useEffect(() => { if (there && place_.current) void depth.current?.dress(place_.current); }, [there, ground, hue]);
  const last = useRef<{ key: string; near: string | null } | null>(null); const [awake, setAwake] = useState<string | null>(null); useEffect(() => { if (depth.current) depth.current.onWake = setAwake; }, [there]);
  useEffect(() => {
    const it = depth.current; if (!there || !it) return; if (!on) { it.hide(); last.current = null; return; } if (!scene) return; const had = last.current; last.current = { key: scene.key, near: one?.who.address ?? null }; const far = theirs.value && one ? round(Math.min(phone ? 3 : 5, people(theirs.value, one.who.address).length), phone).map((stone) => stone.shape) : [];
    if (had?.key !== scene.key) { if (had?.near && scene.key === `map ${had.near}`) it.through(had.near, scene); else it.show(scene, { wait: had ? 0.1 : 0.34 }); } else it.show(scene); if (had?.key !== scene.key && !one) { if (!had?.near) it.go_(null); return; } it.go_(one?.who.address ?? null, far);
  }, [there, on, scene, one?.who.address]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (one && theirs.value) depth.current?.farther(round(Math.min(phone ? 3 : 5, people(theirs.value, one.who.address).length), phone).map((stone) => stone.shape)); }, [theirs.value, one?.who.address]); // eslint-disable-line react-hooks/exhaustive-deps
  const nothing = on && ((who !== null && wallet.value === null) || (token !== null && holders.value === null)); useEffect(() => { if (nothing) go({ at: 'land' }, { instead: true }); }, [nothing]);
  /** With the keyboard one goes through the same stones that are seen, in the same order. */
  const seen = one ? [one] : scene && all ? scene.stones.flatMap(({ id }) => all.find((had) => had.who.address === id) ?? []) : [];
  if (!there || !frame || !now) return null; const to = (cube: Pick<Cube, 'address' | 'name'>) => cube.name ?? cube.address; const press = (id: string | null) => { if (!id) return; const it = all?.find((had) => had.who.address === id); if (!it) return; if (one?.who.address === id) go({ at: 'map', who: to(it.who), near: null }); else if (!one) go({ ...now, near: to(it.who) }); };
  const coin = tokens.find((had) => had.id === (token ? holders.value?.token.id : BUD)); const amount = token ? one?.sum.toString() : has.value?.holdings.find((had) => had.token === BUD)?.amount ?? (has.value ? '0' : undefined); const said = amount === undefined ? null : short(amount, coin?.decimals ?? 6, language);
  return <div ref={place_} className={`depths${awake ? ' is-over' : ''}`} data-off={!on || undefined} data-near={(on && one !== null) || undefined} data-testid="behind">
    <div className="depth-light" /><Corners />
    <canvas ref={canvas} role="img" aria-label={who ? t('stones') : t('holders')} onPointerMove={(event) => { if (event.pointerType !== 'touch') depth.current?.point({ x: event.clientX, y: event.clientY }); }} onPointerLeave={() => depth.current?.point(null)} onClick={(event) => { const it = depth.current; if (!it) return; const id = it.hit(event.clientX, event.clientY); if (id) press(id); else if (who && !one && it.hitMiddle(event.clientX, event.clientY)) go({ at: 'wallet', who, part: 'all' }); }} />
    <ul className="depth-list" aria-label={who ? t('stones') : t('holders')}>{seen.map((it) => <li key={it.who.address}><button type="button" onFocus={() => { if (!one) depth.current?.wake(it.who.address); }} onBlur={() => { if (!one) depth.current?.wake(null); }} onClick={() => press(it.who.address)}>{nameOf(it.who)}</button></li>)}</ul>
    {one && scene && <Told key={one.who.address} cube={one.who} said={said} symbol={coin?.symbol ?? BUD} between={who ? one.sum : null} depth={depth.current} />}</div>;
}
/** What is written beside the stone one stands before: who, where, and how much it holds. It keeps out of the way of the thread. */
function Told({ cube, said, symbol, between, depth }: { cube: Cube; said: string | null; symbol: string; between: bigint | null; depth: Depth | null }) {
  const frame = useFrame(); const { language } = useWords(); const [thread, setThread] = useState<ReturnType<Depth['thread']>>(null); useEffect(() => { const timer = window.setTimeout(() => setThread(depth?.thread() ?? null), 60); return () => window.clearTimeout(timer); }, [depth, frame]); if (!frame) return null; const { phone, unit } = frame;
  const slope = thread && between !== null && thread.dx > 0.05 ? thread.dy / thread.dx : null; const shift = phone || slope === null || slope >= 0.5 ? 0 : slope >= 0 ? -270 : 370; const [n, rest] = said === null ? ['', ''] : (/^([\d.,]+)\s?(.*)$/.exec(said) ?? ['', said, '']).slice(1); const wide = [...n].reduce((all, one) => all + (one === '.' ? 38 : one === ',' ? 48 : 190), 0); const high = phone ? Math.min(168, (168 * 960) / Math.max(1, wide * 0.89)) : Math.min(190, (190 * Math.min(1330, (frame.columns / 2 - 6) * 60 - 220)) / Math.max(1, wide)); const late = (s: number) => ({ '--late': `${s}s` }) as CSSProperties;
  const mark = thread && between !== null && between > 0n ? (() => { const d = (phone ? 440 : 800) * unit; const x = Math.min(frame.width - 190 * unit, Math.max(80 * unit, thread.x + thread.dx * d)); const y = Math.min(frame.height - 260 * unit, Math.max((phone ? 420 : 330) * unit, thread.y + thread.dy * d)); return { x, y }; })() : null; const hold = phone ? 'bl' : 'mc'; const at = phone ? { x: 48, name: 1236, place: 1332, digits: 1416 } : { x: 2220, name: 800 + shift, place: 900 + shift, digits: 1010 + shift };
  return <div className="told"><Say hold={hold} x={at.x} y={at.name} size={72} bold className="comes" style={late(0.55)}>{nameOf(cube)}</Say><Say hold={hold} x={at.x} y={at.place} size={phone ? 40 : 40} tone={0} className="comes" style={late(0.62)}>{placeText(cube.x, cube.y)}</Say>
    {n && <div className="put amount rises" style={{ ...place(frame, hold, at.x, at.digits), ...late(0.66), gap: `calc(var(--u) * ${phone ? 24 : 36})` }}><Digits value={n} high={high} /><span className="say tone-2 fades" style={{ fontSize: letters(frame, phone ? 44 : 56), ...late(0.9) }}>{`${rest}${rest ? ' ' : ''}${symbol}`}</span></div>}
    {mark && between !== null && <div className="put thread-mark comes" style={{ left: mark.x - 36 * unit, top: mark.y - 36 * unit, ...late(0.95) }}><span style={{ width: 72 * unit, height: 72 * unit }}><TokenSign token={BUD} className="fills" /></span><span className="say" style={{ fontSize: letters(frame, 44) }}>{short(between.toString(), 6, language)}</span></div>}</div>;
}
