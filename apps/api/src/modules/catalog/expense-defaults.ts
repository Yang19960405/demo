import { randomUUID, createHash } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';

// Permanent initialization keys: changing a name or disabling a preset must not
// recreate the original category. Categories belong to the organization, not a store.
export const defaultExpenseCategories = [
  { creationKey: 'bdba14c9-9b76-4406-b23f-508ddc64e814', name: '房租' },
  { creationKey: '675e878f-689a-4e16-97b8-cb05a5ebef9c', name: '水费' },
  { creationKey: '414462e2-4182-44e7-a13a-7e2e0cb3c9d3', name: '电费' },
  { creationKey: 'e934be1a-212f-4014-9e8d-9bec581572cc', name: '燃气费' },
  { creationKey: '03e402ea-b222-4aec-b56c-f9199ad7c939', name: '员工宿舍' },
  { creationKey: 'c9bafcab-16ad-4f51-9a8d-f9cd9d1354a4', name: '包装耗材' },
  { creationKey: 'c4b46778-74a5-4722-9963-b1409fbd411d', name: '维修维护' },
  { creationKey: 'd6611b74-ad51-4110-b8ef-11801d9c5d45', name: '运输费' },
  { creationKey: '2b2b03d4-c4b6-43b5-a9e0-eacb5181977e', name: '其他费用' },
] as const;

export async function seedExpenseCategories(tx: Prisma.TransactionClient, orgId: string) {
  // The organization lock also serializes ordinary catalog writes.
  await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${orgId} FOR UPDATE`;
  const existing = await tx.expenseCategory.findMany({ where: { orgId }, select: { name: true, creationKey: true } });
  const names = new Set(existing.map(row => row.name)), keys = new Set(existing.map(row => row.creationKey));
  const missing = defaultExpenseCategories.filter(row => !names.has(row.name) && !keys.has(row.creationKey));
  if (!missing.length) return 0;
  const result = await tx.expenseCategory.createMany({ data: missing.map(row => ({
    ...row, id: randomUUID(), orgId, parentId: null,
    requestDigest: createHash('sha256').update(JSON.stringify({ name: row.name, parentId: null })).digest('hex'),
  })), skipDuplicates: true });
  // System initialization is recorded by the migration/bootstrap, never attributed
  // to a fabricated user in CatalogRevision. Later edits use the existing audit path.
  return result.count;
}
