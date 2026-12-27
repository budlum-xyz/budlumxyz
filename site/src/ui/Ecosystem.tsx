/** The ecosystem: the apps that are used most, by their kind. Each word and each app stands in a place of its own. */
import { useEffect, useMemo, useState } from 'react';
import type { App, Category } from '../../../shared/types.ts';
import { count } from '../../../shared/amounts.ts';
import { useApps, useAppsTold } from '../net/known.ts';
import { go, toggleApp, useKept } from '../store.ts';
import { useWords } from '../words.ts';
import { AppSign, Cut, SignButton, useClear, useFrame, Waits } from './bits.tsx';
import { wideOf } from './Names.tsx';
import { planOf } from './plan.ts';
import { Title, Turns } from './Title.tsx';

const KINDS: readonly (Category | 'all')[] = ['all', 'budlum', 'defi', 'dearts', 'desci', 'social', 'games', 'ai', 'rwa', 'storage', 'infra'];
export function Ecosystem({ of }: { of: Category | 'all' }) {
  const frame = useFrame(); const apps = useApps(); const told = useAppsTold(); const { t, language } = useWords(); const { apps: kept } = useKept(); useClear(); const list = useMemo(() => apps.filter((one) => of === 'all' || one.category === of), [apps, of]); const [at, setAt] = useState(0); useEffect(() => setAt(0), [of]); if (!frame) return null; const { mid, first } = planOf(frame); const line = frame.phone ? 2 : 1; const { low } = frame; const middle = low ? Math.floor(mid / 2) : mid;
  // The kinds lie beside each other, each as wide as its word, with a cube between them; where there is no more room they go on below.
  const words = KINDS.map((kind) => ({ kind, wide: Math.ceil((wideOf(t(`of.${kind}`)) + 18) / frame.cell) })); const room = low ? mid - 2 : frame.columns - (frame.phone ? 2 : 12); const rows: (typeof words)[] = [[]]; for (const word of words) { const now = rows[rows.length - 1]; const had = now.reduce((sum, one) => sum + one.wide + 1, 0); if (now.length && had + word.wide > room) rows.push([word]); else now.push(word); } const top = first;
  const tall = 2; const step = low ? tall : tall + 1; const from = low ? 3 : top + rows.length * (line + 1) + 1; const wide = frame.phone ? 16 : low ? Math.floor(frame.columns - mid - 1) : Math.min(22, Math.max(16, Math.round(560 / frame.cell))); const left = frame.phone ? 1 : low ? Math.floor(mid) : Math.round(mid - wide / 2); const fits = Math.max(2, Math.floor((frame.rows - from - (low ? 2 : 4)) / step)); const from_ = at * (fits - 1); const shown = list.slice(from_, from_ + fits - 1); const further = list.length > from_ + fits - 1;
  return <><Title word="ecosystem" onClose={() => go({ at: 'land' })} /><nav aria-label={t('hot')} className="comes">{rows.map((row, r) => { let at = Math.round(middle - (row.reduce((sum, one) => sum + one.wide + 1, 0) - 1) / 2); return row.map(({ kind, wide: w }) => { const x = at; at += w + 1; return <Cut key={kind} at={[x, top + r * (line + 1), w, line]} className="kind"><button type="button" className={kind === of ? 'is-here' : ''} aria-current={kind === of ? 'page' : undefined} onClick={() => go({ at: 'ecosystem', of: kind }, { instead: true })}>{t(`of.${kind}`)}</button></Cut>; }); })}</nav>
    <section aria-label={t('hot')} className="comes">{!told ? <Cut at={[mid - 4, from, 8, 2]}><Waits /></Cut> : <ol key={`${of} ${at}`} className="apps">{shown.map((app, i) => <li key={app.id}><Cut at={[left, from + i * step, wide, tall]} className="app"><AppRow app={app} place={from_ + i + 1} kept={kept.includes(app.id)} uses={`${count(app.uses, language)} ${t('uses')}`} /></Cut></li>)}<li><Cut at={[left, from + shown.length * step, wide, tall]} className="app is-free"><span className="app-place">{list.length + 1}</span><span className="app-sign is-empty" aria-hidden="true" /><div><p>{t('yourApp')}</p><p className="is-soft">{t(frame.phone || low ? 'yourAppShort' : list.length ? 'yourAppSays' : 'noApps')}</p></div><a className="is-link" href="https://budlum.com/docs/" rel="noopener">{t('open')}</a></Cut></li></ol>}</section><Turns at={at} further={further} label={t('more')} onTurn={setAt} /></>;
}
function AppRow({ app, place, kept, uses }: { app: App; place: number; kept: boolean; uses: string }) {
  const { t } = useWords(); return <><span className="app-place">{place}</span><AppSign app={app} /><div><p>{app.name}</p><p className="is-green">{t(`of.${app.category}`)}</p></div><span className="app-uses is-soft">{uses}</span><SignButton name="key" on={kept} label={t(kept ? 'saved' : 'keepApp')} size={22} onPress={() => toggleApp(app.id)} />{app.url ? <a className="button" href={app.url} target="_blank" rel="noopener">{t('open')}</a> : <span className="button is-line is-still">{t('soon')}</span>}</>;
}
