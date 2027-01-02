/**
 * An empty cube is chosen, and its four petals open into twenty-four words.
 * When the ones that are missing are back in their places the petals are full,
 * and what was a cross is a cube. The keys are made in this tab by the
 * protocol's own wallet core and are forgotten at the end; the page keeps the
 * address, and nothing else.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { canTake, LAND } from '../../../shared/land.ts';
import type { Claim, Cube, Place, Taken } from '../../../shared/types.ts';
import { learn } from '../net/known.ts';
import { network, useAsk, useSource } from '../net/network.ts';
import { calm } from '../own/paint.ts';
import { back, go, keepWallet, nextFree, now, useKept } from '../store.ts';
import { placeText, useWords } from '../words.ts';
import { Opening } from '../wallet/open.ts';
import { addressIn, connect, openGarden, thisDevice } from './garden.ts';
import { stage } from '../world/stage.ts';
import type { Frame, Hole } from '../world/frame.ts';
import { pointOf } from '../world/frame.ts';
import { letters, Mark, Petals, place, Press, Put, useEmpty, useFrame, useHoles, useLeaving, useLight, useRaised } from './bits.tsx';

const late = (s: number) => ({ '--late': `${s}s` }) as CSSProperties;
/** The cube somebody pressed: where it is, and what can be done with it. */
export function PlaceSheet({ x, y }: { x: number; y: number }) {
  const frame = useFrame(); const leaving = useLeaving(); const { t } = useWords(); const phone = frame?.phone ?? false; const here = useAsk(`place ${x} ${y}`, (source) => source.land({ left: x, right: x, low: y, high: y })); const cube = here.value?.cubes.find((one) => one.address); const free = here.value !== undefined && !cube && canTake({ x, y });
  useLayoutEffect(() => { if (leaving || !frame) return; stage.mark({ x, y }); const [px, py] = stage.cornerOf({ x, y }); const c = frame.cell; if (phone || px < c * 3 || px > frame.width - c * 13 || py < c * 6 || py > frame.height - c * 7 || stage.now().z !== 1) stage.centre({ x, y }); return () => stage.mark(null); }, [x, y, leaving]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (cube) go({ at: 'wallet', who: cube.name ?? cube.address, part: 'all' }, { instead: true }); }, [cube]);
  /** Beside the cube, wherever on the page that is. */
  const [at, setAt] = useState<[number, number] | null>(null); useLayoutEffect(() => { if (!frame) return; let asked = 0; const look = () => { asked = 0; const [px, py] = stage.cornerOf({ x, y }); setAt((had) => { const next: [number, number] = [Math.round((px - frame.x0) / frame.cell), Math.round((py - frame.y0) / frame.cell)]; return had && had[0] === next[0] && had[1] === next[1] ? had : next; }); }; const soon = () => { if (!asked) asked = requestAnimationFrame(look); }; look(); const stop = stage.watch(soon); return () => { stop(); cancelAnimationFrame(asked); }; }, [x, y, frame]);
  const moves = stage.now().moves; const holes: Hole[] = !at || !frame ? [] : phone ? [[at[0] - 3, at[1] + 3, 8, 1], ...(free ? [[at[0] - 4, at[1] + 4, 9, 3] as Hole] : [])] : [[at[0] + 2, at[1] - 1, 6, 1], ...(free ? [[at[0] + 2, at[1], 8, 1], [at[0] + 2, at[1] + 1, 7, 1]] as Hole[] : [])]; const own = JSON.stringify(holes); useLayoutEffect(() => { if (leaving || moves || !holes.length) { stage.need('place', null); return; } stage.need('place', holes); return () => stage.need('place', null); }, [own, leaving, moves]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!frame || !at) return null; const u = frame.unit; const c = frame.cell; const left = frame.x0 + at[0] * c; const top = frame.y0 + at[1] * c; const mid = left + c / 2; const said = letters(frame, phone ? 42 : 34); /** On a small page its letters are larger than drawn: they grow upwards, away from the button. */ const over = phone ? 230 * u : -13 * u - 1.2 * said;
  return <div className="place-at" key={`${at[0]} ${at[1]}`}><span className={`put say tone-2 comes${phone ? ' is-middle' : ''}`} style={{ left: phone ? mid : left + 144 * u, top: top + over, fontSize: said }}>{placeText(x, y)}</span>
    {free && <><Press className={`button comes${phone ? ' is-centred' : ''}`} style={{ left: phone ? mid : left + 140 * u, top: phone ? top + 304 * u : top, height: (phone ? 88 : 60) * u, padding: `0 ${(phone ? 38 : 30) * u}px`, fontSize: letters(frame, phone ? 40 : 30), ...late(0.06) }} onClick={() => go({ at: 'open', x, y })}>{t('openHere')}</Press>
      <Press className={`say tone-2 comes${phone ? ' is-centred' : ''}`} style={{ left: phone ? mid : left + 148 * u, top: phone ? top + 420 * u : top + 76 * u, fontSize: letters(frame, phone ? 36 : 28), ...late(0.12) }} onClick={() => go({ at: 'known', x, y })}><span>{t('haveOne')}</span></Press></>}</div>;
}

/** Where the words stand: column and row of the drawing, six along each petal. */
const WIDE = [[13, 6], [14, 7], [15, 8], [16, 9], [17, 10], [18, 11], [44, 6], [43, 7], [42, 8], [41, 9], [40, 10], [39, 11], [18, 23], [17, 24], [16, 25], [15, 26], [14, 27], [13, 28], [39, 23], [40, 24], [41, 25], [42, 26], [43, 27], [44, 28]] as const;
const PHONE = [[1, 4], [1, 5], [2, 6], [2, 7], [3, 8], [3, 9], [10, 4], [10, 5], [9, 6], [9, 7], [8, 8], [8, 9], [3, 14], [3, 15], [2, 16], [2, 17], [1, 18], [1, 19], [8, 14], [8, 15], [9, 16], [9, 17], [10, 18], [10, 19]] as const;
/** On a page with fewer rows the upper words come down and the lower ones go up, as far as they have to. */
function rowsOf(frame: Frame): [up: number, down: number] { if (frame.phone) return [0, 0]; const move = frame.mid - 18; return [Math.max(0, 5 - (6 + move)), Math.min(0, frame.rows - 5 - (28 + move))]; }
/** Which of the words is at a point of the page. */
function wordAt(frame: Frame, px: number, py: number): number {
  const { phone, unit } = frame; const side = phone ? 72 : 60; const [up, down] = rowsOf(frame); return (phone ? PHONE : WIDE).findIndex(([c, r], i) => { const [left, top] = pointOf(frame, 'mc', phone ? (c - 0.5) * 72 : c * 60, (r + (i < 12 ? up : down)) * side); return px >= left && px < left + (phone ? 5 : 8) * side * unit && py >= top && py < top + side * unit; });
}
type Drawn = { words: readonly (string | null)[]; /** Which one is written or looked for now. */ at?: number; full: number; shakes?: boolean; waits?: boolean; done?: boolean; /** The keyboard of a phone leaves room for one half of them: which one is seen, and how many rows everything goes for it. */ half?: 0 | 1 | null; lift?: number };
/** The cross with its four petals, and the words that come out of them. */
function Cross({ words, at = -1, full, shakes = false, waits = false, done = false, half = null, lift = 0 }: Drawn) {
  const frame = useFrame(); const phone = frame?.phone ?? false; const spots = phone ? PHONE : WIDE; const [up, down] = frame ? rowsOf(frame) : [0, 0]; const shown = words.length > 0 && !done; const wide = phone ? 5 : 8; const seen = (i: number) => half === null || (i < 12 ? 0 : 1) === half;
  useHoles('cross', [['mc', phone ? [[6, 10 + lift, 4, 4]] : [[30, 15, 5, 5]]]]); useHoles('words', shown ? [['mc', spots.flatMap(([c, r], i): Hole[] => (seen(i) ? [[c, r + (i < 12 ? up : down) + lift, wide, 1]] : []))]] : null, (c, r, f) => (Math.abs(c - f.columns / 2) + Math.abs(r - f.mid)) * 0.016); useLight('cross', phone ? { hold: 'mc', x: 540, y: 864 + lift * 72, rx: 800, ry: 900, glow: 0.12 } : { hold: 'mc', x: 1950, y: 1050, rx: 1100, ry: 900, glow: 0.12 }); if (!frame) return null; const u = frame.unit; const side = phone ? 72 : 60;
  return <div className="cross-way" style={{ translate: lift ? `0 ${lift * frame.cell}px` : '0 0' }}><Put hold="mc" {...(phone ? { x: 396, y: 720, w: 288, h: 288 } : { x: 1800, y: 900, w: 300, h: 300 })} className={`cross${shakes ? ' shakes' : ''}${waits ? ' waits' : ''}${done ? ' is-done' : ''}`}><Petals full={done ? 15 : full} /><i className="who is-cube fills cross-cube" /></Put>
    <ol className="seed" data-gone={!shown || undefined}>{words.map((word, i) => { const [c, r] = spots[i]; const x = phone ? (c - 0.5) * 72 : c * 60; const y = (r + (i < 12 ? up : down)) * side; const from = (i % 12 < 6 ? 1 : -1) * (i < 6 || (i >= 12 && i < 18) ? 1 : -1); return <li key={i} className="put" data-far={!seen(i) || undefined} style={{ ...place(frame, 'mc', x, y), '--late': `${0.12 + (i % 6) * 0.045}s`, '--from': `${from * 60 * u}px` } as CSSProperties}><span className={`say seed-number${i === at ? ' is-now' : ''}`} style={{ width: (phone ? 58 : 64) * u, top: (phone ? 22 : 16) * u, fontSize: Math.max(10.5, (phone ? 26 : 24) * u) }}>{i + 1}</span><span key={word ?? ''} className="say seed-word" style={{ left: (phone ? 78 : 88) * u, top: (phone ? 12 : 10) * u, fontSize: letters(frame, phone ? 40 : 34) }}>{word}{i === at && <i className="caret" />}</span></li>; })}</ol></div>;
}
/** Which petals have all of their six words. */
const fullOf = (words: readonly (string | null)[]) => [0, 1, 2, 3].reduce((all, q) => all | (words.length === 24 && words.slice(q * 6, q * 6 + 6).every(Boolean) ? 1 << q : 0), 0);
/** A word that was chosen goes from where it stood to its petal, and is on its way as large as it is there. */
function useFlies(sheet: 'open' | 'known', words: unknown): (i: number, from: HTMLElement) => void {
  const went = useRef<{ i: number; x: number; y: number } | null>(null);
  useLayoutEffect(() => { const from = went.current; went.current = null; if (!from || calm()) return; const one = document.querySelector<HTMLElement>(`.sheet.is-${sheet}:not([data-leaves]) .seed li:nth-child(${from.i + 1}) .seed-word`); if (!one) return; one.style.animation = 'none'; const { left, top, width, height } = one.getBoundingClientRect(); one.animate([{ transform: `translate(${from.x - left - width / 2}px, ${from.y - top - height / 2}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.4,0,.1,1)' }); }, [sheet, words]);
  return (i, from) => { const { left, top, width, height } = from.getBoundingClientRect(); went.current = { i, x: left + width / 2, y: top + height / 2 }; };
}
function useOverPlace(x: number | null, y: number | null) { const leaving = useLeaving(); const frame = useFrame(); useLayoutEffect(() => { if (leaving) return; stage.alone('open', true); if (x !== null && y !== null) stage.centre({ x, y }); return () => stage.alone('open', false); }, [x, y, leaving, frame]); }
/** The proof goes to the network, the wallet onto one's key, and its cube onto the land. */
async function takePlace(opening: Opening, address: string, x: number, y: number): Promise<Taken> {
  const { source } = network(); const at = Date.now(); const proof = await opening.place(LAND, x, y, at); if (!proof) return { ok: false, why: 'proof' }; const claim: Claim = { address, x, y, at, proof };
  const taken = await (network().reach === 'here' && source ? source.take(claim).catch((): Taken => ({ ok: false, why: 'away' })) : Promise.resolve<Taken>({ ok: false, why: 'away' })); if (taken.ok) { const { cube } = taken; learn([cube]); keepWallet({ address, name: cube.name, x: cube.x, y: cube.y, role: cube.role, mine: true, claim: undefined }); return taken; } if (taken.why !== 'away') return taken;
  /** Nobody brings it there now. The wallet is theirs all the same, and what it signed waits on this page until somebody does. */ keepWallet({ address, name: null, x, y, role: 'person', mine: true, claim }); return { ok: true, cube: { address, name: null, x, y, role: 'person', empty: true, claimed: true } };
}
/** Whether this page is still the one that is open. */
function useHere() { const leaving = useLeaving(); const here = useRef(true); useLayoutEffect(() => { here.current = !leaving; return () => { here.current = false; }; }, [leaving]); return here; }
/** The petals close into the cube, and it comes down on its place. Whoever went somewhere else meanwhile is left there: also when that was while the place was still being taken. */
function born(cube: Cube, here: boolean) {
  if (!here) { stage.drop(cube); return; } const { at } = now(); window.setTimeout(() => { stage.drop(cube); if (now().at !== at) return; go({ at: 'land' }, { instead: true }); window.setTimeout(() => { if (now().at === 'land') go({ at: 'wallet', who: cube.name ?? cube.address, part: 'all' }); }, calm() ? 60 : 1140); }, calm() ? 0 : 760);
}

type Step = 'making' | 'words' | 'gaps' | 'taking' | 'done' | 'failed';
/** Which places are empty, and the words that belong there in another order. The same word can be among them twice. */
type Task = { gaps: readonly number[]; pool: readonly string[] };
export function OpenSheet({ x, y }: { x: number; y: number }) {
  const frame = useFrame(); const { t } = useWords(); const here = useHere(); const opening = useRef<Opening | null>(null); const [step, setStep] = useState<Step>('making'); const [made, setMade] = useState<{ words: string[]; others: string[]; address: string } | null>(null); const [filled, setFilled] = useState<{ of: Task | null; list: readonly number[] }>({ of: null, list: [] }); const [wrong, setWrong] = useState(0); const phone = frame?.phone ?? false; const flies = useFlies('open', filled); useOverPlace(x, y);
  useEffect(() => { const one = new Opening(); opening.current = one; let here = true; void one.fresh().then((got) => { if (!here) return; if (!got) { setStep('failed'); return; } setMade(got); window.setTimeout(() => { if (here) setStep('words'); }, calm() ? 0 : 420); }); return () => { here = false; one.close(); opening.current = null; }; }, []);
  // One word out of every petal: all four sides of the cross are open, and each of them is closed by one word.
  const task = useMemo((): Task | null => {
    if (!made) return null; const random = crypto.getRandomValues(new Uint32Array(40)); let i = 0; const next = (below: number) => random[i++ % random.length] % below; const gaps = [0, 1, 2, 3].map((petal) => petal * 6 + next(6)); const pool = gaps.map((k) => made.words[k]); for (let k = pool.length - 1; k > 0; k--) { const j = next(k + 1); [pool[k], pool[j]] = [pool[j], pool[k]]; } return { gaps, pool };
  }, [made]); const back_ = filled.of === task ? filled.list : [];
  const gaps = step === 'gaps' || step === 'taking'; const words = !made || step === 'making' ? [] : made.words.map((word, i) => { if (!gaps || !task) return word; const k = task.gaps.indexOf(i); return k < 0 ? word : task.pool[back_[k]] ?? null; }); const at = step === 'gaps' && task ? task.gaps[back_.length] ?? -1 : -1; useHoles('below', step === 'words' || step === 'failed' ? [['mc', phone ? [[4, 20, 8, 2]] : [[28, 24, 9, 2]]]] : step === 'gaps' ? [['mc', phone ? [[2, 20, 12, 3]] : [[28, 23, 9, 3]]]] : null);
  const take = (from: { address: string }) => { if (!opening.current) return; setStep('taking'); void takePlace(opening.current, from.address, x, y).catch((): Taken => ({ ok: false, why: 'away' })).then((taken) => { if (!taken.ok) { setWrong((n) => n + 1); setFilled({ of: null, list: [] }); setStep('failed'); return; } opening.current?.close(); setMade(null); setStep('done'); born(taken.cube, here.current); }); };
  const pick = (i: number) => { if (!made || !task || at < 0) return; if (made.words[at] !== task.pool[i]) { setWrong((n) => n + 1); return; } const next = [...back_, i]; setFilled({ of: task, list: next }); if (next.length === task.gaps.length) window.setTimeout(() => take(made), calm() ? 0 : 420); }; useEffect(() => { if (!wrong) return; const timer = window.setTimeout(() => setWrong(0), 420); return () => window.clearTimeout(timer); }, [wrong]); if (!frame) return null; const u = frame.unit;
  return <><Cross words={words} at={at} full={step === 'making' ? 0 : gaps ? fullOf(words) : 0} shakes={wrong > 0} waits={step === 'making' || step === 'taking'} done={step === 'done'} />
    {(step === 'words' || step === 'failed') && <Press className="button comes is-centred" style={{ ...place(frame, 'mc', phone ? 540 : 1950, phone ? 1468 : 1470), height: (phone ? 88 : 60) * u, padding: `0 ${(phone ? 38 : 30) * u}px`, fontSize: letters(frame, phone ? 40 : 30), ...late(step === 'words' ? 0.5 : 0) }} onClick={() => { if (step === 'failed') { if (made) take(made); else back(); } else setStep('gaps'); }}>{t(step === 'failed' ? 'openHere' : 'wrote')}</Press>}
    {step === 'gaps' && task && <ul className="pool" aria-label={t('missing')}>{task.pool.map((word, i) => { const gone = back_.includes(i); const [px, py, w, h] = phone ? [336 + (i % 2) * 408, 1450 + Math.floor(i / 2) * 104, 384, 88] : [1822 + (i % 2) * 256, 1398 + Math.floor(i / 2) * 72, 240, 58]; return <li key={i}><Press className={`button is-quiet comes is-centred${gone ? ' is-gone' : ''}`} style={{ ...place(frame, 'mc', px, py, w, h), fontSize: letters(frame, phone ? 40 : 30), ...late(0.08 + i * 0.03) }} disabled={gone} onClick={(event) => { if (made?.words[at] === word) flies(at, event.currentTarget); pick(i); }}>{word}</Press></li>; })}</ul>}
    <span className="hush" role="status">{step === 'making' || step === 'taking' ? t('waits') : step === 'failed' ? t('taken') : wrong ? t('wrong') : ''}</span></>;
}

/** A wallet somebody has already: its words are written into the petals, one after the other or all at once. On a phone they are written over the keyboard, three that it could be stand above, and the half of the petals that is written is the one that is seen. */
const EMPTY: readonly string[] = Array<string>(24).fill('');
export function KnownSheet({ x, y }: { x: number | null; y: number | null }) {
  const frame = useFrame(); const { t } = useWords(); const here = useHere(); const phone = frame?.phone ?? false; const [words, setWords] = useState(EMPTY); /** Which one is written now, and what of it. */ const [at, setAt] = useState(0); const [text, setText] = useState(''); const [list, setList] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState(false); const [wrong, setWrong] = useState(0); const [done, setDone] = useState(false); const [among, setAmong] = useState(false); const field = useRef<HTMLInputElement>(null); const opening = useRef<Opening | null>(null); const flies = useFlies('known', words);
  const [spot] = useState(() => (x !== null && y !== null ? { x, y } : nextFree())); useOverPlace(x === null ? null : spot.x, y === null ? null : spot.y); useEmpty('known', 'gather', 'mc', [phone ? [540, 864] : [1950, 1050]], x === null);
  useEffect(() => { void import('../wallet/words.ts').then(({ WORDS }) => setList(WORDS), () => undefined); /** On a phone the keyboard would hide that there are two ways. */ if (!stage.now().frame?.phone) field.current?.focus({ preventScroll: true }); return () => opening.current?.close(); }, []); useEffect(() => { if (!wrong) return; const timer = window.setTimeout(() => setWrong(0), 420); return () => window.clearTimeout(timer); }, [wrong]);
  const writes = among && !busy && !done; const over = phone && writes; const up = useRaised(over); const half = up > 0 ? (at < 12 ? 0 : 1) : null; const lift = half === 1 ? -6 : 0; const own = useId(); useEffect(() => { stage.writes(own, over); return () => stage.writes(own, false); }, [own, over]);
  /** The first four letters say which word it is. */
  const could = useMemo(() => (text ? list.filter((one) => one.startsWith(text)) : []), [text, list]); const near = over ? could.slice(0, 3) : []; const knows = (word: string) => !list.length || list.includes(word); const row = 27 - up; useHoles('writes', over ? [['bl', [[1, row, 14, 1], ...(near.length ? [[1, row - 3, 14, 2] as Hole] : [])]]] : null, () => 0);
  const again = () => requestAnimationFrame(() => { const one = field.current; if (!one) return; one.focus({ preventScroll: true }); one.select(); });
  /** They do not fit together: they stay as they are, and one is among them again. */
  const fails = () => { setBusy(false); setWrong((n) => n + 1); again(); };
  const check = async (all: readonly string[]) => {
    setBusy(true); opening.current?.close(); const one = new Opening(); opening.current = one; const found = await one.known(all.join(' ')); if (!found) { one.close(); fails(); return; } const had = await network().source?.wallet(found) ?? null;
    if (had) { one.close(); const { address, name, x: hx, y: hy, role } = had.cube; learn([had.cube]); keepWallet({ address, name, x: hx, y: hy, role, mine: true }); setDone(true); born(had.cube, here.current); return; } const taken = await takePlace(one, found, spot.x, spot.y); one.close(); if (!taken.ok) { fails(); return; } if (x === null && here.current) stage.centre(taken.cube); setDone(true); born(taken.cube, here.current);
  };
  /** On to a word that is none, then to the next empty place after `from`, and when there is none, to the wallet itself. */
  const settle = (next: readonly string[], from: number) => {
    setWords(next); const odd = next.findIndex((one) => one && !knows(one)); const after = next.findIndex((one, i) => !one && i >= from); const to = odd >= 0 ? odd : after < 0 ? next.indexOf('') : after; if (odd >= 0) { setWrong((n) => n + 1); again(); }
    if (to >= 0) { setAt(to); setText(next[to]); return; } const last = Math.max(0, Math.min(23, from - 1)); setAt(last); setText(next[last]); field.current?.blur(); void check(next).catch(fails);
  };
  const put = (said: string) => { if (busy || done) return; const meant = said === text ? could : list.filter((one) => one.startsWith(said)); /** Nothing is no word either. */ const word = !said ? null : knows(said) ? said : meant.length === 1 ? meant[0] : null; if (word === null) { setWrong((n) => n + 1); return; } settle(words.map((had, i) => (i === at ? word : had)), at + 1); };
  const write = (value: string) => {
    if (busy || done) return; const parts = value.toLowerCase().split(/\s+/).filter(Boolean); if (parts.length > 1) { const from = parts.length >= 24 ? 0 : at; settle(words.map((had, i) => parts[i - from] ?? had), Math.min(24, from + parts.length)); return; } if (/\s$/.test(value) && parts[0]) put(parts[0]); else setText(parts[0] ?? '');
  };
  /** A press on one of the words is in the middle of it: what is written next stands in its place. */
  const choose = (event: MouseEvent<HTMLElement>) => { event.preventDefault(); if (!frame || busy || done) return; const i = wordAt(frame, event.clientX, event.clientY - lift * frame.cell); if (i >= 0 && (half === null || (i < 12 ? 0 : 1) === half)) { setAt(i); setText(words[i]); } again(); };

  if (!frame) return null; const raised = up ? { translate: `0 ${-up * frame.cell}px` } : undefined; const stays = (event: MouseEvent) => event.preventDefault(); const said = (i: number) => (i === at ? (over ? '' : text || words[i]) : words[i]) || null;
  return <><Cross words={words.map((_, i) => said(i))} at={writes ? at : -1} full={fullOf(words.map((one, i) => (i === at && writes && text !== one ? null : one || null)))} shakes={wrong > 0} waits={busy} done={done} half={half} lift={lift} />
    <div className="seed-field put" style={phone ? place(frame, 'mc', 36, 288 + lift * 72, 1008, 1224) : place(frame, 'mc', 780, (6 + rowsOf(frame)[0]) * 60, 2340, (23 + rowsOf(frame)[1] - rowsOf(frame)[0]) * 60)} onClick={choose} />
    <div className={`find${over ? ' is-written is-open' : ''}`} style={raised}>
      {over && <Press hold="bl" x={36} y={1944} w={72} h={72} className="turns is-on" aria-label={t('back')} onClick={back}><Mark name="plus" /><Mark name="cross" /></Press>}
      <div className={`put${over ? '' : ' seed-hides'}`} style={over ? place(frame, 'bl', 132, 1944, 816, 72) : place(frame, 'mc', phone ? 540 : 1950, phone ? 864 : 1050, 2, 2)}><input ref={field} type="text" value={text} style={{ inset: 0, width: '100%', fontSize: Math.max(16, letters(frame, 40)) }} aria-label={t('words')} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="next" data-testid="known" onFocus={() => setAmong(true)} onBlur={() => setAmong(false)} onChange={(event) => write(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); put(text); } else if (event.key === 'Backspace' && !text && at > 0) { event.preventDefault(); setAt(at - 1); setText(words[at - 1]); } }} /></div>
      {over && <Press hold="bl" x={972} y={1944} w={72} h={72} aria-label={t('send')} onMouseDown={stays} onClick={() => put(text)}><Mark name="send" /></Press>}
    </div>
    {near.length > 0 && <ul className="pool" aria-label={t('words')} style={raised}>{near.map((word, i) => <li key={word}><Press className="button is-quiet is-centred comes" style={{ ...place(frame, 'bl', 196 + i * 344, 1748, 320, 96), fontSize: letters(frame, 40), ...late(i * 0.03) }} onMouseDown={stays} onClick={(event) => { flies(at, event.currentTarget); put(word); }}>{word}</Press></li>)}</ul>}
    {!over && !busy && !done && <Connects phone={phone} frame={frame} place={x !== null && y !== null ? spot : null} />}
    <span className="hush" role="status">{wrong ? t('wrong') : busy ? t('waits') : ''}</span></>;
}
/** Whoever has a wallet in Garden does not write its words: under them is one row, and a press on it opens Garden, from where the wallet comes by itself. Its address is written only where the app is not: on an iPhone, or when it is on another device. */
function Connects({ phone, frame, place: spot }: { phone: boolean; frame: Frame; /** The cube that was chosen for it. */ place: Place | null }) {
  const { t } = useWords(); const source = useSource(); const here = useHere(); const [how, setHow] = useState<'rests' | 'waits' | 'writes'>('rests'); const { wallets } = useKept(); const [text, setText] = useState(''); const [wrong, setWrong] = useState(false); const field = useRef<HTMLInputElement>(null); const writes = how === 'writes'; const open = how !== 'rests'; /** On a phone it goes over the keyboard, as far as that hides it. */ const up = useRaised(writes && phone); const row = Math.round((pointOf(frame, 'mc', 0, phone ? 1512 : 1440)[1] - frame.y0) / frame.cell); const lift = up ? Math.max(0, up - (frame.rows - 4 - row) + 1) : 0; useHoles('connects', [['mc', [phone ? [2, 21 - lift, 12, 1] : [open ? 25 : 27, 24, open ? 15 : 11, 1]]]]); useEffect(() => { if (writes) field.current?.focus({ preventScroll: true }); }, [writes]); useEffect(() => { if (!wrong) return; const timer = window.setTimeout(() => setWrong(false), 420); return () => window.clearTimeout(timer); }, [wrong]);
  /** It came, in the tab Garden opened: then it is here as well. */ const heard = JSON.stringify(wallets.filter((one) => one.garden).map((one) => [one.address, one.told?.at ?? 0])); const before = useRef(heard); useEffect(() => { if (how === 'waits' && heard !== before.current) go({ at: 'own' }, { instead: true }); }, [heard, how]);
  const u = frame.unit; const [x, y, w, h] = phone ? [108, 1512 - lift * 72, 864, 72] : open ? [1500, 1440, 900, 60] : [1620, 1440, 660, 60]; const size = letters(frame, phone ? 38 : 30); const sign = <i className="connects-sign" style={{ width: h * 0.7 * u, height: h * 0.7 * u }} />;
  const take = (said: string) => { const address = addressIn(said); if (!address) return false; void connect(address, source).then(() => { if (here.current) go({ at: 'own' }, { instead: true }); }); return true; };
  const paste = () => { void (navigator.clipboard?.readText?.() ?? Promise.reject(new Error('none'))).then((said) => { if (!take(said)) { setWrong(true); field.current?.focus(); } }, () => field.current?.focus()); };
  const asks = () => { before.current = heard; if (thisDevice() === 'iphone') { setHow('writes'); return; } setHow('waits'); openGarden({ place: spot }); };
  if (!open) return <Press hold="mc" x={x} y={y} w={w} h={h} className="connects comes" style={{ fontSize: size, ...late(0.4) }} onClick={asks}>{sign}<span className="say">{t('connect')}</span></Press>;
  if (!writes) return <div className="put connects is-open" style={{ ...place(frame, 'mc', x, y, w, h), fontSize: size }}>{sign}<button type="button" className="press say connects-waits" onClick={asks}>{t('gardenWaits')}</button><button type="button" className="press say tone-0" onClick={() => setHow('writes')}>{t('byAddress')}</button></div>;
  return <div className={`put connects is-open${wrong ? ' shakes' : ''}`} style={{ ...place(frame, 'mc', x, y, w, h), fontSize: size }}>{sign}<input ref={field} type="text" value={text} placeholder={t('address')} aria-label={t('address')} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} style={{ fontSize: phone ? Math.max(16, size) : size }} data-testid="address" onChange={(event) => { const { value } = event.target; setText(value); take(value); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (!take(text)) setWrong(true); } }} /><button type="button" className="press say tone-0" onClick={paste}>{t('paste')}</button></div>;
}
