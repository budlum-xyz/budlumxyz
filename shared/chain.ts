/**
 * What the chain says, in the words of this page. The server reads it, and so
 * does the page where the visitor's own Garden tells it: both understand the
 * same thing by the same transaction.
 */
import type { App, Category, Grade, Kind } from './types.ts';

export const NOBODY = '0'.repeat(64);
/** Without `0x`, in small letters; `null` when it is no address. */
export const bare = (text: unknown): string | null => { if (typeof text !== 'string') return null; const hex = text.replace(/^0x/, '').toLowerCase(); return /^[0-9a-f]{64}$/.test(hex) ? hex : null; };

/** The first word of a transaction's type, and what it is for whoever reads. */
const KINDS: readonly [RegExp, Kind][] = [
  [/^Transfer$/, 'send'], [/^Place$/, 'place'], [/^(Un)?stake$|^(Un|Re)?delegate$|^WithdrawDelegation$|^SetValidatorCommission$|^Role(Bond|Unbond|Withdraw)$|^AiOperator|^Validator$|^RegisterConsensusKeys$|^RegisterHcle$|^Lane$/i, 'stake'], [/^ClaimRewards$/, 'reward'],
  [/^Bns/, 'name'], [/^Nft|^Vault$/, 'nft'], [/^Bridge|^UniversalRelay$|^RelayerResult$|^RelayCrossDomainMessage$|^CrossDomainMessage$|^ExternalDomain$/, 'bridge'], [/^ContractCall$|^Budlumxyz|^Ai|^Pollen/, 'app'],
];
export const kindOf = (type: string): Kind => { const word = /^[A-Za-z]+/.exec(type)?.[0] ?? ''; return KINDS.find(([form]) => form.test(word))?.[1] ?? 'other'; };
export const gradeOf = (receipt: { finality: string | null; grade: string | null } | null): Grade => { const said = `${receipt?.grade ?? ''} ${receipt?.finality ?? ''}`.toLowerCase(); return /triple/.test(said) ? 'triple' : /dual/.test(said) ? 'dual' : /final/.test(said) ? 'final' : 'block'; };

/** Only pages of the open web are linked to, and nothing that could run in the page. */
export function linkOf(said: unknown): string | null { if (typeof said !== 'string' || said.length > 400) return null; try { const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(said) ? said : `https://${said}`); return url.protocol === 'https:' && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(url.hostname) && !url.username ? url.href : null; } catch { return null; } }
export const textOf = (said: unknown, most: number) => (typeof said === 'string' ? said.replace(/[\p{C}\u2028\u2029]/gu, '').trim().slice(0, most) : '');

/** `{"budlum":1,"places":` */ const BRINGS = '7b226275646c756d223a312c22706c61636573223a';
/** A transfer to oneself can say where one stands and what one looks like, or bring what others have signed about that (garden/ffi/src/land.rs and claim.rs in the repository of budlum.com). Nothing goes with it. */
export function saysPlace(data: unknown): boolean {
  if (typeof data !== 'string') return false; const hex = data.replace(/^0x/, '').toLowerCase(); if (hex.startsWith(BRINGS)) return true; if (hex.length > 16_384 || !/^7b(?:[0-9a-f]{2})+$/.test(hex)) return false;
  try { const said = JSON.parse(new TextDecoder().decode(Uint8Array.from(hex.match(/../g) ?? [], (one) => Number.parseInt(one, 16)))) as { budlum?: unknown; at?: unknown; look?: unknown }; return said.budlum === 1 && (said.at !== undefined || said.look !== undefined); } catch { return false; }
}

export type RawApp = { id: number; name: string; developer: string; category: string; website_url: string; developer_attested: boolean; verified: boolean };
export type RawNft = { id: number; owner: string; author: string | null; object: string; visibility: string; bud?: { name?: unknown; tags?: unknown } | null };
const CATEGORIES: Readonly<Record<string, Category>> = { SocialFi: 'social', DeFi: 'defi', Storage: 'storage', Gaming: 'games', Infrastructure: 'infra' };
/** An application as the chain has it; `null` where it says nothing one could show. */
export function appOf(one: RawApp): Omit<App, 'uses' | 'people' | 'sign'> | null { const id = String(one.id); const name = textOf(one.name, 60); return name && /^\d{1,18}$/.test(id) ? { id, name, category: (Object.hasOwn(CATEGORIES, one.category) ? CATEGORIES[one.category] : undefined) ?? 'other', developer: bare(one.developer), url: linkOf(one.website_url), verified: Boolean(one.verified), attested: Boolean(one.developer_attested) } : null; }
/** What an NFT says of itself. */
export function thingOf(id: number, one: RawNft): { owner: string; object: string; title: string; tags: string[]; open: boolean } | null { const owner = bare(one.owner); const object = bare(one.object); if (!owner || !object) return null; const tags = (Array.isArray(one.bud?.tags) ? one.bud.tags : []).map((tag) => textOf(tag, 24)).filter(Boolean).slice(0, 6); return { owner, object, title: textOf(one.bud?.name, 80) || `NFT ${id}`, tags, open: /public|open/i.test(one.visibility) }; }
