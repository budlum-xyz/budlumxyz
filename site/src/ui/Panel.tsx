/**
 * What stands open beside the land. It is as long as what is in it, in whole
 * cubes, and no longer than there is room; then it scrolls. In its corner is
 * the cross. While it closes, its cubes come back.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Hole } from '../own/ground.ts';
import { useWords } from '../words.ts';
import { Cut, SignButton, useFrame, useRows, useSoft } from './bits.tsx';
import { useMenu } from './menu.ts';
import { planOf } from './plan.ts';
import { stage } from '../world/stage.ts';

type Props = { title: ReactNode; /** For whoever does not see it, where the title is a picture. */ label: string; onClose: () => void; /** To where one came from inside of it. */ onBack?: () => void; actions?: ReactNode; children: ReactNode; className?: string; /** Elsewhere than on the right. */ at?: (most: Hole, rows: number) => Hole; /** As high as it can be, whatever is in it. */ full?: boolean };
export function Panel({ title, label, onClose, onBack, actions, children, className = '', at, full = false }: Props) {
  const frame = useFrame(); const menu = useMenu(); const place = useRef<HTMLElement>(null); const { t } = useWords(); const [inner, rows] = useRows(frame?.cell ?? 30); const body = useSoft();
  useEffect(() => { const one = place.current; if (one && !(document.activeElement instanceof HTMLInputElement) && !one.contains(document.activeElement)) one.focus({ preventScroll: true }); return () => queueMicrotask(() => stage.come()); }, []);
  if (!frame) return null; const most = planOf(frame, menu).panel; const head = frame.phone ? 2 : frame.cell >= 26 ? 2 : 2; const high = full ? most[3] : Math.min(most[3], Math.max(head + 1, head + rows)); const hole: Hole = at ? at(most, high) : [most[0], most[1], most[2], high];
  return <Cut at={hole} className={`panel ${className}`}><section ref={place} tabIndex={-1} aria-label={label} className="panel-page">
    <header className="panel-head">{onBack ? <SignButton name="tip" label={t('back')} size={20} className="is-back" onPress={onBack} /> : <SignButton name="cross" label={t('close')} size={18} onPress={onClose} />}<h2>{typeof title === 'string' ? <span>{title}</span> : title}</h2><span className="panel-does">{actions}</span></header>
    <div ref={body} className="panel-body"><div ref={inner} className="panel-inner">{children}</div></div></section></Cut>;
}
