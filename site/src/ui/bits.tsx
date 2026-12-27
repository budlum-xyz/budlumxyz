/** Small parts that many places of the page are made of. */
import { Component, createRef, useEffect, useLayoutEffect, useState, type ComponentProps, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import { GRADES, type App, type Cube, type Grade, type Role, type Token } from '../../../shared/types.ts';
import { shortOf } from '../../../shared/amounts.ts';
import { colourOf } from '../own/colour.ts';
import { PETALS, CUBE, type Hole } from '../own/ground.ts';
import { Duo, Eye, Sign } from '../own/Sign.tsx';
import type { SignName } from '../own/signs.ts';
import { pictureOf } from '../marks.ts';
import { say, useWords } from '../words.ts';
import { stage, type Shown } from '../world/stage.ts';
import type { Frame } from '../world/frame.ts';

export function useStage<T>(pick: (shown: Shown) => T): T { return useSyncExternalStore(stage.watch, () => pick(stage.now()), () => pick(stage.now())); }
export const useFrame = (): Frame | null => useStage((shown) => shown.frame);
/** The wallets step aside as long as this is open: it needs the land for itself. */
export function useClear() { useEffect(() => { stage.clear([]); return () => stage.clear(null); }, []); }
/** How many cubes of the page a line of a list takes: enough to be pressed. */
export const lineOf = (frame: Frame) => (frame.cell >= 26 ? 1 : 2);

/** On the cubes of the page: the first column and row, how many of each. */
export const on = ([c, r, w, h]: Hole): CSSProperties => ({ position: 'absolute', left: `calc(var(--x0) + var(--c) * ${c})`, top: `calc(var(--y0) + var(--c) * ${r})`, width: `calc(var(--c) * ${w})`, height: `calc(var(--c) * ${h})` });
/** A place cut out of the ground: the cubes under it are taken away, and nothing is laid there instead. */
export function Cut({ at, open = true, style, children, ...rest }: { at: Hole; /** Whether its cubes are gone. */ open?: boolean } & ComponentProps<'div'>) { return <div {...rest} style={{ ...on(at), ...style }} data-hole={open ? at.join(' ') : undefined}>{children}</div>; }

/** A cube of the brand page in the text: the plain one, the flower, the wide flower. */
export function CubeSign({ role = 'person', empty = false, size, picked = false }: { role?: Role; empty?: boolean; size?: number | string; picked?: boolean }) {
  const turns = role === 'person' ? [0] : role === 'validator' ? [0, 45] : [-22, 22, 0, 45]; const style = size === undefined ? undefined : { width: size, height: size };
  return <svg className={`cube${empty ? ' is-empty' : ''}${picked ? ' is-picked' : ''} is-${role}`} viewBox={`0 0 ${CUBE} ${CUBE}`} style={style} aria-hidden="true"><rect className="cube-body" width={CUBE} height={CUBE} /><rect className="cube-edge" x="2" y="2" width={CUBE - 4} height={CUBE - 4} />{turns.map((turn, i) => <path key={turn} className={`cube-leaf${i ? ' is-turned' : ''}`} d={PETALS} transform={`rotate(${turn} ${CUBE / 2} ${CUBE / 2})`} />)}</svg>;
}
/** A token: a cube with its letters. Budlum's own has the sparkle. */
export function TokenSign({ token, size }: { token: Pick<Token, 'symbol' | 'network'>; size?: number | string }) { const style = size === undefined ? undefined : { width: size, height: size }; return <span className={`token${token.network === 'budlum' ? ' is-own' : ''}`} style={style} aria-hidden="true">{token.network === 'budlum' ? <Sign name="sparkle" size={18} /> : token.symbol.slice(0, 1).toLowerCase()}</span>; }
export function AppSign({ app }: { app: Pick<App, 'sign' | 'name'> }) { const picture = pictureOf(app.sign); return <span className="app-sign" aria-hidden="true">{picture ? <img src={picture} alt="" width="256" height="256" /> : app.name.slice(0, 1).toLowerCase()}</span>; }

export const nameOf = (who: Pick<Cube, 'address' | 'name'>, ends = 5) => who.name ?? shortOf(who.address, ends);
/** How many consensuses confirmed it: one petal for each that is done. */
export function Petals({ grade }: { grade: Grade }) { const done = GRADES.indexOf(grade) + 1; const { t } = useWords(); return <svg className="petals" viewBox="0 0 184 184" role="img" aria-label={t(`grade.${grade}`)}><title>{t(`grade.${grade}`)}</title>{[0, 1, 2, 3].map((i) => <path key={i} className={i < done ? 'is-done' : ''} transform={`rotate(${i * 90} 92 92)`} d="M92 92L92 88C96.42 88 100 84.42 100 80C100 35.82 135.82 0 180 0L184 0L184 4C184 48.18 148.18 84 104 84C99.58 84 96 87.58 96 92Z" />)}</svg>; }

/** A sign that can be pressed: at rest its edges, pressed a soft body with light on it. */
export function SignButton({ name, as, on: pressed = false, label, size = 22, onPress, className = '', ...rest }: { name: SignName; as?: SignName; on?: boolean; label: string; size?: number; onPress: () => void; className?: string } & Omit<HTMLAttributes<HTMLButtonElement>, 'onPress'>) {
  return <button type="button" {...rest} className={`sign-button ${className}`} aria-label={label} title={label} onClick={onPress}><Duo name={name} as={as ?? name} on={pressed} size={size} /></button>;
}
/** Copies something, and says so for a moment. */
export function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false); const { t } = useWords(); useEffect(() => { if (!done) return; const timer = window.setTimeout(() => setDone(false), 1400); return () => window.clearTimeout(timer); }, [done]);
  return <><SignButton name="copy" on={done} label={done ? t('copied') : label} size={16} className="is-small" onPress={() => { void navigator.clipboard?.writeText(text).then(() => setDone(true), () => undefined); }} /><span className="hush" role="status">{done ? t('copied') : ''}</span></>;
}
/** The eye: what is secret is seen while it is open. */
export function Eyes({ open, onPress }: { open: boolean; onPress: () => void }) { const { t } = useWords(); return <button type="button" className="sign-button" aria-label={t(open ? 'hide' : 'show')} title={t(open ? 'hide' : 'show')} aria-pressed={open} onClick={onPress}><Eye open={open} size={22} /></button>; }
/** Something is on its way: his four petals, one after another. */
export function Waits({ label }: { label?: string }) { return <p className="waits" role="status"><svg className="thinks" viewBox="0 0 184 184" width="17" height="17" aria-hidden="true">{[0, 1, 2, 3].map((i) => <g key={i} transform={`rotate(${i * 90} 92 92)`}><path className="thinks-petal" style={{ '--i': i } as CSSProperties} d="M92 92L92 88C96.42 88 100 84.42 100 80C100 35.82 135.82 0 180 0L184 0L184 4C184 48.18 148.18 84 104 84C99.58 84 96 87.58 96 92Z" /></g>)}</svg><span>{label ?? say('loading')}</span></p>; }
export function Failed({ again }: { again: () => void }) { const { t } = useWords(); return <div className="failed" role="alert"><p>{t('failed')}</p><button type="button" className="button is-line" onClick={again}>{t('again')}</button></div>; }

/** The height of something that grows by itself, in whole cubes. */
export function useRows(cell: number): [ref: (node: HTMLElement | null) => void, rows: number] {
  const [rows, setRows] = useState(0); const [node, setNode] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => { if (!node) return; const read = () => setRows(Math.ceil((node.offsetHeight - 1) / cell)); read(); const seen = new ResizeObserver(read); seen.observe(node); return () => seen.disconnect(); }, [node, cell]);
  return [setNode, rows];
}
/** For what scrolls: where it goes on above or below, its edge is soft there. */
export function useSoft(): (node: HTMLElement | null) => void {
  const [node, setNode] = useState<HTMLElement | null>(null);
  useEffect(() => { if (!node) return; const read = () => { node.classList.toggle('goes-up', node.scrollTop > 1); node.classList.toggle('goes-on', node.scrollTop + node.clientHeight < node.scrollHeight - 2); }; read(); node.addEventListener('scroll', read, { passive: true }); const seen = new ResizeObserver(read); seen.observe(node); for (const one of node.children) seen.observe(one); return () => { node.removeEventListener('scroll', read); seen.disconnect(); }; }, [node]);
  return setNode;
}
/**
 * What closed is still seen going for a moment, while its cubes come back
 * under it. It is only a picture of it: the thing itself is gone at once, so
 * that it lets go of the land before the next one takes hold of it.
 */
export class Goes extends Component<{ of: string; /** Another word for something else. */ long?: number; children: ReactNode }> {
  private readonly here = createRef<HTMLDivElement>(); private readonly gone = createRef<HTMLDivElement>(); private timer = 0;
  override getSnapshotBeforeUpdate(before: Readonly<{ of: string }>): HTMLElement | null {
    const { current } = this.here; if (!current || before.of === this.props.of || !current.childElementCount) return null; const picture = current.cloneNode(true) as HTMLElement; const [from, to] = [current.querySelectorAll('canvas'), picture.querySelectorAll('canvas')];
    to.forEach((canvas, i) => { const had = from[i]; canvas.width = had.width; canvas.height = had.height; if (had.width && had.height) canvas.getContext('2d')?.drawImage(had, 0, 0); }); for (const one of picture.querySelectorAll('[id]')) one.removeAttribute('id'); const down = [...current.querySelectorAll('.panel-body, .table-scroll')].map((one) => one.scrollTop); picture.querySelectorAll<HTMLElement>('.panel-body, .table-scroll').forEach((one, i) => { one.dataset.down = String(down[i]); });
    picture.className = 'is-going'; picture.inert = true; picture.setAttribute('aria-hidden', 'true'); return picture;
  }
  override componentDidUpdate(_: unknown, __: unknown, picture: HTMLElement | null) { const { current } = this.gone; if (!picture || !current) return; window.clearTimeout(this.timer); current.replaceChildren(picture); for (const one of picture.querySelectorAll<HTMLElement>('[data-down]')) one.scrollTop = Number(one.dataset.down); this.timer = window.setTimeout(() => current.replaceChildren(), this.props.long ?? 150); }
  override componentWillUnmount() { window.clearTimeout(this.timer); }
  override render() { return <><div ref={this.gone} /><div key={this.props.of} ref={this.here} className="comes">{this.props.children}</div></>; }
}
/** The colours of the page for whatever is painted by hand. */
export const paintOf = (...names: string[]) => names.map((name) => colourOf(name));
