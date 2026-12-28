/**
 * The way to Garden and back. The app on this device talks to budlum.com and
 * to no other page, and that is how it should be: so nothing is asked of it
 * here. This page opens it the way budlum.com does (src/garden/local.ts
 * there), and what comes back is the address of the wallet that lives in it.
 * An address is all one needs to look at a wallet; no word and no key of it
 * ever gets here.
 */
import { canTake, placeFor } from '../../../shared/land.ts';
import type { Address, Source } from '../../../shared/types.ts';
import { sameLook } from '../look/look.ts';
import { learn } from '../net/known.ts';
import { GARDEN } from '../pictures.ts';
import { kept, keepWallet } from '../store.ts';

const PACKAGE = 'com.budlum.garden'; const PAGE = GARDEN.url ?? 'https://budlum.com/garden/';
export type Device = 'android' | 'iphone' | 'computer';
/** Read from what the browser says of itself. An iPad says it is a Mac, and has a screen for fingers, which no Mac has. */
export const deviceOf = (agent: string, touches = 0): Device => (/Android/.test(agent) ? 'android' : /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touches > 1) ? 'iphone' : 'computer');
/** The address that opens the app, and nothing else; there is none for an iPhone. Without the app Android goes on to its page by itself. */
export const linkOf = (device: Device, page = PAGE): string | null => (device === 'android' ? `intent://pair#Intent;scheme=budlum-garden;package=${PACKAGE};S.browser_fallback_url=${encodeURIComponent(page)};end` : device === 'computer' ? 'budlum-garden://pair' : null);

const page = () => { window.open(sameLook(PAGE), '_blank', 'noopener'); };
/** Garden opens; where the app is not there, its page does. */
export function openGarden() {
  const link = linkOf(deviceOf(navigator.userAgent, navigator.maxTouchPoints), sameLook(PAGE)); if (!link) { page(); return; } if (link.startsWith('intent:')) { window.location.href = link; return; }
  // Whoever has the app is asked by the browser now, and this page is not looked at any more. When nothing of that happens there is no app.
  let left = false; const leaves = () => { left = true; }; window.addEventListener('blur', leaves, { once: true }); const way = document.createElement('a'); way.href = link; way.click(); window.setTimeout(() => { window.removeEventListener('blur', leaves); if (!left && document.visibilityState === 'visible') page(); }, 1100);
}
/** What is in a wallet of Garden is known once it is on the testnet: that is said yes to in Garden itself. */
export const askTestnet = () => openGarden();

/** The address in whatever was copied: 64 letters of hex, with `0x` before them or without. */
export const addressIn = (said: string): Address | null => /(?:^|[^0-9a-z])(?:0x)?([0-9a-f]{64})(?![0-9a-z])/i.exec(said)?.[1].toLowerCase() ?? null;
/** The wallet of this address is one's own from now on. It stands where the network says; as long as that has not heard of it, where its address says. */
export async function connect(address: Address, source: Source | null): Promise<void> {
  let had: Awaited<ReturnType<Source['wallet']>> | undefined; let failed = false; try { had = await source?.wallet(address); } catch { failed = true; } if (had) { learn([had.cube]); const { name, x, y, role } = had.cube; keepWallet({ address, name, x, y, role, mine: true, garden: true }); return; }
  /** Nobody answered: whoever is kept already stays as they are. */ const known = failed ? kept().wallets.find((one) => one.address === address) : undefined; if (known) { keepWallet({ ...known, mine: true, garden: true }); return; }
  keepWallet({ address, name: null, ...placeFor(address, canTake), role: 'person', mine: true, garden: true });
}
