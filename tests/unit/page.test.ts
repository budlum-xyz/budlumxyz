/** Small things of the page that go wrong quietly: each of them did once. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { brief, parted } from '../../shared/amounts.ts';
import { TEAM } from '../../shared/land.ts';
import type { Cube } from '../../shared/types.ts';

/** As much of a page as these need: a canvas that takes everything, and no wish for less motion. */
const pen = new Proxy({}, { get: (_, name) => (name === 'createRadialGradient' || name === 'createLinearGradient' ? () => ({ addColorStop: () => undefined }) : () => undefined), set: () => true });
const paper = () => ({ width: 0, height: 0, style: {}, getContext: () => pen });
Object.assign(globalThis, { document: { createElement: paper, documentElement: { style: {}, dataset: {} }, visibilityState: 'visible' }, window: { matchMedia: () => ({ matches: false }), addEventListener: () => undefined, location: { search: '', hash: '', pathname: '/' }, localStorage: { getItem: () => null }, history: { state: null } }, requestAnimationFrame: () => 1, cancelAnimationFrame: () => undefined });
const { readLook } = await import('../../site/src/look/look.ts'); const { nameOf } = await import('../../site/src/pictures.ts'); const { joined } = await import('../../site/src/net/network.ts'); const { LandPainter } = await import('../../site/src/world/land.ts'); const { frameOf } = await import('../../site/src/world/frame.ts'); const { Depth } = await import('../../site/src/stones/depth.ts'); const { addressIn, answerIn, deviceOf, linkOf } = await import('../../site/src/ui/garden.ts');

test('before anything is painted the page wears what it will wear', () => {
  const script = readFileSync(new URL('../../site/public/look.js', import.meta.url), 'utf8');
  for (const asked of ['', 'light', 'light-360', 'colored-200', 'colored-360', 'colored-060', 'dark-k', 'dark-c', 'light-c', 'colored-w', 'colored-240-w', 'dark-240', 'light-24-c', 'light-k', 'blue', 'colored-0']) for (const kept of [null, 'light', 'colored-24', 'colored-999', 'nothing']) {
    const worn: { ground?: string; ink?: string; hued?: string; hue?: string } = {}; const root = { dataset: worn, style: { setProperty: (_: string, value: string) => { worn.hue = value; } } };
    runInNewContext(script, { document: { documentElement: root }, localStorage: { getItem: () => kept }, location: { search: asked ? `?look=${asked}` : '' }, URLSearchParams }); const look = readLook(asked) ?? readLook(kept) ?? { ground: 'dark', ink: 'light', hue: 96 }; const said = `${asked || '—'} over ${kept ?? 'nothing'}`; assert.equal(worn.ground, look.ground, said); assert.equal(worn.ink, look.ink, said); assert.equal(Number(worn.hue ?? 96), look.hue, said); assert.equal(worn.hued !== undefined, look.hue !== 96, said);
  }
});
test('somebody may be called like a part of the language', () => { for (const name of ['constructor', 'valueof', 'tostring', 'hasownproperty']) { assert.equal(typeof nameOf({ name: `${name}.bud`, address: 'a' }), 'string'); assert.equal(nameOf({ name: `${name}.bud`, address: 'a' }).toLowerCase().replace('ı', 'i'), name); } assert.equal(nameOf({ name: 'atolye.bud', address: 'a' }), 'Atölye'); });
test('a short amount is never more than there is, and what is nearly nothing says so', () => {
  assert.equal(brief('10050000000000', 6, 'tr').replace(/\s/g, ' '), '10 Mn'); assert.equal(brief('10190000000000', 6, 'en'), '10.1M'); assert.equal(brief('1200000000', 6, 'tr'), '1.200'); assert.equal(brief('1', 9, 'tr'), '<0,0001');
  assert.deepEqual(parted('10,1 Mn'), ['10,1', 'Mn']); assert.deepEqual(parted('<0,0001'), ['<0,0001', '']); assert.deepEqual(parted('1.200'), ['1.200', '']);
});
test('when something new came nothing falls out between two pages', () => {
  const id = (one: number) => String(one); const page = (list: number[], next: string | null) => ({ list, next });
  assert.deepEqual(joined(null, page([5, 4, 3], '3'), id), page([5, 4, 3], '3')); assert.deepEqual(joined(page([5, 4, 3, 2, 1], null), page([6, 5, 4], '4'), id), page([6, 5, 4, 3, 2, 1], null)); assert.deepEqual(joined(page([5, 4, 3], '3'), page([6, 5, 4], '4'), id), page([6, 5, 4, 3], '3'));
  // More than a page came since: what one had is too old to be laid under it.
  assert.deepEqual(joined(page([5, 4, 3], '3'), page([20, 19, 18], '18'), id), page([20, 19, 18], '18'));
});
const cube = (x: number, y: number, address = '', role: Cube['role'] = 'person'): Cube => ({ address, name: null, x, y, role, empty: false, claimed: true });
const painter = () => { const one = new LandPainter(paper() as unknown as HTMLCanvasElement, paper() as unknown as HTMLCanvasElement); one.size(frameOf(1440, 900, 1)); return one; };
test('the face stands there whole, although none of its cubes is a wallet', () => { const land = painter(); land.put(TEAM.map(({ x, y, role }) => cube(x, y, '', role)), 0, { at_once: true }); for (const { x, y } of TEAM) assert.ok(land.cubeAt({ x, y }), `${x} ${y}`); assert.equal(land.find(''), null); });
test('money that is sent arrives once, next door and also while nobody looks', () => {
  const near = painter(); const told: string[] = []; near.arrived = (who) => { told.push(who); }; near.send({ x: 0, y: 0 }, { x: 1, y: 0 }, 1, 'neighbour'); assert.deepEqual(told, ['neighbour']);
  const far = painter(); const heard: string[] = []; far.arrived = (who) => { heard.push(who); }; far.send({ x: 0, y: 0 }, { x: 9, y: 4 }, 1, 'friend'); assert.deepEqual(heard, []); far.sprites = { get: () => ({ image: paper(), room: 0, side: 30 }) } as never; far.draw(60, null); far.draw(61, null); assert.deepEqual(heard, ['friend']); assert.equal(far.sends, false);
});
test('whoever turns back on the way through a stone does not arrive behind it', () => {
  const depth = new Depth(paper() as unknown as HTMLCanvasElement); depth.size(frameOf(1440, 900, 1)); const stone = (id: string, x: number) => ({ id, name: id, x, y: 0, size: 1, turn: 0, shape: 0 }); const one = { key: 'one', middle: true, token: null, side: true, stones: [stone('a', 300), stone('b', -300)] }; const two = { key: 'two', middle: true, token: null, side: true, stones: [stone('c', 300)] }; const inside = depth as unknown as { next: unknown; turn: unknown; view: { k: number } };
  depth.show(one); depth.go_('a'); depth.through('a', two); assert.ok(inside.next); depth.show({ ...two }); assert.ok(inside.next, 'the same stones once more change nothing'); depth.show(one); assert.equal(inside.next, null); assert.equal(inside.turn, null);
  // One of its own stones was pressed: one goes through this one, and on to that one.
  const on = new Depth(paper() as unknown as HTMLCanvasElement); on.quiet = true; on.size(frameOf(1440, 900, 1)); on.show(one); on.go_('a', [{ id: 'c', name: 'c', shape: 2 }]); on.through('a', two, 'c'); assert.equal(on.near, 'c');
  // On the way through one a second one is asked for that is not there: one is behind it at once, and not nowhere.
  const lost = new Depth(paper() as unknown as HTMLCanvasElement); lost.size(frameOf(1440, 900, 1)); lost.show(one); lost.go_('a'); lost.through('a', two); lost.through('zz', { ...two }); assert.equal((lost as unknown as typeof inside).turn, null); assert.equal((lost as unknown as { shown: { scene: { key: string } }[] }).shown[0]?.scene.key, 'two');
  // Before a stone the page may change its size: one stands before it as near as this page allows.
  const other = new Depth(paper() as unknown as HTMLCanvasElement); other.quiet = true; other.size(frameOf(1440, 900, 1)); other.show(one); other.go_('a'); const wide = (other as unknown as typeof inside).view.k; other.size(frameOf(390, 844, 1)); assert.notEqual((other as unknown as typeof inside).view.k, wide);
});
test('before a stone it and what it hangs on are both in sight, wherever it lay', () => {
  for (const [width, height] of [[1440, 900], [1024, 640], [2560, 1300], [390, 844], [360, 620]] as const) for (const [x, y] of [[300, 0], [-700, 340], [225, -492], [90, 560], [20, 10]] as const) {
    const depth = new Depth(paper() as unknown as HTMLCanvasElement); depth.quiet = true; const frame = frameOf(width, height, 1); depth.size(frame); depth.show({ key: 'one', middle: true, token: null, side: !frame.phone, stones: [{ id: 'a', name: 'a', x, y, size: 1.5, turn: 0, shape: 3 }] }); depth.go_('a'); const free = frame.phone ? width : width - 1140 * frame.unit; let [stone, hold] = [false, false];
    for (let px = 0; px < free; px += 6) for (let py = 0; py < height; py += 6) { if (depth.hit(px, py) === 'a') stone = true; else if (depth.hitMiddle(px, py)) hold = true; } assert.ok(stone && hold, `${width}×${height} ${x},${y}`);
  }
});
test('the words the page offers are the ones the wallet core knows', async () => {
  const { WORDS } = await import('../../site/src/wallet/words.ts'); const { createHash } = await import('node:crypto'); assert.equal(WORDS.length, 2048); assert.equal(new Set(WORDS.map((one) => one.slice(0, 4))).size, 2048, 'four letters say which one it is');
  assert.equal(createHash('sha256').update(`${WORDS.join('\n')}\n`).digest('hex'), '2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda'); // In the core there is a table of them: where each begins, and how long it is.
  const core = readFileSync(new URL('../../site/src/wallet/pkg/wallet.wasm', import.meta.url)); const text = core.indexOf('abandonability'); const long = (at: number) => core.readUInt32LE(at + 4); let table = -1; for (let at = 0; at < core.length - 8 * 2048 && table < 0; at++) if (long(at) === 7 && long(at + 8) === 7 && long(at + 16) === 4 && core.readUInt32LE(at + 8) === core.readUInt32LE(at) + 7) table = at; assert.ok(table > 0); const first = core.readUInt32LE(table);
  assert.deepEqual(WORDS.map((_, i) => { const at = text + core.readUInt32LE(table + i * 8) - first; return core.toString('latin1', at, at + long(table + i * 8)); }), [...WORDS]);
});
test('the address of a wallet is found in whatever was copied from Garden', () => {
  const hex = 'ab'.repeat(32); for (const said of [hex, `0x${hex}`, ` ${hex.toUpperCase()}\n`, `Cüzdanım: ${hex}.`, `https://budlum.xyz/#wallet/${hex}`]) assert.equal(addressIn(said), hex, said); for (const said of ['', 'papatya.bud', hex.slice(1), `${hex}a`, 'abandon ability able']) assert.equal(addressIn(said), null, said);
  assert.equal(deviceOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'iphone'); assert.equal(linkOf('iphone'), null); assert.equal(linkOf('computer'), 'budlum-garden://pair'); assert.match(linkOf('android') ?? '', /^intent:\/\/pair#Intent;scheme=budlum-garden;/);
});
test('Garden is asked with letters of this page, and its answer is read whole or not at all', () => {
  const letters = 'Lk3_-'.repeat(4) + 'xy'; const address = 'ab'.repeat(32); const page = 'https://budlum.com/garden/';
  assert.equal(linkOf('computer', page, letters), `budlum-garden://pair?invite=budlum-xyz-${letters}`); assert.ok(linkOf('android', page, letters)?.startsWith(`intent://pair?invite=budlum-xyz-${letters}#Intent;scheme=budlum-garden;package=com.budlum.garden;`)); assert.equal(linkOf('iphone', page, letters), null);
  assert.deepEqual(answerIn(`#garden/${letters}/${address}/1250000`), { with: letters, address, amount: '1250000' }); assert.deepEqual(answerIn(`#garden/${letters}/${address}/-`), { with: letters, address, amount: null });
  for (const none of ['', '#own', `#garden/${letters}/${address}`, `#garden/${letters}/${address}/-1`, `#garden/${letters}/${address}/1.5`, `#garden/${letters.slice(1)}/${address}/1`, `#garden/${letters}/${address.slice(1)}/1`, `#garden/${letters}/${address}/1/2`]) assert.equal(answerIn(none), null, none);
});
