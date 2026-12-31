/**
 * What goes from the ground in the game, and everything about it that can be
 * tuned. Every gap is one cube wide, for that is how far the snake jumps; it
 * is hard because it is long. There are few of them, and each is one of three:
 * a line, a letter of BUDLUM, which stands upright as one reads it, or four
 * lines round a place with nobody in its corners. Here it is only said what one looks like: where it
 * goes, and when, is said by the snake.
 */
/** How long something is, in cubes: at least and at most. */
type Long = readonly [least: number, most: number];
export type Kind = 'line' | 'letter' | 'round';
/** The numbers to turn. */
export const GAPS = {
  /** How much of the ground is gone: where the snake is new, how much more with every second once it has been there for so many of them, and at most. */
  share: { first: 0.04, after: 6, more: 0.0012, most: 0.1 },
  /** How many of them lie right across the way the snake goes, and the others anywhere. */ ahead: 0.65,
  /** How much of what one sees one of them is long at most: so it is shorter on a phone. */ of: 0.75,
  /** How much later the next cube goes, from the middle on, in seconds. */ after: 0.03,
  /** How often each of them comes, against the others, and how large it is. */
  line: { often: 4, long: [14, 28] as Long },
  letter: { often: 5 },
  round: { often: 1, long: [10, 16] as Long, /** So many cubes stay at each corner, to both sides. */ open: 2 },
} as const;
const KINDS: readonly Kind[] = ['line', 'letter', 'round'];
/** The letters as they lie on the ground, from above: each is six cubes high and six wide, and the M is longer. A point is a cube nobody gets to without a jump. */
export const LETTERS = {
  /** No notch in its side: whoever got into it would not get out. */ B: ['#####', '#....#', '######', '#....#', '#....#', '#####'],
  U: ['#    #', '#    #', '#    #', '#    #', '#    #', '######'],
  D: ['#####', '#....#', '#....#', '#....#', '#....#', '#####'],
  L: ['#', '#', '#', '#', '#', '######'],
  M: ['###########', '#    #    #', '#    #    #', '#    #    #', '#         #', '#         #'],
} as const;
export type Letter = keyof typeof LETTERS;
/** One after the other they come as the name has them, so that none of them is there more often because it is small. */
export const NAME: readonly Letter[] = ['B', 'U', 'D', 'L', 'U', 'M'];
const cubesOf = (letter: Letter, sign: string): Part[] => LETTERS[letter].flatMap((row, down) => [...row].flatMap((one, n): Part[] => (one === sign ? [[n, LETTERS[letter].length - 1 - down]] : [])));
/** One cube of a gap: how far along it, and how far beside that. */
export type Part = readonly [along: number, beside: number];
export type Gap = { kind: Kind; long: number; parts: readonly Part[]; /** Which one it is: along is to the right then, and beside is up. */ letter?: Letter; /** What it shuts in. */ inside?: readonly Part[] };

/** One gap, for a place in which one sees so many cubes along it and beside it. If it is a letter, it is this one, and if that is due it is nothing else. */
export function gapOf(next: () => number, sees: number, besides: number, letter: Letter, due = false): Gap {
  const of = ([least, most]: Long, room: number) => { const high = Math.max(3, Math.min(most, Math.floor(room * GAPS.of))); const low = Math.min(least, Math.ceil(high * 0.6)); return low + Math.floor(next() * (high - low + 1)); };
  let luck = next() * KINDS.reduce((sum, kind) => sum + GAPS[kind].often, 0); const kind = due ? 'letter' : KINDS.find((one) => (luck -= GAPS[one].often) < 0) ?? 'line'; const row = (long: number, from = 0) => Array.from({ length: Math.max(0, long - from) }, (_, n) => n + from);
  if (kind === 'line') { const long = of(GAPS.line.long, sees); return { kind, long, parts: row(long).map((n) => [n, 0]) }; }
  if (kind === 'letter') { const parts = cubesOf(letter, '#'); return { kind, letter, long: Math.max(...parts.map(([n]) => n)) + 1, parts, inside: cubesOf(letter, '.') }; }
  const { open } = GAPS.round; const long = Math.max(open * 2 + 3, of(GAPS.round.long, Math.min(sees, besides))); return { kind, long, parts: row(long - open, open).flatMap((n): Part[] => [[n, 0], [n, long - 1], [0, n], [long - 1, n]]) };
}
