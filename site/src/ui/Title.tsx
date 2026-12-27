/** The cross and the name of what is open, above on the left: the cubes are missing under both. */
import { useWords } from '../words.ts';
import { Cut, SignButton, useFrame } from './bits.tsx';
import { wideOf } from './Names.tsx';
import { planOf } from './plan.ts';

export function Title({ word, onClose }: { word: string; onClose: () => void }) {
  const frame = useFrame(); const { t } = useWords(); if (!frame) return null; const size = Math.min(frame.cell, 26) * 0.7; const wide = Math.ceil((wideOf(word, `400 ${size}px Budlum`) + 26) / frame.cell) + (frame.phone ? 2 : 1); const high = frame.phone ? 2 : 1; const { title: [c, r] } = planOf(frame); return <Cut at={[c, r, Math.min(frame.columns - 4, wide), high]} className="title comes"><SignButton name="cross" label={t('close')} size={18} onPress={onClose} /><h2 style={{ fontSize: size }}>{word}</h2></Cut>;
}
