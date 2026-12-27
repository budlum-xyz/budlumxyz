/**
 * What the land shows and what the server of budlum.xyz answers: one set of
 * words for both. An address is 64 characters of hex without `0x`; amounts are
 * whole numbers of the smallest unit, as text, because they can be larger than
 * a number holds; times are milliseconds since 1970.
 */
export type Address = string;
/** On the land: `x` goes to the right and `y` up. The land begins at 0, 0. */
export type Place = { x: number; y: number };
/** A plain cube, the flower of four petals, the wide flower. */
export type Role = 'person' | 'validator' | 'developer';

/** A wallet on the land. */
export type Cube = Place & {
  address: Address;
  /** Its `.bud` name, if it took one. */ name: string | null;
  role: Role;
  /** Nothing is in it. */ empty: boolean;
  /** Its owner chose the place. Where nobody did, the address says where it stands. */ claimed: boolean;
};
/** An application stands on the land as well, two cubes wide and two high: `x`, `y` is its cube below on the left. */
export type Tile = Place & { app: string };
export type Land = { cubes: Cube[]; tiles: Tile[] };
export type Box = { left: number; right: number; low: number; high: number };

/** How a consensus reaches agreement. Budlum listens to all of them. */
export type Consensus = 'pow' | 'pos' | 'poa' | 'bft' | 'dag' | 'poh' | 'pospace' | 'zk' | 'ai' | 'own';
/** How far a transfer is confirmed: in a block, final, and then by one, two or three other consensuses. */
export type Grade = 'block' | 'final' | 'dual' | 'triple';
export const GRADES: readonly Grade[] = ['block', 'final', 'dual', 'triple'];

export type Kind = 'send' | 'app' | 'nft' | 'swap' | 'stake' | 'name' | 'bridge' | 'reward' | 'place' | 'other';
export type Transfer = {
  hash: string; block: number; at: number; kind: Kind;
  from: Address; to: Address;
  token: string; amount: string; fee: string;
  /** The application it was made with. */ app: string | null;
  /** The NFT that went along. */ nft: string | null;
  grade: Grade;
};
export type Status = {
  /** `testnet`, `devnet`, and `example` where no node is asked. */ network: string; chain: number; example: boolean;
  block: number; final: number; at: number; /** Milliseconds from block to block. */ slot: number;
  wallets: number; validators: number; transfers: number;
};
export type Network = { id: string; name: string; consensus: Consensus; /** Whether it runs under Budlum's own roof. */ own: boolean; height: number | null };
export type Token = {
  id: string; symbol: string; name: string; network: string; consensus: Consensus; decimals: number;
  supply: string; holders: number;
  /** One whole of it in BUD, by the last swaps; `null` where nobody swapped yet. */ price: number | null;
  /** How the price went in a week: 0.04 is four hundredths up. */ week: number | null;
};
export type Holding = { token: string; amount: string };
export type AppUse = { app: string; uses: number; last: number };
/** A page or a site that stands under a `.bud` name. */
export type Site = { name: string; title: string; kind: 'site' | 'page'; owner: Address; at: number; /** Where it opens, when it can be opened. */ url: string | null };
export type Wallet = {
  cube: Cube; names: string[]; holdings: Holding[]; nfts: number; /** What a validator has put up. */ stake: string | null;
  since: number | null; last: number | null; sent: number; received: number; apps: AppUse[]; sites: Site[];
};
/** Everything that went between a wallet and one other. */
export type Tie = { who: Cube; app: string | null; out: number; in: number; /** In BUD's smallest unit; other tokens are counted and not added. */ sent: string; got: string; last: number };
export type Holder = { who: Cube; amount: string; /** Of all there is, from 0 to 1. */ share: number };
export type Holders = { token: Token; holders: Holder[]; /** Who of them sent it to whom, by their place in the list. */ ties: [from: number, to: number, times: number][] };
export type Nft = {
  id: string; title: string; tags: string[]; kind: 'post' | 'object' | 'goods'; owner: Address; author: Address; at: number;
  /** What it stands for, 64 characters: the flower on it comes from here. */ object: string; open: boolean; url: string | null;
};
/** One hand it went through. */
export type Step = { from: Address | null; to: Address; at: number; block: number; hash: string };
/** Goods on their way from company to company, and the NFT that proves it. */
export type Way = { nft: Nft; steps: Step[]; /** The wallets it went through, for their names and places. */ who: Cube[]; arrived: boolean };
export type App = { id: string; name: string; category: Category; developer: Address | null; url: string | null; verified: boolean; attested: boolean; uses: number; people: number; sign: string | null };
export type Category = 'budlum' | 'defi' | 'dearts' | 'desci' | 'social' | 'games' | 'ai' | 'rwa' | 'storage' | 'infra' | 'other';
export type Block = { height: number; at: number; hash: string; producer: Address | null; grade: Grade; transfers: Transfer[] };
export type Found =
  | { kind: 'wallet'; who: Cube }
  | { kind: 'site'; site: Site; who: Cube | null }
  | { kind: 'token'; token: Token }
  | { kind: 'app'; app: App }
  | { kind: 'nft'; nft: Nft }
  | { kind: 'block'; block: number; at: number }
  | { kind: 'transfer'; transfer: Transfer }
  | { kind: 'place'; place: Place; who: Cube | null };
/** Something new, as it happens. */
export type Live = { block: number; at: number; producer: Address | null; transfers: Transfer[] };
export type Page<T> = { list: T[]; /** Asked for with `before`, the next ones; `null` when this was all. */ next: string | null; /** How many there are altogether, where that is known. */ total: number | null };

/** Somebody takes a place. The proof is made by the wallet, see wallet/. */
export type Claim = Place & { address: Address; at: number; proof: string };
export type Taken = { ok: true; cube: Cube } | { ok: false; why: 'taken' | 'proof' | 'land' | 'late' | 'often' | 'away' };

/** Everything the page asks for. The server answers it over HTTP, and the example network in the page itself. */
export type Source = {
  readonly example: boolean;
  status(): Promise<Status>;
  land(box: Box): Promise<Land>;
  networks(): Promise<Network[]>;
  wallet(who: string): Promise<Wallet | null>;
  /** Cubes of these addresses, for names beside them. */ cubes(who: readonly Address[]): Promise<Cube[]>;
  transfers(ask: { who?: string; other?: string; token?: string; before?: string }): Promise<Page<Transfer>>;
  ties(who: string): Promise<Tie[]>;
  tokens(): Promise<Token[]>;
  holders(token: string): Promise<Holders | null>;
  nfts(ask: { owner?: string; words?: string; before?: string }): Promise<Page<Nft>>;
  way(nft: string): Promise<Way | null>;
  ways(): Promise<Way[]>;
  apps(): Promise<App[]>;
  search(words: string): Promise<Found[]>;
  block(height: number): Promise<Block | null>;
  transfer(hash: string): Promise<Transfer | null>;
  take(claim: Claim): Promise<Taken>;
  watch(tell: (live: Live) => void): () => void;
};
