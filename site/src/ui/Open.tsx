/**
 * Somebody comes, chooses a cube and opens a wallet on it: the place, the
 * words, the words once more, and the cube comes down. The keys are made in
 * this tab by the protocol's own wallet core and are forgotten at the end;
 * the page keeps the address, and nothing else.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { canTake, FAR, HOME, inside, onLand } from '../../../shared/land.ts';
import { shortOf } from '../../../shared/amounts.ts';
import type { Cube, Taken } from '../../../shared/types.ts';
import { useAsk, useNetwork } from '../net/network.ts';
import { learn } from '../net/known.ts';
import { go, keepWallet, nextFree } from '../store.ts';
import { useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { Opening } from '../wallet/open.ts';
import { Copy, CubeSign, Eyes, useFrame, Waits } from './bits.tsx';
import { Panel } from './Panel.tsx';
import { planOf } from './plan.ts';

/** The cube that is looked at is marked on the land, beside the panel. */
function useSpot(x: number, y: number) { const frame = useFrame(); useEffect(() => { if (!frame) return; const place = { x, y }; stage.mark(place); const { side } = planOf(frame); const [px, py] = stage.cornerOf(place); const { cell } = frame; if (frame.phone || stage.now().z !== 1 || px < cell * 4 || px > frame.width - (side + 4) * cell || py < cell * 6 || py > frame.height - cell * 8) stage.fly(place, { side: frame.phone ? 0 : side, down: frame.phone ? -Math.round(frame.rows * 0.17) : 0 }); return () => stage.mark(null); }, [x, y, frame]); }
const numberIn = (text: string) => (/^[-−]?\d{1,7}$/.test(text.trim()) ? Number(text.trim().replace('−', '-')) : null);
function PlaceFields({ x, y, onPlace = (place) => go({ at: 'place', ...place }, { instead: true }) }: { x: number; y: number; onPlace?: (place: { x: number; y: number }) => void }) {
  const { t } = useWords(); const [said, setSaid] = useState({ x: String(x), y: String(y) }); useEffect(() => setSaid({ x: String(x), y: String(y) }), [x, y]);
  const write = (next: { x: string; y: string }) => { setSaid(next); const [a, b] = [numberIn(next.x), numberIn(next.y)]; if (a !== null && b !== null && onLand({ x: a, y: b })) onPlace({ x: a, y: b }); };
  return <fieldset className="place-fields"><legend className="hush">{t('place')}</legend>{(['x', 'y'] as const).map((name) => <label key={name}><span>{name}</span><input type="text" inputMode="numeric" value={said[name]} maxLength={8} onChange={(event) => write({ ...said, [name]: event.target.value })} onKeyDown={(event) => { const step = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0; const had = numberIn(said[name]); if (step && had !== null) { event.preventDefault(); write({ ...said, [name]: String(had + step * (event.shiftKey ? 10 : 1)) }); } }} /></label>)}</fieldset>;
}
export function PlacePanel({ x, y }: { x: number; y: number }) {
  const { t } = useWords(); useSpot(x, y); const here = useAsk(`place ${x} ${y}`, (source) => source.land({ left: x, right: x, low: y, high: y })); const who = here.value?.cubes[0]; const taken = Boolean(who) || Boolean(here.value?.tiles.length); const ours = inside({ x, y }, HOME); const free = here.value !== undefined && !taken && canTake({ x, y });
  return <Panel title={t('place')} label={t('place')} onClose={() => go({ at: 'land' })}><PlaceFields x={x} y={y} />
    <div className="place-says" role="status"><CubeSign role={who?.role ?? 'person'} empty={!who} picked={free} />{here.value === undefined && !here.failed ? <Waits /> : taken ? t('placeTaken') : ours ? t('placeOurs') : Math.abs(x) > FAR || Math.abs(y) > FAR ? t('placeFar') : t('placeFree')}</div>
    <div className="does">{who ? <button type="button" className="button" onClick={() => go({ at: 'wallet', who: who.name ?? who.address, part: 'all' })}>{t('open')}</button> : <><button type="button" className="button" disabled={!free} onClick={() => go({ at: 'open', x, y })}>{t('openHere')}</button><button type="button" className="button is-line" disabled={!free} onClick={() => go({ at: 'known', x, y })}>{t('haveOne')}</button></>}</div></Panel>;
}

/** Which of the words are missing the second time, and what else lies there to choose from. */
function gapsOf(words: readonly string[], others: readonly string[]) { const random = crypto.getRandomValues(new Uint32Array(64)); let i = 0; const next = (below: number) => random[i++ % random.length] % below; const all = words.map((_, k) => k); const gaps: number[] = []; while (gaps.length < 6) gaps.push(...all.splice(next(all.length), 1)); gaps.sort((a, b) => a - b); const pool = [...gaps.map((k) => words[k]), ...others.filter((word) => !words.includes(word)).slice(0, 6)]; for (let k = pool.length - 1; k > 0; k--) { const j = next(k + 1); [pool[k], pool[j]] = [pool[j], pool[k]]; } return { gaps, pool }; }
/** The proof goes to the network, the wallet onto one's key, and its cube onto the land. */
async function takePlace(opening: Opening, address: string, x: number, y: number, network: ReturnType<typeof useNetwork>): Promise<Taken> {
  const { source, status } = network; if (!source || !status) return { ok: false, why: 'away' }; const at = Date.now(); const proof = await opening.place(status.chain, x, y, at); if (!proof) return { ok: false, why: 'proof' };
  const taken = await source.take({ address, x, y, at, proof }); if (taken.ok) { const { cube } = taken; learn([cube]); keepWallet({ address, name: cube.name, x: cube.x, y: cube.y, role: cube.role, mine: true }); } return taken;
}
type Step = { is: 'making' } | { is: 'words' } | { is: 'gaps' } | { is: 'taking' } | { is: 'done'; cube: Cube } | { is: 'failed'; why: Extract<Taken, { ok: false }>['why'] };
export function OpenPanel({ x, y }: { x: number; y: number }) {
  const { t } = useWords(); const network = useNetwork(); const opening = useRef<Opening | null>(null); const [step, setStep] = useState<Step>({ is: 'making' }); const [made, setMade] = useState<{ words: string[]; others: string[]; address: string } | null>(null); const [filled, setFilled] = useState<(number | null)[]>([]); const [wrong, setWrong] = useState(false); const [shown, setShown] = useState(true); useSpot(x, y);
  useEffect(() => { const one = new Opening(); opening.current = one; let here = true; void one.fresh().then((got) => { if (!here) return; if (!got) { setStep({ is: 'failed', why: 'away' }); return; } setMade(got); setStep({ is: 'words' }); }); return () => { here = false; one.close(); opening.current = null; }; }, []);
  const task = useMemo(() => (made ? gapsOf(made.words, made.others) : null), [made]); const close = () => go({ at: 'land' });
  const start = () => { setFilled(task ? task.gaps.map(() => null) : []); setWrong(false); setStep({ is: 'gaps' }); };
  const pick = (k: number) => { setWrong(false); setFilled((had) => { const at = had.indexOf(k); if (at >= 0) return had.map((one, i) => (i === at ? null : one)); const free = had.indexOf(null); return free < 0 ? had : had.map((one, i) => (i === free ? k : one)); }); };
  const take = () => { if (!made || !opening.current) return; setStep({ is: 'taking' }); void takePlace(opening.current, made.address, x, y, network).then((taken) => { if (!taken.ok) { setStep({ is: 'failed', why: taken.why }); return; } opening.current?.close(); setMade(null); setStep({ is: 'done', cube: taken.cube }); stage.mark(null); stage.drop(taken.cube); }); };
  const check = () => { if (!made || !task) return; if (task.gaps.every((gap, i) => { const k = filled[i]; return k !== null && k !== undefined && task.pool[k] === made.words[gap]; })) take(); else setWrong(true); };
  const title = step.is === 'gaps' ? t('orderTitle') : step.is === 'done' ? t('yours') : step.is === 'words' ? t('wordsTitle') : t('place');
  return <Panel title={title} label={title} onClose={close} onBack={step.is === 'gaps' ? () => setStep({ is: 'words' }) : undefined} actions={step.is === 'words' ? <Eyes open={shown} onPress={() => setShown((had) => !had)} /> : undefined}>
    {step.is === 'making' || step.is === 'taking' ? <Waits label={t(step.is === 'making' ? 'making' : 'taking')} /> : step.is === 'failed' ? <><p className="note" role="alert">{t(`why.${step.why}`)}</p><div className="does"><button type="button" className="button" onClick={() => (step.why === 'taken' || step.why === 'land' ? go({ at: 'place', x, y }) : made ? take() : close())}>{t(step.why === 'taken' || step.why === 'land' ? 'place' : 'again')}</button></div></>
      : step.is === 'words' && made ? <><p className="note">{t('wordsSays')}</p><ol className={`seed${shown ? '' : ' is-hidden'}`}>{made.words.map((word, i) => <li key={i}><span>{i + 1}</span><b>{shown ? word : '••••'}</b></li>)}</ol><p className="note">{t('keepsNot')}</p><div className="does"><button type="button" className="button" onClick={start}>{t('wrote')}</button></div></>
        : step.is === 'gaps' && made && task ? <><p className="note">{t('orderSays')}</p><ol className={`seed is-asked${wrong ? ' is-wrong' : ''}`}>{task.gaps.map((gap, i) => { const k = filled[i]; const has = k !== null && k !== undefined; return <li key={gap}><span>{gap + 1}</span><button type="button" className={has ? 'is-full' : ''} aria-label={`${gap + 1}`} onClick={() => { if (has) pick(k); }}>{has ? task.pool[k] : ''}</button></li>; })}</ol>
          <ul className="pool">{task.pool.map((word, k) => <li key={word}><button type="button" className={filled.includes(k) ? 'is-gone' : ''} aria-pressed={filled.includes(k)} onClick={() => pick(k)}>{word}</button></li>)}</ul>{wrong && <p className="note is-wrong" role="alert">{t('wrong')}</p>}<div className="does"><button type="button" className="button" disabled={filled.includes(null)} onClick={check}>{t('done')}</button></div></>
          : step.is === 'done' ? <Done cube={step.cube} /> : null}</Panel>;
}
function Done({ cube }: { cube: Cube }) {
  const { t } = useWords(); const { status } = useNetwork(); return <><div className="face"><CubeSign role={cube.role} empty={cube.empty} /><div><p className="face-name">{shortOf(cube.address)}</p><p className="mono">{shortOf(cube.address, 7)}<Copy text={cube.address} label={t('copy')} /></p><p><i>x</i> {cube.x} <i>y</i> {cube.y}</p></div></div><p className="note">{t(status?.example ? 'yoursExample' : 'needBud')}</p><div className="does"><button type="button" className="button" onClick={() => go({ at: 'own' })}>{t('key')}</button></div></>;
}

/** A wallet somebody has already: with its words, or its address alone to watch it. Words that open a wallet nobody has seen on the land yet are asked where it should stand. */
export function KnownPanel({ x, y }: { x: number | null; y: number | null }) {
  const { t } = useWords(); const network = useNetwork(); const [words, setWords] = useState(''); const [address, setAddress] = useState(''); const [says, setSays] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [done, setDone] = useState<Cube | null>(null); const [new_, setNew] = useState<{ address: string; x: number; y: number } | null>(null); const opening = useRef<Opening | null>(null); const place = x !== null && y !== null; const many = words.trim() ? words.trim().split(/\s+/).length : 0; useSpotIf(x, y);
  const forget = () => { opening.current?.close(); opening.current = null; }; useEffect(() => forget, []);
  const close = () => go(place ? { at: 'place', x, y } : stage.now().which === 'own' ? { at: 'own' } : { at: 'land' }); const keepOne = (cube: Cube, mine: boolean) => { learn([cube]); keepWallet({ address: cube.address, name: cube.name, x: cube.x, y: cube.y, role: cube.role, mine }); };
  const take = async (found: string, at: { x: number; y: number }) => { if (!opening.current) return; const taken = await takePlace(opening.current, found, at.x, at.y, network); if (!taken.ok) { setSays(t(`why.${taken.why}`)); return; } forget(); setWords(''); setNew(null); setDone(taken.cube); stage.mark(null); if (stage.now().which === 'land') stage.drop(taken.cube); };
  const doing = async (work: () => Promise<void>) => { setSays(null); setBusy(true); try { await work(); } catch { setSays(t('why.away')); } finally { setBusy(false); } };
  const bring = () => doing(async () => {
    forget(); opening.current = new Opening(); const found = await opening.current.known(words); if (!found) { forget(); setSays(t('badWords')); return; } if (place) { await take(found, { x, y }); return; }
    const had = await network.source?.wallet(found) ?? null; if (had) { forget(); keepOne(had.cube, true); go({ at: 'own' }); } else { setWords(''); setNew({ address: found, ...nextFree() }); }
  });
  const look = () => doing(async () => { const found = await network.source?.wallet(address.trim()) ?? null; if (!found) { setSays(t('noSuch')); return; } keepOne(found.cube, false); go({ at: 'own' }); });
  const title = done ? t('yours') : new_ ? t('place') : t('knownTitle'); return <Panel title={title} label={title} onClose={done ? () => go({ at: 'land' }) : close}>{done ? <Done cube={done} /> : <>{new_ ? <>
    <p className="note">{t('homeless')}</p><PlaceFields x={new_.x} y={new_.y} onPlace={(at) => { setSays(null); setNew({ ...new_, ...at }); }} /><div className="does"><button type="button" className="button" disabled={busy || !canTake(new_)} onClick={() => { void doing(() => take(new_.address, new_)); }}>{t('takeThis')}</button></div></> : <>
    <form onSubmit={(event) => { event.preventDefault(); if (many === 24 && !busy) void bring(); }}><label className="field-name" htmlFor="known-words"><span>{t('knownWords')}</span><span className="is-soft">{many}/24</span></label><textarea id="known-words" className="field" rows={5} value={words} placeholder={t('knownWordsHint')} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={(event) => { setWords(event.target.value); setSays(null); }} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); if (many === 24 && !busy) void bring(); } }} /><p className="note">{t('keepsNot')}</p><div className="does"><button type="submit" className="button" disabled={many !== 24 || busy}>{t('done')}</button></div></form>
    {!place && <><p className="or"><span>{t('or')}</span></p><form onSubmit={(event) => { event.preventDefault(); if (address.trim() && !busy) void look(); }}><label className="field-name" htmlFor="known-address"><span>{t('knownAddress')}</span></label><input id="known-address" className="field" type="text" value={address} placeholder={t('knownAddressHint')} autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(event) => { setAddress(event.target.value); setSays(null); }} /><div className="does"><button type="submit" className="button is-line" disabled={!address.trim() || busy}>{t('done')}</button></div></form></>}</>}{busy && <Waits label={t(new_ ? 'taking' : 'making')} />}{says && <p className="note is-wrong" role="alert">{says}</p>}</>}</Panel>;
}
function useSpotIf(x: number | null, y: number | null) { useEffect(() => { if (x === null || y === null) return; stage.mark({ x, y }); return () => stage.mark(null); }, [x, y]); }
