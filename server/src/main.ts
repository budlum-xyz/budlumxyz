/**
 * The server of budlum.xyz: follows the testnet, keeps what happened, and
 * answers the page for whoever has no Garden of their own. It stands beside a
 * Garden app and asks that; beside a node alone it asks the node. Each month the
 * testnet begins anew on another chain, and the server goes over to it by
 * itself: everything it has comes from the chain, so it begins a new file and
 * lets the last one go.
 */
import { readdirSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { Live } from '../../shared/types.ts';
import { Answers } from './answer.ts';
import { configOf, networkOf } from './config.ts';
import { Door } from './door.ts';
import { Follower, WrongChain } from './follow.ts';
import { serve, type Serves } from './http.ts';
import { Places } from './places.ts';
import { Rpc } from './rpc.ts';
import { Store } from './store.ts';

const say = (text: string) => { process.stdout.write(`${new Date().toISOString()} ${text}\n`); }; const rests = (long: number) => new Promise((later) => { setTimeout(later, long); });
const config = configOf(process.env); const door = config.garden ? new Door(config.garden, config.places) : null;
type Month = { file: string; store: Store; follower: Follower; answers: Answers; places: Places };
const listeners = new Set<(live: Live) => void>(); let now: Month | null = null; let ends = false;
/** Requests that have begun are answered out of the file they began with. */
const LATER = 60_000;

/** The file of a month lies beside the others, and only the last one is kept. */
const [, name, end] = /^(.*?)(\.[a-z0-9]+)?$/i.exec(basename(config.data)) ?? []; const fileOf = (month: string) => (config.data === ':memory:' ? config.data : join(dirname(config.data), `${name}-${month}${end ?? ''}`));
function sweep(file: string): void { if (file === ':memory:') return; for (const one of readdirSync(dirname(file))) if (one.startsWith(`${name}-2`) && !one.startsWith(basename(file))) rmSync(join(dirname(file), one), { force: true }); }

async function begins(before: Month | null): Promise<Month> {
  if (!door) { const file = config.data; const store = new Store(config.data); if (config.team.length) store.settle(config.team); return { file, store, follower: new Follower(store, new Rpc(config.rpc, config.key), { first: config.first, chain: config.chain, say }), answers: new Answers(store, config), places: new Places(store) }; }
  for (let waits = 0; ; waits += 1) try {
    const { chain, month, door: key } = await door.month(); const file = fileOf(`${month}-${chain.replace(/^0x/, '').slice(-8)}`); /** The same chain once more, and not as it was read: then it is read again from its beginning. */ if (file === before?.file) { before.store.close(); for (const more of ['', '-wal', '-shm']) rmSync(`${file}${more}`, { force: true }); } const store = new Store(file, true); store.write('month', month); store.write('id', chain); sweep(file); say(`the testnet of ${month}, chain ${chain}`);
    return { file, store, follower: new Follower(store, door, { say, stands: () => door.stands(), nobody: key ? [key] : [] }), answers: new Answers(store, config), places: new Places(store, Date.now, (claim) => door.hand(claim)) };
  } catch (error) { if (ends) throw error; if (waits % 20 === 0) say(`waits for the app: ${error instanceof Error ? error.message : String(error)}`); await rests(Math.min(5000, 500 * (waits + 1))); }
}
const serves: Serves = {
  answers: null, places: null, watch: (tell) => { listeners.add(tell); return () => { listeners.delete(tell); }; }, proxies: config.proxies, say,
  well: () => ({ ok: now !== null && Date.now() - now.follower.heard < 60_000, block: now?.follower.height ?? -1, heard: now?.follower.heard ?? 0 }),
};
/** From now on it answers out of this month; what was before goes when nobody reads in it any more. */
async function goes(): Promise<void> {
  const before = now; const next = await begins(before); if (ends) { next.store.close(); return; } now = next; serves.answers = next.answers; serves.places = next.places; next.follower.watch((live) => { for (const tell of listeners) tell(live); });
  next.follower.start((error) => { if (door && error instanceof WrongChain) { say('the month is over, and the next one begins'); void goes().catch(fails); return; } say(`${error.message}. Nothing was changed; the server stops.`); void stops(1); }); if (before && before.file !== next.file) setTimeout(() => { before.store.close(); }, LATER).unref();
}
const { server, close } = serve(serves);
const stops = async (code: number) => { if (ends) return; ends = true; now?.follower.stop(); await close(); now?.store.close(); process.exit(code); }; const fails = (error: unknown) => { say(error instanceof Error ? error.message : String(error)); void stops(1); };
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void stops(0); });
server.on('error', fails);
server.listen(config.port, config.host, () => { say(`answers on http://${config.host}:${config.port}, asks ${config.garden ?? config.rpc}${config.garden || config.chain === null ? '' : `, only ${networkOf(config.chain)}`}`); }); void goes().catch(fails);
