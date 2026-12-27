/** Whether the colours stand open: what is beside them makes room. */
import { useSyncExternalStore } from 'react';

let shown = false; const watchers = new Set<() => void>();
export const showMenu = (next: boolean) => { if (next === shown) return; shown = next; watchers.forEach((tell) => tell()); };
export const useMenu = () => useSyncExternalStore((tell) => { watchers.add(tell); return () => { watchers.delete(tell); }; }, () => shown, () => false);
