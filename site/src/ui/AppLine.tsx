/** An app where it is only named: its sign goes to its page, and comes back from there. */
import type { CSSProperties } from 'react';
import type { App } from '../../../shared/types.ts';
import { keptAs, signOf } from '../pictures.ts';
import { useParts } from './flies.ts';
import { Who } from './bits.tsx';

const late = (s: number) => ({ '--late': `${s}s` }) as CSSProperties;
/** What an app is seen by. One that is only on the chain has no picture there: it has the flower of whoever made it. */
export function AppSign({ app, className = '', style }: { app: Pick<App, 'id' | 'url'>; className?: string; style?: CSSProperties }) { const picture = signOf(app); return <i className={`app-icon ${className}`} data-part={`app ${keptAs(app)}`} style={{ ...style, ...(picture ? { backgroundImage: `url(${picture})` } : {}) }}>{!picture && <Who cube={{ name: null, role: 'developer', empty: false }} className="fills" />}</i>; }
export function AppLine({ app, late_ }: { app: Pick<App, 'id' | 'name' | 'url'>; late_: number }) {
  const { box, flown } = useParts<HTMLSpanElement>(`app ${keptAs(app)}`);
  return <span ref={box} className="app-line"><AppSign app={app} className={flown ? 'flown' : 'comes'} style={late(late_)} /><span className="say comes" style={late(late_ + 0.06)}>{app.name}</span></span>;
}
