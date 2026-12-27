/** The cross and the name of what is open, above on the left: the cubes are missing under both. */
import { Sign } from '../own/Sign.tsx';
import { useWords } from '../words.ts';
import { Cut, SignButton, useFrame } from './bits.tsx';
import { wideOf } from './Names.tsx';
import { planOf } from './plan.ts';

export function Title({ word, onClose }: { word: string; onClose: () => void }) {
  const frame = useFrame(); const { t } = useWords(); if (!frame) return null; const size = Math.min(frame.cell, 26) * 0.7; const wide = Math.ceil((wideOf(word, `400 ${size}px Budlum`) + 26) / frame.cell) + (frame.phone ? 2 : 1); const high = frame.phone ? 2 : 1; const { title: [c, r] } = planOf(frame); return <Cut at={[c, r, Math.min(frame.columns - 4, wide), high]} className="title comes"><SignButton name="cross" label={t('close')} size={18} onPress={onClose} /><h2 style={{ fontSize: size }}>{word}</h2></Cut>;
}
/** Page after page of a full place: his tips on both sides of the key, up to the ones before and down to the next. */
export function Turns({ at, further, label, onTurn }: { at: number; /** There are more. */ further: boolean; label: string; onTurn: (at: number) => void }) {
  const frame = useFrame(); const { t } = useWords(); if (!frame) return null; const { mid, key: [, row] } = planOf(frame); const top = frame.low || (!frame.phone && frame.columns < 44) ? row - 1 : row;
  return <>{at > 0 && <Cut at={[mid - (frame.phone ? 7 : 9), top, 2, 2]}><button type="button" className="turn is-up" aria-label={t('back')} title={t('back')} onClick={() => onTurn(at - 1)}><Sign name="tip" size={24} /></button></Cut>}{further && <Cut at={[mid + (frame.phone ? 5 : 7), top, 2, 2]}><button type="button" className="turn" aria-label={label} title={label} onClick={() => onTurn(at + 1)}><Sign name="tip" size={24} /></button></Cut>}</>;
}
