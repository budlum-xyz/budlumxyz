# budlum.xyz

The land of Budlum: an open grid that begins at 0, 0 and goes on in every direction. Every cube on it is a wallet. Somebody comes, looks for a free cube, opens a wallet on it, and from then on that place is theirs. Everything on the network can be found from here: wallets, `.bud` names and the sites behind them, tokens of every network that comes together in Budlum, NFTs, applications, blocks, places.

The page only looks. It has no wallet inside and sends nothing to the chain.

## Where things are

| | |
|---|---|
| `site/` | The page: React and a few canvases, built with Vite. `src/world` is the land, `src/stones` what lies behind it, `src/ui` everything that opens. `src/art` holds the drawings as they were exported from Figma, each with the number it has there; the pictures are in `public/assets`. `src/look` is how the page is coloured: three cubes and a ring, as Garden 1.2 has them; `src/own` its flower and its pointer. Both are taken over from [budlum.com](https://github.com/budlum-xyz/budlum.com) |
| `server/` | Follows the testnet and answers the page for whoever has no Garden. [server/README.md](server/README.md) |
| `shared/` | What both of them mean by the same words, the rules of the land, and the example wallets |
| `wallet/` | The protocol's own wallet core, compiled for the browser: it makes the 24 words, the address, and the proof with which a cube is taken |
| `deploy/` | The one line that sets the server up, its two units, and Docker |
| `index.html`, `404.html`, `assets/`, … | The page as it is built. Nobody writes here by hand |

The design is in the Figma file of the brand, on the page `budlum.xyz 1.2`: the drawings with their sources first, then the films, then every screen on three grounds, for a desk and for a phone. Nothing is drawn again here. What is needed is exported from there.

## To work on it

Node 22.18 or newer.

```bash
npm ci
npm run dev          # the page, http://127.0.0.1:5174
npm run server       # the server; GARDEN=http://127.0.0.1:47613 beside a Garden app, BUDLUM_RPC=… beside a node
npm test             # the land, the search, the network as an app tells it, the examples beside it, the server, and a chain in which everything goes wrong
npm run build        # checks the types, builds the page and lays it at the root
npm run preview      # what was built, served as GitHub Pages does it
npm run test:e2e     # walks through the built page, on a desk and on a phone
npm run wallet       # builds wallet/ again; needs Rust with wasm32-unknown-unknown
```

What goes wrong in no order is tried as well, and every story comes from its number:

| | |
|---|---|
| `tests/server/chaos.test.ts` | A node that does not answer, answers rubbish or takes blocks back, while the server ends and begins again |
| `tests/unit/chaos.test.ts` | Addresses and searches of anything, things that were kept by somebody else, steps back in the middle of steps, and a land on which everything happens at once |
| `tests/e2e/chaos.spec.ts` | Somebody who presses anything, anywhere, at any moment, on a desk and with three fingers on a phone |

One that ended badly says its number, and is told again with `CHAOS_SEED=415 CHAOS_STORIES=1 npm test`, or on the page with `CHAOS_SEED=415 npm run test:e2e -- chaos`; `CHAOS_DEEDS` says how long somebody goes on pressing. `npm test` tells the same stories every time, the check `Chaos` other ones with every pull request and every night.

## How it is published

GitHub Pages serves the root of `main` (Settings, Pages, Deploy from a branch). `npm run build` puts the page there, and the commit goes with it; the check `Page` refuses a change whose built page is not the one its source builds. `CNAME` holds the domain and has to stay.

## Which network it shows

The testnet, with the example wallets on the same land. The page asks for it in this order (`site/src/net/network.ts`):

1. **The visitor's own Garden** (`own.ts`, `garden.ts`). Every phone and computer with the app carries the chain. The page asks it on `127.0.0.1:47613` for blocks, wallets, places and characters, and reckons everything else itself, so nothing of it lies on a server. The browser asks the visitor once whether it may, and only after they pressed. What the app answers this page is in `docs/garden/AUDIT.md` of budlum.com: nothing of a chat, a group, a word or a payment.
2. **A server** (`http.ts`), for an iPhone, for Safari and for whoever has no Garden. `site/public/config.json` names them, all are asked at once and the first that answers is taken. Every validator can run one with one line ([server/README.md](server/README.md)); add its address to the list, build, commit. The page's policy is written from that list.
3. **None.** Then the land, the team's cubes, the example wallets and their tokens are there and nobody real. A corner says that the network cannot be reached, and a press beside it connects Garden. The page goes on looking by itself.

Each month the testnet begins anew on another chain. The page notices, and so does the server: both go over by themselves.

**What is an example says so itself.** `shared/example` holds the people with their names, their pictures and what went between them; `site/src/net/both.ts` lays them beside the network. Being an example is a property of the wallet and not of the network: `Ayaz (example wallet)` stands on its page, in the search, beside the pointer and in whoever's list it is, and a picture or a good of theirs says it when it is opened. Their names end in `.example`, for a `.bud` name belongs to whoever has it on the chain. They give way to whoever takes their cube. Nothing of theirs is counted, or told with what really happens. Their tokens can be looked at as well: a press on one shows who of them holds it, and where it is not on the network the field says `(example)` behind its name. So it is with Bitcoin and Ethereum until they are connected, and with BUD for as long as no network can be reached; once one is there, BUD is only what is on it. They have no sign to write to them, and no price stands anywhere.

**A cube that is taken** is signed by the new wallet with both of its keys over the land's own number, the cube and the time (`shared/land.ts`, `LAND`), not over a chain: so it holds in every month. Any phone may bring it to the chain in a transfer to itself, and every phone keeps it and brings it to the next one; in the game it is the lot at the same coordinate. Where no network can be reached the page keeps the proof beside the wallet, says that it is not on the network yet, and hands it on as soon as there is one; a press takes it to one's own Garden.

**The team's own wallets**: once their addresses are in `team` of `config.json`, in the order of the cubes on the first screen (`TEAM` in `shared/land.ts`), those cubes open them, and the examples there give way.

## Colours, and the way to Garden

`?look=` says the ground, the hue and the writing, `light-204-c` for example, and Garden reads and writes the same words: whoever goes from one page to the other keeps their colours. What has no place of its own in `src/look/look.css` has no colour.

Whoever has a wallet in Garden connects it here with one press. What is in it the app tells budlum.com and no other page, so the way leads through there (`src/ui/garden.ts`): this page makes 128 random bits, opens the app with them as `pair?invite=budlum-xyz-<letters>`, the app opens budlum.com paired and with the same letters, and that page asks it for the wallet and comes back to `#garden/<letters>/<address>/<units>`. The letters count once and for fifteen minutes; what comes with others is not taken, so no link can put somebody else's wallet here. A free cube goes along as `-x12y-3`, and is asked for in the game with the wallet; a proof that waits here as `-c…`.

On the page of somebody real stands the sign of a word. A press opens the game on their lot with the chat open (`budlum-com-plays-talk-a<address>`): what is written there goes from device to device, and this page sees nothing of it. Where the app is not there, its page opens instead. No word, no key and no pairing secret comes over.

What Garden said is in the wallet is shown with the time it said so, and a press asks again; once the network of this page knows the wallet itself, that counts. While the phone is not on the testnet there is no number: three points stand in its place, and a press on them opens Garden, where the testnet is said yes to. On an iPhone, for which there is no app, and for a wallet on another device, its address can be written instead.

## The way from stone to stone

Behind the ground every wallet one went through stays on its thread, closed, and only the last one that was pressed is open. A press on a closed one opens it where it stands, and whoever goes on from there has a branch; what it all began at leads back to the beginning. The way moves with the hand, and two fingers or the wheel show more of it. All of it is in the address, so it can be sent: `#map/beyza.bud/elif.bud/leyla.bud/1:kerem.bud/@2`, where `1:` says that Kerem hangs on the first one and `@2` that the second one is open (`src/store.ts`, `src/stones/chain.ts`).

## The games

Behind the key, beside the apps, stands the sign of the mini games: four cubes, two by two, in four colours. A press on it lays every game there is beside the key, one after the other, and another one, or a press on anything else, takes them back; a new game is one more line in `MINI` in `site/src/pictures.ts`, with its sign in `SIGN` in `site/src/ui/Own.tsx`. Each sign stands where four cubes of the ground were, two by two, exactly on its lines; one cube stays between two of them. On a phone there is room for three, one on the left of the key and two on its right: there the games take the place of the apps as long as they lie there. There are three. In all of them the number stands at the same place, the sparkle of the search is a cross that leads out, everything waits while the menu is open, and every colour is one of the ring. Every game comes as the page does in the morning: the face is there with its eyes closed, opens them, looks where it goes on, and its thirty-two cubes become the game (`site/src/world/arrives.ts`): four of them the snake, the two lowest rows and the next stones in Tetris, and the field of the minefield. Whoever presses something meanwhile plays at once, and whoever asked their device for less movement sees none of it. When one leaves, the game closes in on itself and the face wakes. What happens in a game is heard by the ground (`stirs`): petals open round it. A game has its own time, which stands still while the menu is open or nobody plays, and it is by that time that it says whether anything moves. Tetris and the minefield come in files of their own once the signs lie there (`site/src/ui/later.tsx`): whoever does not play does not load them.

**The snake** (`#game`) has four cubes in the form of a cross as its sign. The four cubes round 0, 0 are a snake that goes where the arrows or W, A, S and D say, and on a phone where the finger goes; the mouse only jumps. The side of its head where it goes is black: that is its mouth, and whoever is eaten lies on the black and under the rest of the head, so that they go right through it. It eats the wallets it meets and is one cube longer and two hundredths faster after each; where nobody is left within twenty cubes one, two or four of our sparkles come: they are no wallet and do not look like one. The face is not there: it belongs to the land. The ground has few gaps where the snake is new, and slowly more of them where it stays, so it has to go on to new ground. They are long and one cube wide, many of them right across its way: lines, the letters of BUDLUM, and four lines round a place. The letters are six cubes high and six wide, only the M is longer; they stand upright and come in turn, as the name has them. With the space bar, a click or a tap it jumps over one cube, never two, and each cube of it is up there once, one after the other. Whoever gets into their own tail bites it off: it falls, there are gaps where it lay, it no longer counts, and the game goes on. Whoever gets into a gap falls through it, away from whoever looks from above, and four seconds later it begins anew. The cross of the search leads out, and everybody is back. Nothing of it is drawn or kept: the cubes, the flowers and the numbers are those of the page. What happens is in `src/world/snake.ts`; how many gaps there are, of which kind, how long and how often is all in `GAPS`, and how the letters look in `LETTERS`, in `src/world/gaps.ts`, to be tuned there; what is written is in `src/ui/Snake.tsx`.

**Tetris** (`#tetris`) has one of its own stones as its sign. The cubes of the ground are gone for it a little left of the middle, and in that room, twelve cubes wide and up to twenty-six high, the seven stones come down, made of the cube of the page in seven colours that lie as far apart on the ring as they can (`--stone-0` to `--stone-6` in `look.css`); the next two are seen beside it, and petals show where a stone would come to lie. The arrows or W, A, S and D move and turn it, Z turns it back, the space bar or a click lets it fall. On a phone it goes where the finger goes, a tap turns it and a flick down lets it fall. How stones turn and give way, and that each of the seven comes once before any comes again, is as it is everywhere. Each stone that stays makes it a hundredth faster and each row that goes two hundredths more (`PACE`), and one, two, three and four rows at once count 1, 3, 5 and 8 (`WORTH`). What happens is in `src/world/tetris.ts`, the hand and the room in `src/ui/Tetris.tsx`.

**The minefield** (`#mines`) has its flag as its sign: a line, and at it the left one of the four sides between the petals. It lies on the ground in fields of eight by eight with eight gaps each, no field more and none fewer, and a coloured line runs between all of them, as far as one sees; round every field that can be played it is brighter. It begins with the one in the middle; whoever has opened all of a field gets three others beside it, by chance, without an end. A press opens a wallet with the number of gaps round it on it, and where there are none the next ones open too, also over the edge of the field. The other button, or a finger that rests, puts a flag; a press on a number that has all its flags opens the rest round it. Whoever presses a gap loses that field and no other: it is laid anew. Only whoever loses the one in the middle has nothing done yet, and begins again from nothing, with all that lay beyond its edge. A field is laid again until somebody who only reckons gets through it, so that hardly ever anybody has to guess; where that cannot be, one cube of it opens by itself. With the keyboard the arrows go from cube to cube, the space bar opens and F puts a flag. The field stays as one left it as long as the page is open, and is not kept after that. What happens is in `src/world/mines.ts`, the hand in `src/ui/Mines.tsx`.

**Another size.** A window that is pulled, or a page that is made larger or smaller in the browser, takes nothing away. The room of Tetris gets rows above or loses them, what lies in it stays, and what there is no room for is back as soon as there is. Of each picture of a cube only the last few sizes are kept (`src/art/sprites.ts`), the page is never painted finer than the screen is, and on a large screen it is painted coarser as long as its size changes (`src/world/land.ts`).

## What it keeps

In the browser, and nowhere else: one's own wallets, what Garden said is in them, the proof of a cube that is not on the network yet, whoever else is kept (their addresses, no words), the names of the applications and which of them lie beside the key, the colours, the language, and whether the page was connected with Garden where the browser does not remember that itself. The 24 words of a new wallet exist in one worker while the panel is open and are gone when it closes. The page's own policy lets it reach only itself, the Garden of this device, `*.budlum.xyz`, `*.budlum.com` and the servers `config.json` names.

## Licences

Bricolage Grotesque is under the SIL Open Font License, in `licenses/`. The brand's drawings belong to Budlum.
