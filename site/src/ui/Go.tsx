/**
 * Go: goods on their way from company to company. What somebody bought has an
 * NFT, and whoever hands the goods on hands that on as well. So the way lies
 * on the land, lit from cube to cube, and can be proven step by step.
 */
import { useEffect, useMemo } from 'react';
import type { Way } from '../../../shared/types.ts';
import { count, shortOf } from '../../../shared/amounts.ts';
import { useAsk } from '../net/network.ts';
import { learn } from '../net/known.ts';
import { go } from '../store.ts';
import { exactly, useWords } from '../words.ts';
import { stage } from '../world/stage.ts';
import { CubeSign, Failed, nameOf, useFrame, Waits } from './bits.tsx';
import { Names } from './Names.tsx';
import { Painter } from '../world/painter.ts';
import { Panel } from './Panel.tsx';
import { planOf } from './plan.ts';
import { Thing } from './Thing.tsx';

const dayOf = (at: number, language: string) => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(at);
export function Go({ way: id }: { way: string | null }) {
  const { t, language } = useWords(); const frame = useFrame(); const ways = useAsk('ways', (source) => source.ways()); const list = useMemo(() => ways.value ?? [], [ways.value]); const known = list.find((one) => one.nft.id === id); const alone = useAsk(id && ways.value && !known ? `way ${id}` : null, (source) => source.way(id ?? '')); const way: Way | null = known ?? alone.value ?? (id ? null : list[0] ?? null); const cubes = useMemo(() => (way ? way.steps.flatMap(({ to }) => way.who.find((one) => one.address === to) ?? []) : []), [way]);
  useEffect(() => { learn(cubes); }, [cubes]);
  useEffect(() => { if (!frame || !cubes.length) return; const { side, under } = planOf(frame); stage.frameAll(cubes, frame.phone ? { room: 2, rows: 11, down: frame.rows / 2 - 12 } : under ? { room: 4, rows: under - 8, down: frame.rows / 2 - (under + 4) / 2 } : { side, room: 6 }); stage.lead(cubes, cubes.length - 1); stage.clear(cubes.map((one) => one.address)); return () => { stage.lead(null); stage.clear(null); }; }, [cubes, frame]); const trail = useMemo(() => cubes.slice(1).flatMap((to, i) => Painter.way(cubes[i], to)), [cubes]);
  const plan = frame ? planOf(frame) : null; return <>{!frame?.phone && <Names all={cubes.map((cube, i) => ({ x: cube.x, y: cube.y, name: `${i + 1}  ${nameOf(cube)}` }))} round={trail} side={plan && !plan.under ? plan.side : 0} />}
    <Panel at={frame?.phone ? (_, rows) => [1, 19, 16, Math.min(frame.rows - 23, rows)] : frame && plan?.under ? ([c, , w], rows) => [c, plan.under, w, Math.min(frame.rows - plan.under - 4, rows)] : undefined} title={<span className="word-title">go</span>} label="Go" onClose={() => go({ at: 'land' })}>{ways.failed ? <Failed again={ways.again} /> : !ways.value ? <Waits /> : <><p className="note">{t('goSays')}</p>{!list.length && !way && <p className="note">{t('goNone')}</p>}
      <ul className="goods" aria-label={t('goSearch')}>{list.map((one) => <li key={one.nft.id}><button type="button" className={one === way ? 'is-here' : ''} aria-pressed={one === way} onClick={() => go({ at: 'go', way: one.nft.id }, { instead: true })}><Thing nft={one.nft} /><span><b>{one.nft.title}</b><span className="is-soft">{count(one.steps.length, language)} {t('steps')} · {t(one.arrived ? 'goArrived' : 'goOnWay')}</span></span></button></li>)}</ul>
      {way && <><h3 className="part-head">{way.nft.title}</h3><ol className="steps">{way.steps.map((step, i) => { const who = way.who.find((one) => one.address === step.to); return <li key={step.hash} className={i === way.steps.length - 1 ? (way.arrived ? 'is-end' : 'is-now') : ''}><button type="button" className="who" onClick={() => go({ at: 'wallet', who: who?.name ?? step.to, part: 'all' })}>{who && <CubeSign role={who.role} empty={who.empty} />}<span>{who ? nameOf(who) : shortOf(step.to)}</span></button><span className="is-soft">{i === 0 ? t('goMade') : i === way.steps.length - 1 && way.arrived ? t('goArrived') : ''}</span><button type="button" className="is-link step-when" title={exactly(step.at, language)} onClick={() => go({ at: 'block', block: step.block })}>{dayOf(step.at, language)}</button></li>; })}</ol><button type="button" className="button is-line" onClick={() => go({ at: 'nft', id: way.nft.id })}>NFT #{way.nft.id}</button></>}</>}</Panel></>;
}
