/**
 * The ecosystem. An app stands in an opening of the ground, in the form of its
 * own petals, and one press opens it. Ours is the one that stands there first;
 * whatever else is registered on the chain is under it, small and beside each
 * other, and a press brings one into the opening. Where an app of the chain
 * leads to is written under its name, for anybody can call theirs anything.
 */
import { useEffect, type CSSProperties } from 'react';
import type { App } from '../../../shared/types.ts';
import { sameLook, useLook } from '../look/look.ts';
import { useApps } from '../net/known.ts';
import { GARDEN, keptAs, leadsTo } from '../pictures.ts';
import { go, keepApp } from '../store.ts';
import { useWords } from '../words.ts';
import type { Frame, Hole } from '../world/frame.ts';
import { AppSign } from './AppLine.tsx';
import { useParts } from './flies.ts';
import { letters, place, Press, useEmpty, useFrame, useHoles, useLight } from './bits.tsx';

/** The opening, row by row: column, row and how many. The sign stands in its middle, the name under it. */
const OPEN: { wide: readonly Hole[]; phone: readonly Hole[] } = {
  wide: [[31, 11, 2], [30, 12, 4], [29, 13, 6], [27, 14, 10], [26, 15, 12], [25, 16, 14], [25, 17, 14], [26, 18, 12], [27, 19, 10], [28, 20, 8], [28, 21, 8], [30, 22, 4], [31, 23, 2]],
  phone: [[7, 7, 2], [6, 8, 4], [5, 9, 6], [4, 10, 8], [4, 11, 8], [5, 12, 6], [5, 13, 6], [5, 14, 6], [6, 15, 4], [7, 16, 2]],
};
/** So many of the others have room, and each so many cubes; the row they stand in, and the line in the middle. Everybody is found by the search. */
const ROW = { wide: { most: 5, wide: 4, high: 3, row: 25, mid: 32, sign: 92, size: 26 }, phone: { most: 3, wide: 4, high: 3, row: 18, mid: 8, sign: 108, size: 30 } } as const;
type One = Pick<App, 'id' | 'name' | 'url'>;
/** Ours may be on the chain as well: it is not there twice. */
const isOurs = ({ id, url }: One) => id === GARDEN.id || Boolean(url && GARDEN.url && url.startsWith(GARDEN.url));
const late = (s: number) => ({ '--late': `${s}s` }) as CSSProperties;

export function EcosystemSheet({ id }: { id: string | null }) {
  const frame = useFrame(); const phone = frame?.phone ?? false; const apps = useApps(); const app: One = (id ? apps.find((one) => one.id === id && !isOurs(one)) : undefined) ?? GARDEN; const ours = app === GARDEN;
  /** An app that is gone with the month, or never was: then ours is there. */ const none = id !== null && ours && apps.length > 0; useEffect(() => { if (none) go({ at: 'ecosystem', id: null }, { instead: true }); }, [none]); const others = [...(ours ? [] : [GARDEN]), ...apps.filter((one) => !isOurs(one) && one.id !== app.id)].slice(0, ROW[phone ? 'phone' : 'wide'].most);
  useEmpty('ground', 'gather', 'mc', phone ? [[540, 792]] : [[1920, 1020]]); useHoles('app', [['mc', OPEN[phone ? 'phone' : 'wide']]], (c, r, f) => (Math.abs(c + 0.5 - f.columns / 2) + Math.abs(r + 1 - f.mid)) * 0.022); useLight('app', phone ? { hold: 'mc', x: 540, y: 820, rx: 760, ry: 860, lines: 0.8, glow: 0.05 } : { hold: 'mc', x: 1920, y: 1050, rx: 1240, ry: 1080, lines: 0.8, glow: 0.05 }); if (!frame) return null;
  return <><Opened key={app.id} app={app} phone={phone} frame={frame} /><Others all={others} phone={phone} frame={frame} /></>;
}
function Opened({ app, phone, frame }: { app: One; phone: boolean; frame: Frame }) {
  const { t } = useWords(); /** The address takes the colours along that are on now. */ useLook(); /** Its sign comes from where it was named, and goes back there. */ const { box, flown } = useParts<HTMLElement>(`app ${keptAs(app)}`); const u = frame.unit; const s = phone ? 168 : 144; const host = leadsTo(app); const style = { ...place(frame, 'mc', phone ? 456 : 1848, phone ? 720 : 924), width: s * u } as CSSProperties;
  const inner = <><AppSign app={app} className={flown ? 'flown' : 'comes'} style={{ width: s * u, height: s * u }} /><b className="say is-bold comes cuts" style={{ fontSize: letters(frame, phone ? 50 : 42), marginTop: 22 * u, maxWidth: (phone ? 408 : 560) * u, ...late(0.12) }} title={app.name.length > 18 ? app.name : undefined}>{app.name}</b>{host && <span className="say tone-2 comes cuts" style={{ fontSize: letters(frame, phone ? 34 : 28), marginTop: 6 * u, maxWidth: (phone ? 408 : 560) * u, ...late(0.18) }} title={host.length > 24 ? host : undefined}>{host}</span>}</>;
  if (!app.url) return <div ref={(one) => { box.current = one; }} className="app-open" style={style}>{inner}</div>; const { url } = app;
  return <a ref={(one) => { box.current = one; }} className="app-open" href={sameLook(url)} target="_blank" rel="noopener noreferrer" style={style} aria-label={`${app.name}, ${host ? `${host}, ` : ''}${t('open')}`} onClick={() => keepApp(keptAs(app))}>{inner}</a>;
}
/** What else there is, small and beside each other, in a row under the opening. */
function Others({ all, phone, frame }: { all: readonly One[]; phone: boolean; frame: Frame }) {
  const { wide, high, row, mid, sign, size } = ROW[phone ? 'phone' : 'wide']; const c = phone ? 72 : 60; const u = frame.unit; const many = all.length * wide; useHoles('others', many ? [['mc', [[mid - many / 2, row, many, high]]]] : null); if (!many) return null;
  return <div className="put apps-others" style={place(frame, 'mc', (phone ? 540 : 1920) - (many * c) / 2, row * c, many * c, high * c)} role="list">{all.map((app, i) => <div key={app.id} role="listitem" style={{ width: wide * c * u }}><Press className="apps-other comes" style={late(0.2 + i * 0.05)} aria-label={[app.name, leadsTo(app)].filter(Boolean).join(', ')} onClick={() => go({ at: 'ecosystem', id: app.id === GARDEN.id ? null : app.id }, { instead: true })}><AppSign app={app} style={{ width: sign * u, height: sign * u }} /><span className="say tone-2 cuts" style={{ fontSize: letters(frame, size), marginTop: 10 * u, maxWidth: (wide * c - 24) * u }}>{app.name}</span></Press></div>)}</div>;
}
