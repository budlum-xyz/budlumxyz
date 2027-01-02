# The server of budlum.xyz

For whoever has no Garden of their own: an iPhone, Safari, somebody who only looks. It follows the testnet, keeps what happened in one SQLite file, and answers the page. It stands beside `garden-node`, which is the Garden app without a window: a validator like every phone, and no heavier. Every month the testnet begins anew, and both go over by themselves.

## Set it up

A machine with Debian 12 or Ubuntu 24.04 (or newer), x64 or arm64, whose ports 80 and 443 are open, and a name that leads to it. Then one line:

```bash
curl -fsSL https://raw.githubusercontent.com/budlum-xyz/budlumxyz/main/deploy/install.sh | sudo sh -s -- api.budlum.xyz
```

It brings Node, Caddy with a certificate for the name, `garden-node` and this server, each checked against its SHA-256 where one is published, starts them as the user `budlumxyz`, and says whether they answer. It takes a few minutes, most of them to join the testnet. Nothing of a person is on the machine: no words, no keys but those of this one validator.

Then the page has to know the address: add it to `api` in `site/public/config.json`, `npm run build`, commit. All addresses there are asked at once and the first that answers is taken, so every validator can run one and none has to be up all the time.

| To | Do |
|---|---|
| renew it | The same line once more. If the new one does not answer, what ran before is put back |
| look whether it is well | `curl https://api.budlum.xyz/health` says 200 while the chain is read, 503 before |
| read what it says | `journalctl -u budlumxyz -u garden-node -f` |
| go back by hand | `ls /opt/budlumxyz`, `ln -sfn /opt/budlumxyz/<the one before> /opt/budlumxyz/now`, `systemctl restart garden-node budlumxyz` |
| take it away | `… \| sudo sh -s -- --remove` |

**When something is missing.** *No certificate*: the name does not lead to this machine yet, or port 80 is shut; `journalctl -u caddy` says which, and it goes on trying. *503 for longer than some minutes*: the node has not found the others; it needs to reach any address outside over UDP and TCP, nothing has to be let in. *Something else has port 443*: the line leaves it alone. Let it pass the name on to `http://127.0.0.1:8790`, add whoever asks to `X-Forwarded-For`, and hold nothing back, for `/v1/live` never ends (`proxy_buffering off` in nginx).

Nothing has to be backed up: what happened is on the chain, and the places people took are kept by every phone.

## What it does with a month

`garden-node` says which chain it is on and which month that is. The server begins a file for it, `land-2027-01-4533bb37.sqlite`, reads the chain from its first block, and answers out of it. When the chain is another one it begins the next file, goes over once that is there, and lets the last one go. Who stands where it takes from the app and does not reckon itself: every phone comes to the same.

What somebody takes on the page comes as `POST /v1/places`. The server checks the proof, writes it as a file into `PLACES`, and `garden-node` brings it to the chain, up to eight in one transfer to itself. The server can sign nothing for anybody, and what it passes on everybody can check again.

## Settings

The line needs none. Whoever starts it by hand:

```bash
garden-node --dir ~/.budlum-node --places /tmp/places &
GARDEN=http://127.0.0.1:47613 PLACES=/tmp/places node server/src/main.ts
```

Node 22.18 or newer runs it as it is, nothing has to be installed or built.

| Setting | What it is | Without it |
|---|---|---|
| `GARDEN` | Where the app beside it answers; only on this machine | a node is asked instead |
| `PLACES` | The folder the app takes places from | places cannot be taken here |
| `HOST`, `PORT` | Where it answers | `127.0.0.1`, `8790` |
| `DATA` | The file; beside an app each month has its own, with the month in its name | `server/data/land.sqlite` |
| `PROXIES` | How many proxies stand in front of it | `0` |
| `GATEWAY` | Where the site of a name opens, for example `https://{name}.example.org/` | sites are named and not linked |

**Beside a node alone**, without an app, it follows one chain for good (`BUDLUM_RPC=http://127.0.0.1:8545`; `deploy/Dockerfile` is for this). Then there is more to say:

| Setting | What it is | Without it |
|---|---|---|
| `BUDLUM_RPC`, `BUDLUM_RPC_KEY_FILE` | Where the node answers, and a file with its `x-api-key` | `http://127.0.0.1:8545`, none |
| `CHAIN_ID` | The only chain it may follow | the first one it sees, and no other afterwards |
| `GENESIS` | The genesis file: whoever has something from the first block stands on the land from the beginning | none |
| `TEAM` | The team's addresses, with commas, in the order of the cubes on the first screen | the cubes lead to no wallet |
| `SUPPLY` | All there is, in the smallest unit | `100000000000000` |

The node refuses more than its `rate_limit_per_minute`; the server asks about four things a second at rest and more while it catches up. And there the places are kept in the file itself, in the table `claims`: back it up.

## What it answers

All of it is JSON, in the words of `shared/types.ts`, and may be read from any page.

| Path | |
|---|---|
| `GET /v1/status` | The chain and its month, the last block, how many wallets and transfers |
| `GET /v1/land?left&right&low&high` | The wallets and applications of a piece of the land, at most 400 wide |
| `GET /v1/cubes?who=a,b` | These wallets |
| `GET /v1/wallets/{who}`, `/ties` | A wallet by address, `.bud` name or `x,y`; and everybody it dealt with |
| `GET /v1/transfers?who&other&token&before`, `/{hash}` | Transfers, the newest first |
| `GET /v1/blocks/{height}` | A block |
| `GET /v1/tokens`, `/{id}/holders` | Tokens, and the largest holders with what went between them. BUD of a testnet has no price |
| `GET /v1/nfts?owner&words&before`, `/{id}/way` | NFTs, and every hand one went through |
| `GET /v1/apps`, `/v1/ways`, `/v1/search?words` | Applications, goods on their way, and everything at once |
| `POST /v1/places` | Somebody takes a cube |
| `GET /v1/live` | Server-sent events: `block`, each time one is made, with its transfers and whose cube is new, moved, got a flower or lost it (`turned`) |
| `GET /health` | 200 while the chain is read |

An example wallet is never among it: those are made in the page.

## Places

The `x` and `y` in what is asked and answered count on without a gap, 0 among them. What somebody reads and writes, `x,y` for `{who}` and in the search too, has no 0: the point 0, 0 lies where four cubes meet, and those are 1, 1 and −1, 1 and −1, −1 and 1, −1 (`saidOf` and `heardOf` in `shared/land.ts`).

A wallet whose owner chose none stands where its address says (`placeFor` in `shared/land.ts`), and gives way to whoever chose that cube. Whoever takes a cube sends a proof made by the wallet: signed with both the Ed25519 and the ML-DSA-87 key of the account over the land's own number, the cube and the time. It is checked with `placed` of `wallet/src/lib.rs`, the same code the page signs with, and again by every phone that meets it on the chain (`garden/ffi/src/claim.rs` of budlum.com). It is no transaction and can never become one. One wallet stands on one cube, and the newest proof counts.
