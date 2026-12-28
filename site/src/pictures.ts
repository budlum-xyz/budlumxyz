/**
 * Whose picture is whose. The people and the pictures of the example network
 * are from his first page; a wallet without a picture shows its cube.
 */
import type { App, Cube, Nft, Token } from '../../shared/types.ts';

const PEOPLE = new Set(['beyza', 'ayaz', 'eurymede', 'merve', 'cheesecake', 'avocado']);
/** Whatever somebody is called, only what stands here is found: `constructor.bud` is a name like any other. */
const table = <T,>(all: Readonly<Record<string, T>>): ReadonlyMap<string, T> => new Map(Object.entries(all));
const PICTURES = table({ 'sızan ışık': 'leaking-light', 'gri bahçe': 'grey-garden', bahçe: 'garden', kırılma: 'refraction', 'lavanta balı': 'leaking-light' });
/** Names on the chain have no Turkish letters; these are written as they are said. */
const SAID = table({ atolye: 'Atölye', magaza: 'Mağaza' });
export const plain = (name: string) => name.replace(/\.bud$/, '');
export const personOf = (cube: Pick<Cube, 'name'> | null | undefined, example: boolean): string | null => { const name = plain(cube?.name ?? ''); return example && PEOPLE.has(name) ? `/assets/person-${name}.webp` : null; };
export const pictureOf = (nft: Pick<Nft, 'title'>, example: boolean): string | null => { const name = PICTURES.get(nft.title.toLocaleLowerCase('tr')); return example && name ? `/assets/nft-${name}.webp` : null; };
/** Where the thread is tied to a picture: its upper tip, as a part of its box. */
const TIPS = table<readonly [number, number]>({ garden: [0.502, -0.022], refraction: [0.491, 0.07] });
export const tipOf = (nft: Pick<Nft, 'title'>): readonly [number, number] => TIPS.get(PICTURES.get(nft.title.toLocaleLowerCase('tr')) ?? '') ?? [0.494, 0.024];
/** The one app there is so far. It is there whether the network counts its uses or not. */
export const GARDEN: Pick<App, 'id' | 'name' | 'url'> = { id: 'garden', name: 'Garden', url: 'https://budlum.com/garden/' };
export const signOf = (app: Pick<App, 'id'>): string | null => (app.id === 'garden' ? '/assets/app-garden.webp' : null);
export const tokenSign = (token: Pick<Token, 'id'> | string): string | null => { const id = typeof token === 'string' ? token : token.id; return id === 'BTC' ? '/assets/token-btc.webp' : id === 'ETH' ? '/assets/token-eth.webp' : null; };
/** `beyza.bud` is Beyza; without a name the ends of the address are said. */
export const nameOf = (cube: Pick<Cube, 'name' | 'address'>, ends = 9): string => { const name = plain(cube.name ?? ''); return SAID.get(name) ?? (name ? name.charAt(0).toLocaleUpperCase('tr') + name.slice(1) : cube.address.length > ends * 2 + 1 ? `${cube.address.slice(0, ends)}…${cube.address.slice(-(ends - 2))}` : cube.address); };
