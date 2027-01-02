/**
 * The few words the page needs, in Turkish and in English. There is no text
 * that explains anything: what a thing does has to be seen on the thing. The
 * longer ones here are only told to whoever listens to the page.
 */
import { useSyncExternalStore } from 'react';
import { saidOf } from '../../shared/land.ts';

const TR = {
  title: 'Budlum · Konsensüslerin konsensüsü', home: 'Budlum', land: 'Arazi', search: 'Ara', behind: 'arkası', back: 'geri', send: 'git', ground: 'Renkler', groundColour: 'Zemin rengi', inkColour: 'Yazı rengi', own: 'cüzdanın', close: 'Kapat',
  ring: 'Renk çemberi', menu: 'Menü', places: 'Yerler', wallet: 'Cüzdan', empty: 'boş', tokens: 'jeton', transfers: 'transferler', transfer: 'transfer', save: 'Kaydet', saved: 'Kaydedildi', copy: 'Adresi kopyala', copied: 'Kopyalandı',
  sent: 'gönderdi', got: 'aldı', approved: 'onay', app: 'uygulama', token: 'jeton', nft: 'NFT', place: 'yer', openHere: 'Cüzdanı bu alana aç', haveOne: 'Zaten bir cüzdanım var', wrote: 'Not aldım, ilerle', words: '24 kelime', missing: 'Eksik kelime', word: 'kelime', add: 'Cüzdan ekle',
  change: 'Değiştir', open: 'Aç', stones: 'İşlem yaptığı cüzdanlar', holders: 'Sahipleri', hands: 'Geçtiği eller', way: 'Yolu', nothing: 'Bulunamadı', waits: 'Yükleniyor', exampleWallet: 'örnek cüzdan', example: 'örnek', away: 'Ağa ulaşılamıyor', link: 'Garden’a bağlan', talk: 'Yaz', notYet: 'Ağa henüz yazılmadı', flower: 'Çiçek', wrong: 'Yanlış', taken: 'Yer alınamadı', results: 'Bulunanlar', now: 'şimdi',
  wallets: 'Öteki cüzdanların', savedOnes: 'Kaydettiklerin', newWallet: 'Yeni cüzdan aç', noWallet: 'Henüz cüzdanın yok', takeOff: 'Çıkar', sure: 'Emin misin?', movable: 'taşınabilir uygulama', testnet: 'Garden’da testnete katıl', connect: 'Garden’dan bağla', gardenWaits: 'Garden bekleniyor', byAddress: 'Adresle', again: 'Garden’a yeniden sor', address: 'Cüzdan adresi', paste: 'Yapıştır', goods: 'Ürünler', games: 'Mini games', game: 'Yılan', tetris: 'Tetris', mines: 'Mayın tarlası',
} as const;
const EN: Record<keyof typeof TR, string> = {
  title: 'Budlum · Consensus of Consensuses', home: 'Budlum', land: 'Land', search: 'Search', behind: 'behind', back: 'back', send: 'go', ground: 'Colours', groundColour: 'Colour of the ground', inkColour: 'Colour of the writing', own: 'your wallet', close: 'Close',
  ring: 'Colour ring', menu: 'Menu', places: 'Places', wallet: 'Wallet', empty: 'empty', tokens: 'tokens', transfers: 'transfers', transfer: 'transfers', save: 'Save', saved: 'Saved', copy: 'Copy the address', copied: 'Copied',
  sent: 'sent', got: 'got', approved: 'approved', app: 'app', token: 'token', nft: 'NFT', place: 'place', openHere: 'Open a wallet here', haveOne: 'I already have one', wrote: 'I wrote them down', words: '24 words', missing: 'Missing word', word: 'word', add: 'Add a wallet',
  change: 'Swap', open: 'Open', stones: 'Wallets it dealt with', holders: 'Holders', hands: 'Hands it went through', way: 'Its way', nothing: 'Nothing found', waits: 'Loading', exampleWallet: 'example wallet', example: 'example', away: 'Can’t reach the network', link: 'Connect to Garden', talk: 'Write', notYet: 'Not on the network yet', flower: 'Flower', wrong: 'Wrong', taken: 'The place could not be taken', results: 'Results', now: 'now',
  wallets: 'Your other wallets', savedOnes: 'Kept by you', newWallet: 'Open a new wallet', noWallet: 'No wallet yet', takeOff: 'Take off', sure: 'Are you sure?', movable: 'movable app', testnet: 'Join the testnet in Garden', connect: 'Connect with Garden', gardenWaits: 'Waiting for Garden', byAddress: 'By address', again: 'Ask Garden again', address: 'Wallet address', paste: 'Paste', goods: 'Goods', games: 'Mini games', game: 'Snake', tetris: 'Tetris', mines: 'Minefield',
};
export type Word = keyof typeof TR; export type Language = 'tr' | 'en';
const first = (): Language => (typeof navigator !== 'undefined' && !/^tr/i.test(navigator.language) ? 'en' : 'tr');
let language: Language = first(); if (typeof document !== 'undefined') document.documentElement.lang = language; const watchers = new Set<() => void>();
export function speak(next: Language) { language = next; document.documentElement.lang = next; watchers.forEach((tell) => tell()); }
export const say = (word: Word, to = language): string => (to === 'tr' ? TR : EN)[word];
export const both = { tr: TR as Record<Word, string>, en: EN };
export function useWords() { const now = useSyncExternalStore((tell) => { watchers.add(tell); return () => { watchers.delete(tell); }; }, () => language, () => language); return { language: now, t: (word: Word) => say(word, now) }; }
/** `27.12  14:02`: when something was sent. */
export function when(at: number, to: Language): string { const day = new Date(at); const two = (n: number) => String(n).padStart(2, '0'); return to === 'tr' ? `${two(day.getDate())}.${two(day.getMonth() + 1)}  ${two(day.getHours())}:${two(day.getMinutes())}` : `${two(day.getMonth() + 1)}/${two(day.getDate())}  ${two(day.getHours())}:${two(day.getMinutes())}`; }
/** `x 5  y −2`, with a true minus: what the cube is called, which is never 0. */
export const placeText = (x: number, y: number) => `x ${String(saidOf(x)).replace('-', '−')}  y ${String(saidOf(y)).replace('-', '−')}`;
