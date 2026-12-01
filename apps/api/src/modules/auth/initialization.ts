import { seedExpenseCategories } from '../catalog/expense-defaults.js';
import { randomUUID } from 'node:crypto';
import type { PrismaClient, Prisma } from '../../generated/prisma/client.js';
import type { MembershipRole } from '@store-ledger/contracts';
import { digest, newInvitationCode } from './crypto.js';
type Db = PrismaClient | Prisma.TransactionClient;
function name(value: string) { if (!value.trim() || value.trim().length > 100) throw new Error('名称应为1到100个字'); return value.trim(); }
async function createInvite(db: Db, orgId: string, storeIds: string[], role: MembershipRole, expiresAt: Date) {
  const stores = await db.store.findMany({ where: { id: { in: storeIds }, orgId, status: 'ACTIVE', organization: { status: 'ACTIVE' } } });
  if (!storeIds.length || new Set(storeIds).size !== storeIds.length || stores.length !== storeIds.length || expiresAt <= new Date()) throw new Error('门店范围或有效期不正确');
  const invitationCode = newInvitationCode();
  const id = randomUUID();
  await db.invitation.create({ data: { id, orgId, role, codeDigest: digest(invitationCode), expiresAt } });
  await db.invitationStore.createMany({ data: storeIds.map(storeId => ({ orgId, invitationId: id, storeId,
    canViewPayrollDetails: role === 'OWNER', canExport: role === 'OWNER' })) });
  return { id, invitationCode, expiresAt: expiresAt.toISOString() };
}
export async function bootstrapOrganization(db: PrismaClient, input: { organizationName: string; storeName: string }) {
  return db.$transaction(async tx => {
    const orgId = randomUUID(), storeId = randomUUID();
    await tx.organization.create({ data: { id: orgId, name: name(input.organizationName) } });
    await seedExpenseCategories(tx, orgId);
    await tx.store.create({ data: { id: storeId, orgId, name: name(input.storeName) } });
    await tx.storeCalendarRule.create({ data: { id: randomUUID(), orgId, storeId, version: 1,
      businessDayStartMinutes: 0, effectiveAt: new Date(0) } });
    const invitation = await createInvite(tx, orgId, [storeId], 'OWNER', new Date(Date.now() + 86400000));
    return { orgId, storeId, ...invitation };
  });
}
export async function issueInvitation(db: PrismaClient, input: { orgId: string; storeIds: string[]; role: Exclude<MembershipRole, 'OWNER'>; expiresAt?: Date }) {
  if (!['MANAGER', 'STAFF', 'SHAREHOLDER'].includes(input.role)) throw new Error('此命令不能提升为所有者');
  return db.$transaction(tx => createInvite(tx, input.orgId, input.storeIds, input.role, input.expiresAt ?? new Date(Date.now() + 86400000)));
}
