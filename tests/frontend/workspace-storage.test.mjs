import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { createWorkspaceStorage } = createRequire(import.meta.url)('../../.cache/client-tests/workspace-storage.js');
function fixture() {
  const data = new Map();
  return { data, workspace: createWorkspaceStorage({ read: key => structuredClone(data.get(key)), write: (key, value) => data.set(key, structuredClone(value)), remove: key => data.delete(key) }) };
}
test('drafts isolate user, organization, store and scene, including delimiter-like IDs', () => {
  const { workspace } = fixture();
  const scope = { userId: 'one', orgId: 'org', storeId: 'store' };
  workspace.saveDraft(scope, 'purchase', { amount: '12.00' });
  for (const other of [{ ...scope, userId: 'two' }, { ...scope, orgId: 'another' }, { ...scope, storeId: 'second' }]) assert.equal(workspace.draft(other, 'purchase'), null);
  assert.equal(workspace.draft(scope, 'sales'), null);
  assert.deepEqual(workspace.draft(scope, 'purchase'), { amount: '12.00' });
  workspace.saveDraft({ userId: 'a:b', orgId: 'c', storeId: 'd' }, 'edit', { private: true });
  assert.equal(workspace.draft({ userId: 'a', orgId: 'b:c', storeId: 'd' }, 'edit'), null);
});
test('switching stores never copies a draft and selection stays account-scoped', () => {
  const { workspace } = fixture();
  const a = { userId: 'one', orgId: 'org', storeId: 'a' }, b = { ...a, storeId: 'b' };
  workspace.saveDraft(a, 'record', { amount: '15.00' });
  workspace.select('one', a); workspace.select('one', b);
  assert.equal(workspace.selection('two'), null); assert.equal(workspace.draft(b, 'record'), null);
  assert.deepEqual(workspace.selection('one'), { orgId: 'org', storeId: 'b' });
  workspace.clearSelection('one'); assert.equal(workspace.selection('one'), null);
  assert.deepEqual(workspace.draft(a, 'record'), { amount: '15.00' });
});
test('old/malformed local drafts expire and clearing one draft preserves other stores', () => {
  const { workspace, data } = fixture();
  const a = { userId: 'one', orgId: 'org', storeId: 'a' }, b = { ...a, storeId: 'b' };
  workspace.saveDraft(a, 'edit', { name: 'a' }); workspace.saveDraft(b, 'edit', { name: 'b' });
  workspace.clearDraft(a, 'edit'); assert.equal(workspace.draft(a, 'edit'), null);
  assert.deepEqual(workspace.draft(b, 'edit'), { name: 'b' });
  for (const [key, value] of data) if (key.startsWith('store-ledger:draft:')) data.set(key, { ...value, savedAt: Date.now() - 86400001 });
  assert.equal(workspace.draft(b, 'edit'), null);
});
