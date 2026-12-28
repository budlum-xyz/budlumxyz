/** Amounts are whole numbers of the smallest unit; here they become what one reads. */
export const BUD = 'BUD';
/** 1 BUD is a million of its smallest unit. */
export const BUD_DECIMALS = 6;

/** `1250000` with six decimals is 1.25. A number is enough to be read; nothing is counted with it. */
export const whole = (amount: string, decimals = BUD_DECIMALS): number => Number(BigInt(amount || '0')) / 10 ** decimals;

const known = new Map<string, Intl.NumberFormat>();
function writer(language: string, short: boolean, most: number): Intl.NumberFormat {
  const key = `${language} ${short} ${most}`; let had = known.get(key);
  // Nothing is shown as more than it is, so nothing is rounded up.
  if (!had) { had = new Intl.NumberFormat(language, { maximumFractionDigits: most, roundingMode: 'trunc', ...(short ? { notation: 'compact' as const } : {}) }); known.set(key, had); }
  return had;
}
/** A count: 12,408, and from ten thousand on 12.4K where it is `short`. */
export const count = (n: number, language: string, short = false) => writer(language, short && Math.abs(n) >= 10_000, short ? 1 : 0).format(n);
/** What is written beside a sign: 1.25, 12,408 or 2.4M, and never a nought for something that is there. */
export function amountOf(amount: string, decimals: number, language: string, short = true): string {
  const n = whole(amount, decimals); if (n > 0 && n < 0.0001) return `<${writer(language, false, 4).format(0.0001)}`;
  const size = Math.abs(n); return writer(language, short && size >= 100_000, size >= 1000 ? (short && size >= 100_000 ? 1 : 0) : size >= 1 ? 2 : 4).format(n);
}
/** `1.200` or `0,02`: few enough letters for his numbers, whatever the amount is, and never more than there is. */
export const brief = (amount: string, decimals: number, language: string) => { const n = whole(amount, decimals); return n >= 10_000_000 ? writer(language, true, 1).format(n) : amountOf(amount, decimals, language, false); };
/** What his numbers can write; the rest is said beside them. */
export const parted = (said: string): [number: string, rest: string] => { const found = /^(<?[\d.,]+)\s?(.*)$/.exec(said); return [found?.[1] ?? said, found?.[2] ?? '']; };
/** All of it, to the last unit, for whoever wants to know exactly. */
export function exact(amount: string, decimals: number, language: string): string {
  const all = BigInt(amount || '0'); const one = 10n ** BigInt(decimals); const rest = (all % one).toString().padStart(decimals, '0').replace(/0+$/, '');
  const mark = writer(language, false, 1).format(1.1).charAt(1); return `${new Intl.NumberFormat(language).format(all / one)}${rest ? `${mark}${rest}` : ''}`;
}
export const percent = (part: number, language: string) => { const n = part * 100; if (n > 0 && n < 0.01) return `<${new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 2 }).format(0.0001)}`; return new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: n >= 10 ? 0 : n >= 1 ? 1 : 2 }).format(part); };
export const add = (a: string, b: string) => (BigInt(a) + BigInt(b)).toString();
/** `8f58…03c3`: enough to tell two addresses apart, and the ends one compares. */
export const shortOf = (address: string, ends = 5) => (address.length <= ends * 2 + 1 ? address : `${address.slice(0, ends)}…${address.slice(-ends)}`);
