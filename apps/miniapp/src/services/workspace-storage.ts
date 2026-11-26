export interface WorkspaceSelection { orgId: string; storeId: string }
export interface DraftScope extends WorkspaceSelection { userId: string }
export interface LocalStorageAdapter { read(key: string): unknown; write(key: string, value: unknown): void; remove(key: string): void }
export function createWorkspaceStorage(storage: LocalStorageAdapter) {
  const selectionKey = (userId: string) => 'store-ledger:selection:v1:' + encodeURIComponent(userId);
  const draftKey = (scope: DraftScope, kind: string) => 'store-ledger:draft:v1:' + JSON.stringify([scope.userId, scope.orgId, scope.storeId, kind]);
  return {
    selection(userId: string): WorkspaceSelection | null {
      const value = storage.read(selectionKey(userId));
      if (!value || typeof value !== 'object') return null;
      const record = value as Partial<WorkspaceSelection>;
      return typeof record.orgId === 'string' && typeof record.storeId === 'string' ? { orgId: record.orgId, storeId: record.storeId } : null;
    },
    select(userId: string, selection: WorkspaceSelection) { storage.write(selectionKey(userId), { ...selection }); },
    clearSelection(userId: string) { storage.remove(selectionKey(userId)); },
    saveDraft<T>(scope: DraftScope, kind: string, value: T) { storage.write(draftKey(scope, kind), { value, savedAt: Date.now() }); },
    draft<T>(scope: DraftScope, kind: string): T | null {
      const data = storage.read(draftKey(scope, kind)) as { value?: T; savedAt?: number } | undefined;
      if (!data || typeof data.savedAt !== 'number' || Date.now() - data.savedAt > 86400000 || data.savedAt > Date.now()) return null;
      return data.value ?? null;
    },
    clearDraft(scope: DraftScope, kind: string) { storage.remove(draftKey(scope, kind)); },
  };
}
