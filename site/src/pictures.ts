/**
 * Whose picture is whose. The people among the example wallets are from his
 * first page; a wallet without a picture shows its cube.
 */
import { calledOf } from '../../shared/asked.ts';
import type { App, Cube, Token } from '../../shared/types.ts';

const PEOPLE = new Set(['beyza', 'ayaz', 'eurymede', 'merve', 'cheesecake', 'avocado']);
/** Whatever somebody is called, only what stands here is found: `constructor.bud` is a name like any other. */
const table = <T,>(all: Readonly<Record<string, T>>): ReadonlyMap<string, T> => new Map(Object.entries(all));
/** Names on the chain have no Turkish letters; these are written as they are said. */
const SAID = table({ atolye: 'Atölye', magaza: 'Mağaza' });
export const plain = calledOf;
/** Only an example has one of them: whoever has such a name on the chain is somebody else. */
export const personOf = (cube: Pick<Cube, 'name' | 'example'> | null | undefined): string | null => { const name = plain(cube?.name ?? ''); return cube?.example && PEOPLE.has(name) ? `/assets/person-${name}.webp` : null; };
/** Our own app. It is there whether the network counts its uses or not, and whoever else calls themselves so is somebody else. */
export const GARDEN: Pick<App, 'id' | 'name' | 'url'> = { id: 'garden', name: 'Garden', url: 'https://budlum.com/garden/' };
/** The mini games. They are a part of the page, and their sign stands on one's own ground beside the apps. */
export const GAMES = 'game';
/** Every game there is: pressed, the sign lays them beside the key, one after the other. Whatever is written here as well stands there as well. */
export const MINI = [{ id: 'snake', name: 'game', view: { at: 'game' } }, { id: 'tetris', name: 'tetris', view: { at: 'tetris' } }, { id: 'mines', name: 'mines', view: { at: 'mines' } }] as const;
export const signOf = (app: Pick<App, 'id'>): string | null => (app.id === GARDEN.id ? '/assets/app-garden.webp' : null);
/** What an app is kept by. Its number on the chain is another one's next month; where it leads to stays. */
export const keptAs = ({ id, url }: Pick<App, 'id' | 'url'>): string => (/^\d+$/.test(id) ? url ?? id : id);
/** Where an app leads to, in short. Anybody can register one under any name: this is how one sees whose it is. */
export const leadsTo = ({ id, url }: Pick<App, 'id' | 'url'>): string | null => { if (id === GARDEN.id || !url) return null; try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; } };
export const tokenSign = (token: Pick<Token, 'id'> | string): string | null => { const id = typeof token === 'string' ? token : token.id; return id === 'BTC' ? '/assets/token-btc.webp' : id === 'ETH' ? '/assets/token-eth.webp' : null; };
/** `beyza.bud` is Beyza. Who has no name there is called what they call themselves in the game, and without that the ends of the address are said. */
export const nameOf = (cube: Pick<Cube, 'name' | 'address' | 'called'>, ends = 9): string => { const name = plain(cube.name ?? ''); return SAID.get(name) ?? (name ? name.charAt(0).toLocaleUpperCase('tr') + name.slice(1) : cube.called ? cube.called : cube.address.length > ends * 2 + 1 ? `${cube.address.slice(0, ends)}…${cube.address.slice(-(ends - 2))}` : cube.address); };
