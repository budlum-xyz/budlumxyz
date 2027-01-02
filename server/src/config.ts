/** What the server is told when it starts. Everything has a value that is right on one's own machine. */
import { readFileSync } from 'node:fs';

export type Config = {
  /** Where the Garden app answers that stands beside the server, and the folder it takes places from. Then it is asked, and no node. */ garden: string | null; places: string | null;
  /** Where the node answers JSON-RPC, and its key if it wants one. */ rpc: string; key: string | null;
  /** The chain it has to be; another one is refused. */ chain: number | null;
  host: string; port: number;
  /** The file everything is kept in. */ data: string;
  /** How many proxies stand in front, each adding who asked. */ proxies: number;
  /** The team's wallets, in the order their cubes stand in on the first screen. */ team: readonly string[];
  /** Everybody the first block gave something to: the chain has no transfer that says so. */ first: readonly string[];
  /** Everything there is, in the smallest unit; `null` where that is what everybody has. */ supply: string | null;
  /** Where a site of a `.bud` name opens, with `{name}` in it. */ gateway: string | null;
};
const ADDRESS = /\b(?:0x)?([0-9a-f]{64})\b/gi;
const addressesIn = (text: string) => [...new Set([...text.matchAll(ADDRESS)].map((one) => (one[1] ?? '').toLowerCase()))];

export function configOf(env: Record<string, string | undefined>): Config {
  const number = (name: string, or: number, most: number) => {
    const said = env[name]; if (said === undefined || said === '') return or; const n = Number(said);
    if (!Number.isInteger(n) || n < 0 || n > most) throw new Error(`${name} has to be a whole number up to ${most}, not "${said}"`); return n;
  };
  const rpc = env.BUDLUM_RPC || 'http://127.0.0.1:8545'; if (!/^https?:\/\//.test(rpc)) throw new Error('BUDLUM_RPC has to begin with http:// or https://');
  const gateway = env.GATEWAY || null; if (gateway && !/^https:\/\/.*\{name\}/.test(gateway)) throw new Error('GATEWAY has to begin with https:// and have {name} in it');
  const garden = env.GARDEN || null; if (garden && !/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d{1,5})?\/?$/.test(garden)) throw new Error('GARDEN has to be on this machine: http://127.0.0.1:47613');
  const supply = env.SUPPLY || (garden ? null : '100000000000000'); if (supply !== null && !/^\d{1,20}$/.test(supply)) throw new Error('SUPPLY has to be a whole number of the smallest unit');
  return {
    garden, places: env.PLACES || null, rpc, key: env.BUDLUM_RPC_KEY_FILE ? readFileSync(env.BUDLUM_RPC_KEY_FILE, 'utf8').trim() : null, chain: env.CHAIN_ID ? number('CHAIN_ID', 0, 2 ** 48) : null,
    host: env.HOST || '127.0.0.1', port: number('PORT', 8790, 65_535), data: env.DATA || 'server/data/land.sqlite', proxies: number('PROXIES', 0, 8),
    team: addressesIn(env.TEAM ?? ''), first: env.GENESIS ? addressesIn(readFileSync(env.GENESIS, 'utf8')) : [], supply, gateway,
  };
}
export const networkOf = (chain: number) => ({ 45260: 'mainnet', 45261: 'testnet', 45262: 'devnet' })[chain] ?? `chain ${chain}`;
