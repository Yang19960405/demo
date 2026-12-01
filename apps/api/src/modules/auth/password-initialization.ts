import { seedExpenseCategories } from '../catalog/expense-defaults.js';
import { randomUUID } from 'node:crypto';
import { passwordSchema, usernameSchema } from '@store-ledger/contracts';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { hashPassword } from './password-crypto.js';
// Controlled CLI only. Existing owners keep the same user ID, grants and accounting history.
export async function provisionPasswordOwner(db: PrismaClient, input: { username: string; password: string; organizationName?: string | undefined; storeName?: string | undefined; orgId?: string | undefined; userId?: string | undefined }) {
  const username = usernameSchema.parse(input.username), passwordHash = await hashPassword(passwordSchema.parse(input.password));
  return db.$transaction(async tx => {
    let orgId = input.orgId, userId = input.userId;
    if (orgId && userId) {
      await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${orgId} FOR UPDATE`;
      const owner = await tx.membership.findUnique({ where: { orgId_userId: { orgId, userId } }, include: { organization: true, user: true } });
      if (!owner || owner.role !== 'OWNER' || owner.status !== 'ACTIVE' || owner.user.status !== 'ACTIVE' || owner.organization.status !== 'ACTIVE') throw new Error('必须指定本组织已启用的负责人');
      if (await tx.passwordCredential.findUnique({ where: { userId } })) throw new Error('负责人已设置账号；请使用受控恢复命令');
    } else {
      if (orgId || userId || !input.organizationName?.trim() || !input.storeName?.trim() || input.organizationName.length > 100 || input.storeName.length > 100) throw new Error('请完整提供组织与首店名称，或既有组织与负责人ID');
      orgId = randomUUID(); userId = randomUUID(); const storeId = randomUUID(), memberId = randomUUID();
      await tx.organization.create({ data: { id: orgId, name: input.organizationName.trim() } });
      await seedExpenseCategories(tx, orgId);
      await tx.store.create({ data: { id: storeId, orgId, name: input.storeName.trim() } });
      await tx.storeCalendarRule.create({ data: { id: randomUUID(), orgId, storeId, businessDayStartMinutes: 0, version: 1, effectiveAt: new Date(0) } });
      await tx.user.create({ data: { id: userId, displayName: '负责人' } });
      await tx.membership.create({ data: { id: memberId, orgId, userId, role: 'OWNER' } });
      await tx.membershipStore.create({ data: { orgId, membershipId: memberId, storeId, canViewPayrollDetails: true, canExport: true } });
    }
    await tx.passwordCredential.create({ data: { userId, orgId, username, passwordHash } });
    const owner = await tx.membership.findUniqueOrThrow({ where: { orgId_userId: { orgId, userId } } });
    await tx.accessAudit.create({ data: { id: randomUUID(), orgId, actorUserId: userId, actorMembershipId: owner.id, action: 'PASSWORD_OWNER_ENABLED', targetType: 'USER', targetId: userId, after: { controlledCli: true } } });
    return { orgId, userId, username };
  });
}
export async function recoverPasswordOwner(db: PrismaClient, input: { orgId: string; userId: string; password: string }) {
  const passwordHash = await hashPassword(passwordSchema.parse(input.password));
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${input.orgId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${input.userId} FOR UPDATE`;
    const member = await tx.membership.findUnique({ where: { orgId_userId: { orgId: input.orgId, userId: input.userId } } });
    const row = await tx.passwordCredential.findUnique({ where: { userId: input.userId } });
    if (!member || member.role !== 'OWNER' || !row || row.orgId !== input.orgId) throw new Error('负责人恢复范围不正确');
    await tx.passwordCredential.update({ where: { userId: input.userId }, data: { passwordHash, version: { increment: 1 } } });
    await tx.session.updateMany({ where: { userId: input.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.accessAudit.create({ data: { id: randomUUID(), orgId: input.orgId, actorUserId: input.userId, actorMembershipId: member.id, action: 'PASSWORD_RECOVERED_BY_OPERATOR', targetType: 'USER', targetId: input.userId, after: { sessionsRevoked: true, controlledCli: true } } });
    return { updated: true };
  });
}
