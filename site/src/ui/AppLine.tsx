/** An app where it is only named: its sign goes to its page, and comes back from there. */
import type { CSSProperties } from 'react';
import type { App } from '../../../shared/types.ts';
import { signOf } from '../pictures.ts';
import { useParts } from './flies.ts';

const late = (s: number) => ({ '--late': `${s}s` }) as CSSProperties;
export function AppLine({ app, late_ }: { app: Pick<App, 'id' | 'name'>; late_: number }) {
  const { box, flown } = useParts<HTMLSpanElement>(`app ${app.id}`);
  return <span ref={box} className="app-line"><i data-part={`app ${app.id}`} className={flown ? 'flown' : 'comes'} style={{ backgroundImage: `url(${signOf(app) ?? ''})`, ...late(late_) }} /><span className="say comes" style={late(late_ + 0.06)}>{app.name}</span></span>;
}
