/**
 * In the place of `garden-node`, where the installation is tried: it answers on
 * the same address, with the small town of app.ts on its chain, and brings
 * there whatever place somebody hands on. `--month` after so many seconds lets
 * the month end.
 */
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Claim } from '../../shared/types.ts';
import { town } from './app.ts';

const said = (name: string) => process.argv[process.argv.indexOf(name) + 1]; const places = process.argv.includes('--places') ? said('--places') : null; const app = await town().open(47613); process.stdout.write('garden-node is on, and is none\n');
if (places) setInterval(() => { for (const name of readdirSync(places).filter((one) => one.endsWith('.json'))) { const { whose, at, when, proof } = JSON.parse(readFileSync(join(places, name), 'utf8')) as { whose: string; at: [number, number]; when: number; proof: string }; app.brings({ address: whose, x: at[0], y: at[1], at: when, proof } satisfies Claim); rmSync(join(places, name)); } }, 300);
if (process.argv.includes('--month')) setTimeout(() => app.turns(), Number(said('--month')) * 1000);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void app.close().then(() => process.exit(0)); });
