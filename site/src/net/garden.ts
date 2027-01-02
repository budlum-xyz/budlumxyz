/**
 * The visitor's own Garden, asked on this device. Every phone and computer with
 * Garden carries the testnet's chain, and answers this page what stands on it
 * for everybody to read: blocks, wallets, places and characters. Nothing of a
 * chat, a group or a payment is among it, and nothing can be asked for that
 * changes anything (docs/garden/AUDIT.md in the repository of budlum.com).
 */
const DOOR = 'http://127.0.0.1:47613/v1/net';
/** What it says no to, by a word of its own. */
export class Refused extends Error { readonly code: string; constructor(code: string) { super(code); this.name = 'Refused'; this.code = code; } }

/** The browser asks the visitor once whether this page may speak with their device. Before that nothing is asked by itself: only when they press. */
export type May = 'granted' | 'prompt' | 'denied' | 'unsupported';
export async function mayAsk(): Promise<May> {
  const { permissions } = navigator as { permissions?: Permissions }; if (!permissions?.query) return 'unsupported';
  for (const name of ['loopback-network', 'local-network-access']) try { return (await permissions.query({ name } as unknown as PermissionDescriptor)).state; } catch { /* It does not know this name. */ } return 'unsupported';
}
/** Where the browser has no such question it is remembered that the visitor has connected once. */
const MET = 'budlum.near'; export const hasMet = () => { try { return window.localStorage.getItem(MET) === '1'; } catch { return false; } }; export const meets = (is: boolean) => { try { if (is) window.localStorage.setItem(MET, '1'); else window.localStorage.removeItem(MET); } catch { /* Then they press again. */ } };

export async function askGarden<T>(method: string, params: Record<string, unknown> = {}, long = 12_000): Promise<T> {
  const answer = await fetch(DOOR, { method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(long), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ method, params }), targetAddressSpace: 'loopback' } as RequestInit);
  const said = await answer.json().catch(() => null) as { result?: T; error?: { code?: string } } | null; if (answer.ok && said && said.result !== undefined) return said.result; throw new Refused(said?.error?.code ?? String(answer.status));
}
/** Questions the node behind it answers to everybody, many at once: what it does not know is `null`. */
export async function askNode(asks: readonly (readonly [method: string, params: readonly unknown[]])[]): Promise<unknown[]> {
  const out: unknown[] = []; for (let i = 0; i < asks.length; i += 64) { const { answers } = await askGarden<{ answers: { result?: unknown }[] }>('net.ask', { asks: asks.slice(i, i + 64) }); for (const one of answers) out.push(one.result ?? null); } return out;
}
