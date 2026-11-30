import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { CreatePasswordAccount, PasswordLogin, PasswordAccount } from '@store-ledger/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
import { DatabaseService } from '../../prisma.js';
import { APP_CONFIG, type AppConfig } from '../../config.js';
import { AccessService, type OrganizationAccess } from '../access/service.js';
import { AuthService } from './service.js';
import { AuthError } from './error.js';
import { hashPassword, verifyPassword } from './password-crypto.js';
const denied = () => new AuthError('ACCESS_DENIED', 403, '没有这项权限，请联系负责人');
const invalid = () => new AuthError('AUTH_INVALID_CREDENTIALS', 401, '账号或密码不对，请重新填写；忘记密码请联系负责人');
const changed = () => new AuthError('VERSION_CONFLICT', 409, '账号设置已变化，请重新操作');
@Injectable()
export class PasswordService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService, @Inject(AuthService) private readonly auth: AuthService,
    @Inject(AccessService) private readonly access: AccessService, @Inject(APP_CONFIG) private readonly config: AppConfig) {}
  private get db() { return this.database.client; }
  private enabled() { if (!this.config.auth.passwordEnabled) throw new AuthError('AUTH_NOT_CONFIGURED', 503, '账号密码登录暂未启用，请联系负责人'); }
  private async audit(tx: Prisma.TransactionClient, scope: OrganizationAccess, action: string, userId: string) {
    await tx.accessAudit.create({ data: { id: randomUUID(), orgId: scope.membership.orgId, actorUserId: scope.userId,
      actorMembershipId: scope.membership.id, action, targetType: 'USER', targetId: userId, after: { sessionsRevoked: action !== 'PASSWORD_ACCOUNT_CREATED' } } });
  }
  async login(input: PasswordLogin) {
    this.enabled();
    const candidate = await this.db.passwordCredential.findUnique({ where: { username: input.username } });
    const valid = await verifyPassword(input.password, candidate?.passwordHash);
    if (!candidate || !valid) throw invalid();
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${candidate.orgId} FOR SHARE`;
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${candidate.userId} FOR SHARE`;
      await tx.$queryRaw`SELECT user_id FROM password_credentials WHERE user_id = ${candidate.userId} FOR SHARE`;
      const current = await tx.passwordCredential.findUnique({ where: { userId: candidate.userId } });
      const membership = await tx.membership.findUnique({ where: { orgId_userId: { orgId: candidate.orgId, userId: candidate.userId } }, include: { organization: true, user: true } });
      if (!current || current.version !== candidate.version || current.passwordHash !== candidate.passwordHash || !membership || membership.status !== 'ACTIVE' || membership.user.status !== 'ACTIVE' || membership.organization.status !== 'ACTIVE') throw invalid();
      return this.auth.openPasswordSession(tx, candidate.userId);
    }, { isolationLevel: 'ReadCommitted' });
  }
  async profile(token: string) {
    const { userId } = await this.auth.authenticate(token);
    const row = await this.db.passwordCredential.findUnique({ where: { userId } });
    return { username: row?.username ?? null };
  }
  async create(token: string, orgId: string, input: CreatePasswordAccount): Promise<PasswordAccount> {
    this.enabled();
    // Authorize before spending CPU on hashing, then authorize again in the write transaction.
    await this.access.withOrganization(token, orgId, false, async (_tx, scope) => { if (scope.membership.role !== 'OWNER') throw denied(); });
    const passwordHash = await hashPassword(input.password);
    try {
      return await this.access.withOrganization(token, orgId, true, async (tx, scope) => {
        if (scope.membership.role !== 'OWNER') throw denied();
        const count = await tx.store.count({ where: { orgId, status: 'ACTIVE', id: { in: input.grants.map(g => g.storeId) } } });
        if (count !== input.grants.length) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '请重新选择本组织营业中的门店');
        const userId = randomUUID(), memberId = randomUUID();
        await tx.user.create({ data: { id: userId, displayName: input.memberName } });
        await tx.membership.create({ data: { id: memberId, orgId, userId, role: input.role, memberName: input.memberName } });
        await tx.membershipStore.createMany({ data: input.grants.map(g => ({ ...g, orgId, membershipId: memberId })) });
        await tx.passwordCredential.create({ data: { userId, orgId, username: input.username, passwordHash } });
        await this.audit(tx, scope, 'PASSWORD_ACCOUNT_CREATED', userId);
        return { memberId, username: input.username };
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') throw new AuthError('USERNAME_UNAVAILABLE', 409, '这个账号已被使用，请换一个；刚才若已保存成功，可返回成员列表查看');
      throw error;
    }
  }
  async memberProfile(token: string, orgId: string, memberId: string) {
    return this.access.withOrganization(token, orgId, false, async (tx, scope) => {
      if (scope.membership.role !== 'OWNER') throw denied();
      const member = await tx.membership.findFirst({ where: { id: memberId, orgId } });
      if (!member) throw new AuthError('RESOURCE_NOT_FOUND', 404, '没有找到这个成员');
      const row = await tx.passwordCredential.findUnique({ where: { userId: member.userId } });
      return { username: row?.orgId === orgId ? row.username : null, canReset: member.role !== 'OWNER' && member.userId !== scope.userId && (!row || row.orgId === orgId) };
    });
  }
  async reset(token: string, orgId: string, memberId: string, input: { newPassword: string; username?: string | undefined }) {
    this.enabled();
    const profile = await this.memberProfile(token, orgId, memberId);
    if (!profile.canReset) throw denied();
    const passwordHash = await hashPassword(input.newPassword);
    try { return await this.access.withOrganization(token, orgId, true, async (tx, scope) => {
      if (scope.membership.role !== 'OWNER') throw denied();
      const member = await tx.membership.findFirst({ where: { id: memberId, orgId } });
      if (!member || member.role === 'OWNER' || member.userId === scope.userId) throw denied();
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${member.userId} FOR UPDATE`;
      const row = await tx.passwordCredential.findUnique({ where: { userId: member.userId } });
      if (row && row.orgId !== orgId) throw denied();
      if (row) await tx.passwordCredential.update({ where: { userId: member.userId }, data: { passwordHash, version: { increment: 1 } } });
      else {
        if (!input.username) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '请给这个成员设置一个登录账号');
        await tx.passwordCredential.create({ data: { userId: member.userId, orgId, username: input.username, passwordHash } });
      }
      await tx.session.updateMany({ where: { userId: member.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit(tx, scope, 'PASSWORD_RESET', member.userId);
      return { updated: true };
    }); } catch(error) {
      if ((error as {code?:string}).code === 'P2002') throw new AuthError('USERNAME_UNAVAILABLE', 409, '这个账号已被使用，请换一个');
      throw error;
    }
  }
  async change(token: string, input: { currentPassword: string; newPassword: string }) {
    this.enabled();
    const { userId } = await this.auth.authenticate(token);
    const candidate = await this.db.passwordCredential.findUnique({ where: { userId } });
    if (!await verifyPassword(input.currentPassword, candidate?.passwordHash) || !candidate) throw invalid();
    const passwordHash = await hashPassword(input.newPassword);
    return this.access.withOrganization(token, candidate.orgId, true, async (tx, scope) => {
      await tx.$queryRaw`SELECT user_id FROM password_credentials WHERE user_id = ${userId} FOR UPDATE`;
      const current = await tx.passwordCredential.findUniqueOrThrow({ where: { userId } });
      if (current.version !== candidate.version) throw changed();
      await tx.passwordCredential.update({ where: { userId }, data: { passwordHash, version: { increment: 1 } } });
      await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit(tx, scope, 'PASSWORD_CHANGED', userId);
      return { updated: true };
    });
  }
}
