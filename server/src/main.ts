/** The server of budlum.xyz: follows a node of Budlum, keeps what happened, and answers the page. */
import { Answers } from './answer.ts';
import { configOf, networkOf } from './config.ts';
import { Follower } from './follow.ts';
import { serve } from './http.ts';
import { Places } from './places.ts';
import { Rpc } from './rpc.ts';
import { Store } from './store.ts';

const say = (text: string) => { process.stdout.write(`${new Date().toISOString()} ${text}\n`); };
const config = configOf(process.env); const store = new Store(config.data); if (config.team.length) store.settle(config.team);
const follower = new Follower(store, new Rpc(config.rpc, config.key), { first: config.first, chain: config.chain, say });
const { server, close } = serve({ answers: new Answers(store, config), places: new Places(store), watch: (tell) => follower.watch(tell), well: () => ({ ok: Date.now() - follower.heard < 60_000, block: follower.height, heard: follower.heard }), proxies: config.proxies, say });

let ends = false; const end = async (code: number) => { if (ends) return; ends = true; follower.stop(); await close(); store.close(); process.exit(code); };
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void end(0); });
follower.start((error) => { say(`${error.message}. Nothing was changed; the server stops.`); void end(1); });
server.on('error', (error) => { say(error.message); void end(1); });
server.listen(config.port, config.host, () => { say(`answers on http://${config.host}:${config.port}, asks ${config.rpc}${config.chain === null ? '' : `, only ${networkOf(config.chain)}`}`); });
