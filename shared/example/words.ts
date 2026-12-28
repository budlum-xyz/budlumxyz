/**
 * Who is in the example network. The people are those of his first page, and
 * there are few of them on purpose: nothing here pretends to be a crowd. Everybody else is a cube without a name.
 */
/** Where they stand, and how much BUD each began with. Beyza's cube is one of the first screen. */
export const PEOPLE: readonly (readonly [name: string, x: number, y: number, bud: number, btc?: number, eth?: number])[] = [
  ['ayaz', 61, -40, 21_400], ['merve', -48, 11, 9_260, 0.31], ['eurymede', 39, 22, 15_800], ['cheesecake', -36, -25, 6_420], ['avocado', 44, 6, 4_100, 0, 6.2], ['elif', -114, 46, 48_740], ['deniz', -58, -14, 12_900], ['kerem', 70, 18, 18_300, 0.12], ['umut', 36, -21, 2_750], ['defne', -44, 27, 7_600, 0, 2.1], ['leyla', 58, -8, 11_350],
];
/** What went between them, the last first: how long ago in hours, from, to, how much of what. */
export const WENT: readonly (readonly [hours: number, from: string, to: string, amount: number, token: 'BUD' | 'BTC' | 'ETH'])[] = [
  [3, 'beyza', 'ayaz', 1200, 'BUD'], [19, 'merve', 'beyza', 0.02, 'BTC'], [32, 'beyza', 'eurymede', 340, 'BUD'], [70, 'avocado', 'beyza', 1.5, 'ETH'], [149, 'beyza', 'cheesecake', 90, 'BUD'], [168, 'ayaz', 'beyza', 2400, 'BUD'], [190, 'elif', 'beyza', 1200, 'BUD'], [214, 'beyza', 'deniz', 260, 'BUD'], [260, 'kerem', 'beyza', 610, 'BUD'], [301, 'beyza', 'umut', 45, 'BUD'], [340, 'defne', 'beyza', 180, 'BUD'], [388, 'beyza', 'leyla', 420, 'BUD'],
  [44, 'elif', 'leyla', 860, 'BUD'], [96, 'kerem', 'elif', 1500, 'BUD'], [131, 'elif', 'merve', 320, 'BUD'], [177, 'avocado', 'elif', 140, 'BUD'],
  // They deal with each other as well: whoever goes on from one of them finds the next.
  [205, 'leyla', 'deniz', 240, 'BUD'], [226, 'kerem', 'defne', 380, 'BUD'], [248, 'deniz', 'umut', 75, 'BUD'], [271, 'merve', 'ayaz', 510, 'BUD'], [293, 'umut', 'cheesecake', 60, 'BUD'], [318, 'eurymede', 'ayaz', 210, 'BUD'], [352, 'defne', 'umut', 130, 'BUD'], [377, 'avocado', 'cheesecake', 95, 'BUD'], [402, 'cheesecake', 'eurymede', 210, 'BUD'], [431, 'leyla', 'merve', 165, 'BUD'], [456, 'ayaz', 'kerem', 720, 'BUD'], [480, 'deniz', 'eurymede', 310, 'BUD'],
];
/** The pictures that are NFTs, who made them, and through whose hands they went. */
export const PICTURES: readonly { title: string; tags: readonly string[]; hands: readonly string[] }[] = [{ title: 'ritim', tags: ['#grafik'], hands: ['ayaz', 'eurymede', 'beyza'] }, { title: 'sızan ışık', tags: ['#grafik'], hands: ['ayaz', 'beyza'] }, { title: 'kırılma', tags: ['#grafik'], hands: ['merve', 'beyza'] }, { title: 'tekrar', tags: ['#grafik'], hands: ['ayaz', 'beyza'] }];
/** Goods and the hands they go through, from the first to the last. */
export const GOODS: readonly { title: string; tag: string; hands: readonly string[]; places: readonly (readonly [number, number])[]; arrived: boolean }[] = [{ title: 'Lavanta balı', tag: '#go', hands: ['tarla', 'atolye', 'depo', 'magaza'], places: [[-71, 24], [-63, 31], [-52, 36], [-40, 33]], arrived: true }];
