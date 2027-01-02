/** What somebody wrote into the search, read once for the page and for the server. */
import { heardOf, onLand } from './land.ts';
import type { Address, Place } from './types.ts';

export type Asked = { words: string; /** Without what does not matter: small letters, no spaces round it. */ plain: string; address: Address | null; name: string | null; place: Place | null; block: number | null };
/** Letters of Turkish that a name on the chain cannot have. */
const PLAIN: Record<string, string> = { ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' };
export const plainOf = (text: string) => text.trim().toLocaleLowerCase('en').replace(/i̇/g, 'i').replace(/[ığüşöçâîû]/g, (one) => PLAIN[one] ?? one);
const NAME = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)?\.bud$/;
/** What somebody is called without what stands behind the point: `.bud` is a name on the chain, and `.example` is what an example wallet has instead of one. */
export const calledOf = (name: string) => name.replace(/\.(bud|example)$/, '');
const NUMBER = '[-−+]?\\d{1,7}';
const PLACE = new RegExp(`^(?:x\\s*[:=]?\\s*)?(${NUMBER})\\s*[,;/\\s]\\s*(?:y\\s*[:=]?\\s*)?(${NUMBER})$|^x\\s*[:=]?\\s*(${NUMBER})\\s*y\\s*[:=]?\\s*(${NUMBER})$`, 'i');
const numberOf = (text = '') => Number(text.replace('−', '-'));

export function readAsked(text: string): Asked {
  const words = text.trim(); const plain = plainOf(words); const hex = plain.replace(/^0x/, ''); const found = PLACE.exec(plain.replace(/\s+/g, ' ')); const x = found && heardOf(numberOf(found[1] ?? found[3])); const y = found && heardOf(numberOf(found[2] ?? found[4])); const place = x === null || y === null ? null : { x, y };
  return {
    words, plain, address: /^[0-9a-f]{64}$/.test(hex) ? hex : null, name: NAME.test(plain) ? plain : null, place: place && onLand(place) ? place : null,
    block: /^#?\d{1,12}$/.test(plain) ? Number(plain.replace('#', '')) : null,
  };
}
