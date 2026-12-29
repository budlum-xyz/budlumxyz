# The server of budlum.xyz

It follows one node of Budlum over JSON-RPC, keeps what happened in one SQLite file, and answers the page. It only reads: there is no call in it that sends anything to the chain. Node 22.18 or newer runs it as it is, nothing has to be installed or built.

```bash
BUDLUM_RPC=http://127.0.0.1:8545 node server/src/main.ts
```

| Setting | What it is | Without it |
|---|---|---|
| `BUDLUM_RPC` | Where the node answers | `http://127.0.0.1:8545` |
| `BUDLUM_RPC_KEY_FILE` | A file with the node's `x-api-key` | none |
| `CHAIN_ID` | The only chain it may follow (45260 mainnet, 45261 testnet, 45262 devnet) | the first one it sees, and no other afterwards |
| `HOST`, `PORT` | Where it answers | `127.0.0.1`, `8790` |
| `DATA` | The file everything is kept in | `server/data/land.sqlite` |
| `PROXIES` | How many proxies stand in front of it | `0` |
| `GENESIS` | The genesis file: whoever has something from the first block stands on the land from the beginning | none |
| `TEAM` | The team's addresses, with commas, in the order of the cubes on the first screen (`TEAM` in `shared/land.ts`) | the cubes are the team's and lead to no wallet |
| `SUPPLY` | All there is, in the smallest unit | `100000000000000` |
| `GATEWAY` | Where the site of a name opens, for example `https://{name}.example.org/` | sites are named and not linked |

The node refuses more than its `rate_limit_per_minute`; the server asks about four things a second at rest and more while it catches up. Run it beside the node, or raise the limit for it.

## What it answers

All of it is JSON, in the words of `shared/types.ts`, and may be read from any page.

| Path | |
|---|---|
| `GET /v1/status` | The last block, how many wallets and transfers |
| `GET /v1/land?left&right&low&high` | The wallets and applications of a piece of the land, at most 400 wide |
| `GET /v1/cubes?who=a,b` | These wallets |
| `GET /v1/wallets/{who}`, `/ties` | A wallet by address, `.bud` name or `x,y`; and everybody it dealt with |
| `GET /v1/transfers?who&other&token&before`, `/{hash}` | Transfers, the newest first |
| `GET /v1/blocks/{height}` | A block |
| `GET /v1/tokens`, `/{id}/holders` | Tokens, and the largest holders with what went between them |
| `GET /v1/nfts?owner&words&before`, `/{id}/way` | NFTs, and every hand one went through |
| `GET /v1/apps`, `/v1/ways`, `/v1/search?words` | Applications, goods on their way, and everything at once |
| `POST /v1/places` | Somebody takes a cube |
| `GET /v1/live` | Server-sent events: `block`, each time one is made, with its transfers and whose cube got a flower or lost it (`turned`) |
| `GET /health` | 200 while the node answers |

## Places

The `x` and `y` in what is asked and answered count on without a gap, 0 among them. What somebody reads and writes, `x,y` for `{who}` and in the search too, has no 0: the point 0, 0 lies where four cubes meet, and those are 1, 1 and −1, 1 and −1, −1 and 1, −1 (`saidOf` and `heardOf` in `shared/land.ts`).

The protocol knows no places: they are kept here. A wallet whose owner chose none stands where its address says (`placeFor` in `shared/land.ts`). Whoever takes a cube sends a proof made by the wallet: signed with both the Ed25519 and the ML-DSA-87 key of the account over the chain, the cube and the time. It is checked with `placed` of `wallet/src/lib.rs`, the same code the page signs with, and anybody can check it again. It is no transaction and can never become one. One wallet stands on one cube and may move once an hour.

**Back up `DATA`.** Everything else in it can be read again from the chain; the table `claims` cannot.

## In front of it

`deploy/` has a unit for systemd, a `Dockerfile` and a `Caddyfile` with TLS. Then name the server in `site/public/config.json`, build and publish:

```json
{ "api": ["https://api.budlum.xyz"] }
```

The page asks the servers in this order and takes the first that answers. It may only ask itself, `*.budlum.xyz` and `*.budlum.com`; another host has to be added to the policy in `site/index.html`.
