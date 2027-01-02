/**
 * The way to Garden and back. One press opens the app on this device, if it is
 * there, and the wallet that lives in it comes back by itself, with what is in
 * it. The app answers budlum.com and no other page, so the way leads through
 * there: it opens budlum.com with the letters this page has asked with
 * (src/garden/local.ts there), and that page brings the wallet here behind the
 * `#`, which no server receives. What comes without letters this page has given
 * out itself is not taken: a link somebody sends can put no wallet here.
 * No word and no key of it ever gets here.
 *
 * It takes along what somebody chose here: the cube they want to stand on with
 * the wallet that lives there, or what a wallet made on this page has signed for
 * its own cube. Garden brings either to the chain, and comes back.
 */
import { canTake, placeFor, saidOf } from '../../../shared/land.ts';
import type { Address, Claim, Place, Source } from '../../../shared/types.ts';
import { sameLook } from '../look/look.ts';
import { learn } from '../net/known.ts';
import { GARDEN } from '../pictures.ts';
import { begin, network } from '../net/network.ts';
import { go, kept, keepWallet, showFirst, type Kept } from '../store.ts';

const PACKAGE = 'com.budlum.garden'; const PAGE = GARDEN.url ?? 'https://budlum.com/garden/';
export type Device = 'android' | 'iphone' | 'computer';
/** Read from what the browser says of itself. An iPad says it is a Mac, and has a screen for fingers, which no Mac has. */
export const deviceOf = (agent: string, touches = 0): Device => (/Android/.test(agent) ? 'android' : /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touches > 1) ? 'iphone' : 'computer');
/** The address that opens the app, with what is asked of it; there is none for an iPhone. Without the app Android goes on to its page by itself. */
export const linkOf = (device: Device, page = PAGE, asks: string | null = null, takes = ''): string | null => { const pair = `pair${asks ? `?invite=budlum-xyz-${asks}${takes}` : ''}`; return device === 'android' ? `intent://${pair}#Intent;scheme=budlum-garden;package=${PACKAGE};S.browser_fallback_url=${encodeURIComponent(page)};end` : device === 'computer' ? `budlum-garden://${pair}` : null; };
export const thisDevice = () => deviceOf(navigator.userAgent, navigator.maxTouchPoints);

/** What was asked with, as long as an answer may come: somebody may still have to switch their phone on. It is kept in this browser, for the answer comes in a tab of its own. */
const ASKED = 'budlum.garden'; const LONG = 15 * 60_000; type Asks = { with: string; at: number };
const askedNow = (): Asks | null => { try { const had = JSON.parse(window.localStorage.getItem(ASKED) ?? 'null') as Asks | null; return had && /^[A-Za-z0-9_-]{22}$/.test(had.with) && Date.now() - had.at < LONG && had.at <= Date.now() ? had : null; } catch { return null; } };
function asks(): string | null { try { const own = askedNow()?.with ?? btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); window.localStorage.setItem(ASKED, JSON.stringify({ with: own, at: Date.now() } satisfies Asks)); return own; } catch { return null; } }

const letters = (raw: Uint8Array) => { let text = ''; for (const one of raw) text += String.fromCharCode(one); return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
/** What goes along, in letters every version of the app lets through: a place as one reads it, or a claim as it is, one part behind the other: whose, where, when, and the proof. */
export const placeIn = ({ x, y }: Place) => `-x${saidOf(x)}y${saidOf(y)}`;
export function claimIn({ address, x, y, at, proof }: Claim): string | null { const signed = Uint8Array.from(atob(proof), (one) => one.charCodeAt(0)); if (signed.length !== 7380) return null; const all = new Uint8Array(48 + signed.length); const view = new DataView(all.buffer); for (let i = 0; i < 32; i++) all[i] = Number.parseInt(address.slice(i * 2, i * 2 + 2), 16); view.setInt32(32, x); view.setInt32(36, y); view.setBigUint64(40, BigInt(at)); all.set(signed, 48); return `-c${letters(all)}`; }
/** The game, on the lot of this wallet and with a chat with its owner open. */
export const talkTo = (address: Address) => sameLook(`${PAGE}#invite=budlum-com-plays-talk-a${address}`);

const page = () => { window.open(sameLook(PAGE), '_blank', 'noopener'); };
/** Garden opens; where the app is not there, its page does. */
export function openGarden({ place, claim }: { place?: Place | null; claim?: Claim | null } = {}) {
  const device = thisDevice(); const link = linkOf(device, sameLook(PAGE), device === 'iphone' ? null : asks(), (claim ? claimIn(claim) : place ? placeIn(place) : null) ?? ''); if (!link) { page(); return; } if (link.startsWith('intent:')) { window.location.href = link; return; }
  // Whoever has the app is asked by the browser now, and this page is not looked at any more. When nothing of that happens there is no app.
  let left = false; const leaves = () => { left = true; }; window.addEventListener('blur', leaves, { once: true }); const way = document.createElement('a'); way.href = link; way.click(); window.setTimeout(() => { window.removeEventListener('blur', leaves); if (!left && document.visibilityState === 'visible') page(); }, 1100);
}

export type Answer = { with: string; address: Address; /** Nothing while the phone is not on the testnet. */ amount: string | null };
/** `#garden/<letters>/<address>/<units>`, or `-` for the last. */
export function answerIn(hash: string): Answer | null { const found = /^#garden\/([A-Za-z0-9_-]{22})\/([0-9a-f]{64})\/(\d{1,20}|-)$/.exec(hash); return found && { with: found[1], address: found[2], amount: found[3] === '-' ? null : found[3] }; }
/** The page was opened with an answer: it is taken once, and leaves the address. */
export async function takeAnswer(): Promise<void> {
  const { hash, search, pathname } = window.location; if (!hash.startsWith('#garden/')) return; window.history.replaceState(window.history.state, '', `${pathname}${search}`);
  const answer = answerIn(hash); if (!answer || askedNow()?.with !== answer.with) return; try { window.localStorage.removeItem(ASKED); } catch { /* It grows old by itself. */ }
  await begin(); await connect(answer.address, network().source, answer.amount === null ? null : { amount: answer.amount, at: Date.now() }); go({ at: 'own' }, { instead: true });
}

/** The address in whatever was copied: 64 letters of hex, with `0x` before them or without. */
export const addressIn = (said: string): Address | null => /(?:^|[^0-9a-z])(?:0x)?([0-9a-f]{64})(?![0-9a-z])/i.exec(said)?.[1].toLowerCase() ?? null;
/** The wallet of this address is one's own from now on. It stands where the network says; as long as that has not heard of it, where its address says. */
export async function connect(address: Address, source: Source | null, /** What Garden says is in it; `undefined` where only the address is known. */ told?: Kept['told'] | null): Promise<void> {
  const also = { mine: true, garden: true, ...(told === undefined ? {} : { told: told ?? undefined }) };
  let had: Awaited<ReturnType<Source['wallet']>> | undefined; let failed = false; try { had = await source?.wallet(address); } catch { failed = true; } if (had) { learn([had.cube]); const { name, x, y, role } = had.cube; keepWallet({ address, name, x, y, role, ...also }); }
  else { /** Nobody answered: whoever is kept already stays as they are. */ const known = failed ? kept().wallets.find((one) => one.address === address) : undefined; keepWallet(known ? { ...known, ...also } : { address, name: null, ...placeFor(address, canTake), role: 'person', ...also }); }
  /** Whoever has just connected it wants to see it. */ showFirst(address);
}
