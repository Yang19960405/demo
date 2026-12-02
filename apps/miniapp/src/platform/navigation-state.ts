import type { StoreAccess } from '@store-ledger/contracts';
type Snapshot = { entry: { scope: StoreAccess; generation: number } | null; busy: number };
let snapshot: Snapshot = { entry: null, busy: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());
export const navigationSnapshot = () => snapshot;
export function subscribeNavigation(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function publishNavigation(scope: StoreAccess, generation: number) { snapshot = { ...snapshot, entry: { scope, generation } }; emit(); }
export function clearNavigation() { snapshot = { ...snapshot, entry: null }; emit(); }
export function lockNavigation() {
  snapshot = { ...snapshot, busy: snapshot.busy + 1 }; emit(); let released = false;
  return () => { if (!released) { released = true; snapshot = { ...snapshot, busy: Math.max(0, snapshot.busy - 1) }; emit(); } };
}
