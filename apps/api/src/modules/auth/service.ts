import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuthContext, AuthConfiguration, LoginRequest, LoginResult, TokenPair } from '@store-ledger/contracts';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { APP_CONFIG } from '../../config.js';
import type { AppConfig } from '../../config.js';
import { DatabaseService } from '../../prisma.js';
import { WECHAT_GATEWAY } from './wechat.js';
import type { WechatGateway } from './wechat.js';
import { digest, newToken } from './crypto.js';
import { AuthError } from './error.js';

type Db = Prisma.TransactionClient | PrismaClient;
const invalidSession = () => new AuthError('AUTH_UNAUTHENTICATED', 401, '请重新登录');
@Injectable()
export class AuthService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(WECHAT_GATEWAY) private readonly wechat: WechatGateway) {}
  private get db() { return this.database.client; }
  configuration(): AuthConfiguration {
    const a = this.config.auth;
    return { passwordLoginEnabled: a.passwordEnabled, wechatConfigured: Boolean(a.appId && a.appSecret), legalReady: Boolean(a.termsVersion && a.privacyVersion && a.termsText && a.privacyText),
      terms: a.termsVersion && a.termsText ? { version: a.termsVersion, text: a.termsText } : null,
      privacy: a.privacyVersion && a.privacyText ? { version: a.privacyVersion, text: a.privacyText } : null };
  }
  private async context(db: Db, userId: string): Promise<AuthContext> {
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== 'ACTIVE') throw new AuthError('AUTH_FORBIDDEN', 403, '账号暂不可用，请联系负责人');
    const rows = await db.membership.findMany({ where: { userId, status: 'ACTIVE', organization: { status: 'ACTIVE' } },
      include: { organization: true, stores: { where: { store: { status: 'ACTIVE' } }, include: { store: true }, orderBy: { storeId: 'asc' } } }, orderBy: { createdAt: 'asc' } });
    return { user: { id: user.id, displayName: user.displayName }, needsInvitation: rows.length === 0,
      memberships: rows.map(m => ({ id: m.id, role: m.role, organization: { id: m.orgId, name: m.organization.name }, stores: m.stores.map(s => ({ id: s.storeId, name: s.store.name })) })) };
  }
  private tokens(now: Date, absolute?: Date) {
    const a = this.config.auth;
    const end = absolute ?? new Date(now.getTime() + a.refreshDays * 86400000);
    const result: TokenPair = { accessToken: newToken(), refreshToken: newToken(),
      accessExpiresAt: new Date(Math.min(now.getTime() + a.accessSeconds * 1000, end.getTime())).toISOString(), sessionExpiresAt: end.toISOString() };
    return result;
  }
  // Internal helper; callers must fence password verification and account status in this transaction.
  async openPasswordSession(tx: Prisma.TransactionClient, userId: string): Promise<LoginResult> {
    const context = await this.context(tx, userId), tokens = this.tokens(new Date());
    await tx.session.create({ data: { id: randomUUID(), userId, authMethod: 'PASSWORD', accessDigest: digest(tokens.accessToken),
      accessExpiresAt: new Date(tokens.accessExpiresAt), absoluteExpiresAt: new Date(tokens.sessionExpiresAt),
      refreshCredentials: { create: { digest: digest(tokens.refreshToken), expiresAt: new Date(tokens.sessionExpiresAt) } } } });
    return { context, tokens };
  }
  async login(input: LoginRequest): Promise<LoginResult> {
    const settings = this.configuration();
    if (!settings.wechatConfigured || !settings.legalReady) throw new AuthError('AUTH_NOT_CONFIGURED', 503, '登录服务准备中，请稍后再试');
    if (input.termsVersion !== settings.terms?.version || input.privacyVersion !== settings.privacy?.version) throw new AuthError('CONSENT_VERSION_CHANGED', 422, '协议有更新，请重新阅读并勾选');
    const codeDigest = digest(this.config.auth.appId + ':' + input.code);
    if (await this.db.loginCodeUse.findUnique({ where: { digest: codeDigest } })) throw new AuthError('AUTH_INVALID_CODE', 401, '登录已过期，请重新微信登录');
    const identity = await this.wechat.exchange(input.code);
    if (identity.appId !== this.config.auth.appId) throw new AuthError('AUTH_INVALID_CODE', 401, '登录信息不匹配，请重试');
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await this.db.$transaction(async tx => {
          const now = new Date();
          await tx.loginCodeUse.create({ data: { digest: codeDigest, expiresAt: new Date(now.getTime() + 600000) } });
          let link = await tx.wechatIdentity.findUnique({ where: { appId_openId: identity } });
          if (!link) {
            const user = await tx.user.create({ data: { id: randomUUID() } });
            link = await tx.wechatIdentity.create({ data: { id: randomUUID(), userId: user.id, ...identity } });
          }
          const context = await this.context(tx, link.userId);
          const tokens = this.tokens(now);
          await tx.session.create({ data: { id: randomUUID(), userId: link.userId, accessDigest: digest(tokens.accessToken),
            accessExpiresAt: new Date(tokens.accessExpiresAt), absoluteExpiresAt: new Date(tokens.sessionExpiresAt),
            termsVersion: input.termsVersion, privacyVersion: input.privacyVersion, consentedAt: now,
            refreshCredentials: { create: { digest: digest(tokens.refreshToken), expiresAt: new Date(tokens.sessionExpiresAt) } } } });
          return { tokens, context };
        }, { isolationLevel: 'ReadCommitted', timeout: 10000 });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          if (attempt === 0) continue;
          throw new AuthError('AUTH_INVALID_CODE', 401, '登录已过期，请重新微信登录');
        }
        throw error;
      }
    }
    throw invalidSession();
  }
  private async session(db: Db, token: string) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw invalidSession();
    const row = await db.session.findUnique({ where: { accessDigest: digest(token) }, include: { user: true } });
    if (!row) throw invalidSession();
    if (row.revokedAt || row.user.status !== 'ACTIVE') throw new AuthError('AUTH_SESSION_REVOKED', 401, '登录已失效，请重新登录');
    if (row.accessExpiresAt <= new Date() || row.absoluteExpiresAt <= new Date()) throw invalidSession();
    return row;
  }
  async authenticate(token: string, db: Db = this.db): Promise<{ userId: string }> {
    const row = await this.session(db, token); return { userId: row.userId };
  }
  async me(token: string): Promise<AuthContext> { const session = await this.session(this.db, token); return this.context(this.db, session.userId); }
  async join(token: string, code: string): Promise<AuthContext> {
    const candidate = await this.db.invitation.findUnique({ where: { codeDigest: digest(code) }, select: { orgId: true } });
    return this.db.$transaction(async tx => {
      // Membership/invitation/store changes share the organization lock with ITER-02.
      if (candidate) await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${candidate.orgId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM sessions WHERE access_digest = ${digest(token)} FOR SHARE`;
      const session = await this.session(tx, token);
      await tx.$queryRaw`SELECT id FROM invitations WHERE code_digest = ${digest(code)} FOR UPDATE`;
      const invite = await tx.invitation.findUnique({ where: { codeDigest: digest(code) }, include: { organization: true, stores: { include: { store: true } }, createdBy: { include: { user: true } } } });
      if (!candidate || !invite || candidate.orgId !== invite.orgId || invite.revokedAt || invite.organization.status !== 'ACTIVE') throw new AuthError('INVITATION_INVALID', 422, '邀请码不可用，请联系负责人');
      if (invite.createdByMembershipId && (!invite.createdBy || invite.createdBy.status !== 'ACTIVE' || invite.createdBy.role !== 'OWNER' || invite.createdBy.user.status !== 'ACTIVE')) throw new AuthError('INVITATION_INVALID', 422, '邀请已失效，请联系负责人');
      const existing = await tx.membership.findUnique({ where: { orgId_userId: { orgId: invite.orgId, userId: session.userId } } });
      if (invite.usedAt) {
        if (invite.usedByUserId === session.userId && existing?.status === 'ACTIVE') return this.context(tx, session.userId);
        throw new AuthError('INVITATION_INVALID', 422, '邀请码不可用，请联系负责人');
      }
      if (invite.expiresAt <= new Date()) throw new AuthError('INVITATION_EXPIRED', 422, '邀请码已过期，请联系负责人重新获取');
      if (existing) {
        if (existing.status !== 'ACTIVE') throw new AuthError('AUTH_FORBIDDEN', 403, '加入资格暂不可用，请联系负责人');
        return this.context(tx, session.userId);
      }
      if (!invite.stores.length || invite.stores.some(s => s.store.status !== 'ACTIVE')) throw new AuthError('INVITATION_INVALID', 422, '邀请门店暂不可用，请联系负责人');
      const membershipId = randomUUID();
      await tx.membership.create({ data: { id: membershipId, orgId: invite.orgId, userId: session.userId, role: invite.role, memberName: invite.memberName } });
      await tx.membershipStore.createMany({ data: invite.stores.map(s => ({ orgId: invite.orgId, membershipId, storeId: s.storeId,
        canViewPayrollDetails: s.canViewPayrollDetails, canExport: s.canExport })) });
      await tx.invitation.update({ where: { id: invite.id }, data: { usedAt: new Date(), usedByUserId: session.userId } });
      return this.context(tx, session.userId);
    }, { isolationLevel: 'ReadCommitted', timeout: 10000 });
  }
  async refresh(refreshToken: string): Promise<TokenPair> {
    const outcome = await this.db.$transaction(async tx => {
      const hash = digest(refreshToken);
      await tx.$queryRaw`SELECT digest FROM refresh_credentials WHERE digest = ${hash} FOR UPDATE`;
      const credential = await tx.refreshCredential.findUnique({ where: { digest: hash } });
      if (!credential) return { error: 'missing' } as const;
      await tx.$queryRaw`SELECT id FROM sessions WHERE id = ${credential.sessionId} FOR UPDATE`;
      const session = await tx.session.findUnique({ where: { id: credential.sessionId }, include: { user: true } });
      const now = new Date();
      if (!session || session.revokedAt || session.user.status !== 'ACTIVE' || session.absoluteExpiresAt <= now || credential.expiresAt <= now) return { error: 'missing' } as const;
      if (credential.usedAt) {
        await tx.session.update({ where: { id: session.id }, data: { revokedAt: now } });
        return { error: 'replay' } as const;
      }
      const tokens = this.tokens(now, session.absoluteExpiresAt);
      await tx.refreshCredential.update({ where: { digest: hash }, data: { usedAt: now } });
      await tx.refreshCredential.create({ data: { digest: digest(tokens.refreshToken), sessionId: session.id, expiresAt: session.absoluteExpiresAt } });
      await tx.session.update({ where: { id: session.id }, data: { accessDigest: digest(tokens.accessToken), accessExpiresAt: new Date(tokens.accessExpiresAt) } });
      return { tokens } as const;
    }, { isolationLevel: 'ReadCommitted', timeout: 10000 });
    // Throw only after the transaction commits, so replay revocation cannot roll back.
    if ('error' in outcome) throw new AuthError(outcome.error === 'replay' ? 'AUTH_SESSION_REVOKED' : 'AUTH_UNAUTHENTICATED', 401, '登录已失效，请重新登录');
    return outcome.tokens;
  }
  async logout(token: string, refreshToken?: string): Promise<{ loggedOut: true }> {
    let sessionId = (await this.db.session.findUnique({ where: { accessDigest: digest(token) } }))?.id;
    if (!sessionId && refreshToken) sessionId = (await this.db.refreshCredential.findUnique({ where: { digest: digest(refreshToken) } }))?.sessionId;
    if (sessionId) await this.db.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
    return { loggedOut: true };
  }
}
