/** The same numbers every time for the same seed: what is drawn or made up from them does not shuffle itself. */
export function chance(seed: number) { let state = seed >>> 0; return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; }; }
/** A number that stays with a word. */
export function numberOf(word: string): number { let h = 2166136261; for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619); return (h ^ (h >>> 13)) >>> 0; }
