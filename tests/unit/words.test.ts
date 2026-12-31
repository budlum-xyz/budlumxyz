import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amountOf, count, exact, percent, shortOf, whole } from '../../shared/amounts.ts';
import { plainOf, readAsked } from '../../shared/asked.ts';
import { addressOf, onTo, outOf, readAddress, type View } from '../../site/src/store.ts';

test('what is written into the search is read as what it is', () => {
  const hex = 'ab'.repeat(32); assert.equal(readAsked(` 0x${hex.toUpperCase()} `).address, hex); assert.equal(readAsked(hex.slice(1)).address, null); assert.equal(readAsked('Papatya.BUD').name, 'papatya.bud'); assert.equal(readAsked('menü.lale.bud').name, 'menu.lale.bud'); assert.equal(readAsked('-a.bud').name, null);
  for (const [words, x, y] of [['47,12', 46, 11], ['x 47 y -12', 46, -12], ['x:47, y:12', 46, 11], ['-3 8', -3, 7], ['x-5y9', -5, 8], ['−7/2', -7, 1], ['1 1', 0, 0], ['-1 1', -1, 0], ['-1 -1', -1, -1], ['1 -1', 0, -1]] as const) assert.deepEqual(readAsked(words).place, { x, y }, words); assert.equal(readAsked('9999999,1').place, null); for (const none of ['0 0', '0,1', 'x 1 y 0']) assert.equal(readAsked(none).place, null, none); assert.equal(readAsked('#3382').block, 3382); assert.equal(readAsked('3382').block, 3382); assert.equal(readAsked('12a').block, null);
});
test('Turkish letters lead to the same name', () => { assert.equal(plainOf('İĞNE ÇİÇEĞİ'), 'igne cicegi'); assert.equal(plainOf('ISIRGAN'), 'isirgan'); assert.equal(plainOf('Şöför Ürünü'), 'sofor urunu'); });
test('amounts are read as one writes them, and nothing that is there is a nought', () => {
  assert.equal(whole('1250000'), 1.25); assert.equal(amountOf('1250000', 6, 'tr'), '1,25'); assert.equal(amountOf('1250000', 6, 'en'), '1.25'); assert.equal(amountOf('12408000000', 6, 'tr'), '12.408'); assert.equal(amountOf('1', 6, 'en'), '<0.0001'); assert.equal(amountOf('0', 6, 'en'), '0'); assert.equal(amountOf('100000000000000', 6, 'en'), '100M');
  assert.equal(exact('100000000000001', 6, 'en'), '100,000,000.000001'); assert.equal(exact('100000000000001', 6, 'tr'), '100.000.000,000001'); assert.equal(exact('5000000', 6, 'tr'), '5'); assert.equal(percent(0.041, 'tr'), '%4,1'); assert.equal(percent(0.00002, 'tr'), '<%0,01'); assert.equal(percent(0, 'en'), '0%'); assert.equal(count(3382408, 'tr'), '3.382.408'); assert.equal(shortOf('ab'.repeat(32)), 'ababa…babab');
});
test('everything that can be open has an address, and it leads back to the same', () => {
  const views: View[] = [{ at: 'land' }, { at: 'wallet', who: 'beyza.bud', part: 'all' }, { at: 'wallet', who: 'a/b?#', part: 'tokens' }, { at: 'wallet', who: 'beyza.bud', part: 'nfts' }, { at: 'wallet', who: 'beyza.bud', part: 'transfers' }, { at: 'transfer', hash: 'ab', who: null }, { at: 'transfer', hash: 'ab', who: 'beyza.bud' }, { at: 'map', who: 'beyza.bud', near: null }, { at: 'map', who: 'beyza.bud', near: 'ayaz.bud' }, { at: 'map', who: 'beyza.bud', near: 'c', way: [{ who: 'a/@1:b', from: -1 }, { who: 'b', from: 0 }, { who: 'c', from: 0 }] }, { at: 'map', who: 'beyza.bud', near: 'a', way: [{ who: 'a', from: -1 }, { who: 'b', from: 0 }] }, { at: 'token', token: 'BUD', near: 'b', way: [{ who: 'a', from: -1 }, { who: 'b', from: 0 }] }, { at: 'token', token: 'BUD', near: null }, { at: 'token', token: 'BUD', near: 'elif.bud' }, { at: 'found', words: 'çay bahçesi' }, { at: 'place', x: -47, y: 12 }, { at: 'open', x: 47, y: -12 }, { at: 'known', x: null, y: null }, { at: 'known', x: 1, y: 40 }, { at: 'go', id: null }, { at: 'go', id: '7' }, { at: 'market', price: false }, { at: 'market', price: true }, { at: 'ecosystem' }, { at: 'participation' }, { at: 'own' }, { at: 'game' }];
  for (const view of views) assert.deepEqual(readAddress(`#${addressOf(view)}`), view, addressOf(view)); for (const odd of ['#', '#nothing', '#wallet', '#at/x,y', '#open/1', '#%E0%A4%A']) assert.deepEqual(readAddress(odd), { at: 'land' }, odd);
  // What was written on the way in earlier versions of the page still leads somewhere.
  assert.deepEqual(readAddress('#nft/7'), { at: 'go', id: '7' }); assert.deepEqual(readAddress('#nfts'), { at: 'go', id: null }); assert.deepEqual(readAddress('#nfts/beyza.bud'), { at: 'wallet', who: 'beyza.bud', part: 'nfts' }); assert.deepEqual(readAddress('#ecosystem/garden'), { at: 'ecosystem' });
});
test('from everywhere the cross leads back to the land, one step after the other', () => {
  const start: View[] = [{ at: 'transfer', hash: 'ab', who: 'beyza.bud' }, { at: 'map', who: 'beyza.bud', near: 'ayaz.bud' }, { at: 'map', who: 'beyza.bud', near: 'c', way: [{ who: 'a', from: -1 }, { who: 'b', from: 0 }, { who: 'c', from: 0 }] }, { at: 'token', token: 'BUD', near: 'elif.bud' }, { at: 'open', x: 40, y: 1 }, { at: 'known', x: null, y: null }, { at: 'known', x: 40, y: 1 }, { at: 'market', price: true }, { at: 'ecosystem' }, { at: 'go', id: '1' }, { at: 'wallet', who: 'x', part: 'nfts' }, { at: 'participation' }, { at: 'own' }, { at: 'found', words: 'x' }];
  for (const one of start) { let view = one; let steps = 0; while (view.at !== 'land') { const next = outOf(view); assert.notDeepEqual(next, view); view = next; steps += 1; assert.ok(steps < 5, addressOf(one)); } }
});
test('whoever goes from stone to stone loses nobody on the way, and has a branch where they went on from an earlier one', () => {
  const from = (near: string | null) => ({ at: 'map' as const, who: 'root', near }); const a = { ...from(null), ...onTo(from(null), 'a') }; assert.equal(addressOf(a), 'map/root/a'); const b = { ...a, ...onTo(a, 'b') }; const c = { ...b, ...onTo(b, 'c') }; assert.equal(addressOf(c), 'map/root/a/b/c');
  const back = { ...c, ...onTo(c, 'a') }; assert.equal(addressOf(back), 'map/root/a/b/c/@1'); assert.deepEqual(back.way, c.way); const branch = { ...back, ...onTo(back, 'd') }; assert.equal(addressOf(branch), 'map/root/a/b/c/1:d'); assert.equal(branch.near, 'd'); assert.deepEqual(outOf(branch), { ...branch, near: 'a' });
  // What cannot be a way ends where it stops being one.
  assert.deepEqual(readAddress('#map/root/a/a'), from('a')); assert.deepEqual(readAddress('#map/root/a/7:b'), from('a')); assert.deepEqual(readAddress('#map/root/a/@9'), from('a'));
});
