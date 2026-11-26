import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { roleActions } from '@store-ledger/contracts';
import type { AccessContext, AccessMembership, BusinessDayRule, CreateInvitation, CreateStore, InvitationIssued, InvitationProfile, MemberProfile, PageQuery, PageResult, StoreAccess, StoreAction, StoreGrant, StoreProfile, UpdateMember, UpdateStore } from '@store-ledger/contracts';
import type { Membership, Prisma, Store, Invitation, InvitationStore, MembershipStore } from '../../generated/prisma/client.js';
import { DatabaseService } from '../../prisma.js';
import { AuthService } from '../auth/service.js';
import { AuthError } from '../auth/error.js';
import { digest, newInvitationCode } from '../auth/crypto.js';

type Tx = Prisma.TransactionClient;
export interface OrganizationAccess { userId: string; membership: Membership }
export interface AuthorizedStore extends StoreAccess { correctionPermit?:boolean; filter: { orgId: string; storeId: string }; actions: readonly StoreAction[] }
const denied = () => new AuthError('ACCESS_DENIED', 403, '没有这项权限，或权限已变化，请联系负责人');
const missing = () => new AuthError('RESOURCE_NOT_FOUND', 404, '没有找到这个内容');
const conflict = () => new AuthError('VERSION_CONFLICT', 409, '内容已被其他人修改，请重新载入后再保存');
export const nextShanghaiMidnight = (at: Date) => new Date(Math.floor((at.getTime() + 28800000) / 86400000) * 86400000 + 86400000 - 28800000);
export function projectFields<T extends object, K extends keyof T>(scope: AuthorizedStore, rows: T[], fields: { public: readonly K[]; payroll: readonly K[] }, purpose: 'view' | 'export' = 'view'): Partial<T>[] {
  if (!scope.actions.includes('view') || (purpose === 'export' && !scope.actions.includes('export'))) throw denied();
  const keys = [...fields.public, ...(scope.actions.includes('payrollDetails') ? fields.payroll : [])];
  return rows.map(row => { const result: Partial<T> = {}; for (const key of keys) result[key] = row[key]; return result; });
}
@Injectable()
export class AccessService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService, @Inject(AuthService) private readonly auth: AuthService) {}
  private get db() { return this.database.client; }
  // Every protected operation holds this lock through the callback. Permission mutations
  // take UPDATE; reads/domain writes take SHARE, so completed revocation fences old writes.
  async withOrganization<T>(token: string, orgId: string, exclusive: boolean, run: (tx: Tx, scope: OrganizationAccess) => Promise<T>,options:{isolationLevel?:'ReadCommitted'|'RepeatableRead';timeoutMs?:number}={}): Promise<T> {
    const initial = await this.auth.authenticate(token);
    return this.db.$transaction(async tx => {
      if (exclusive) await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${orgId} FOR UPDATE`;
      else await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${orgId} FOR SHARE`;
      await tx.$queryRaw`SELECT id FROM sessions WHERE access_digest = ${digest(token)} FOR SHARE`;
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${initial.userId} FOR SHARE`;
      const user = await this.auth.authenticate(token, tx);
      const membership = await tx.membership.findUnique({ where: { orgId_userId: { orgId, userId: user.userId } }, include: { organization: true } });
      if (!membership || membership.status !== 'ACTIVE' || membership.organization.status !== 'ACTIVE') throw denied();
      return run(tx, { userId: user.userId, membership });
    }, { isolationLevel: options.isolationLevel??'ReadCommitted', timeout: Math.min(60000,Math.max(10000,options.timeoutMs??10000)), maxWait: 10000 });
  }
  private owner(scope: OrganizationAccess) { if (scope.membership.role !== 'OWNER') throw denied(); }
  async context(token: string): Promise<AccessContext> {
    const context = await this.auth.me(token);
    return { user: context.user, memberships: context.memberships.map(m => ({ id: m.id, orgId: m.organization.id, organizationName: m.organization.name, role: m.role, canManage: m.role === 'OWNER' })) };
  }
  private actions(role: Membership['role'], grant: MembershipStore | undefined | null, status: Store['status']): StoreAction[] {
    if (!grant) return [];
    return [...(status === 'ACTIVE' ? roleActions[role] : ['view'] as const), ...(grant.canViewPayrollDetails ? ['payrollDetails'] as const : []), ...(grant.canExport ? ['export'] as const : [])];
  }
  async calendarAt(tx: Tx, orgId: string, storeId: string, at: Date): Promise<BusinessDayRule> {
    const rule = await tx.storeCalendarRule.findFirst({ where: { orgId, storeId, effectiveAt: { lte: at } }, orderBy: [{ effectiveAt: 'desc' }, { version: 'desc' }] });
    if (!rule) throw new Error('Missing store calendar rule');
    return { businessDayStart: `${Math.floor(rule.businessDayStartMinutes / 60)}`.padStart(2, '0') + ':' + `${rule.businessDayStartMinutes % 60}`.padStart(2, '0'), timezone: 'Asia/Shanghai', effectiveAt: rule.effectiveAt.toISOString(), version: rule.version };
  }
  private async profile(tx: Tx, row: Store, membership: Membership): Promise<StoreProfile> {
    const now = new Date();
    const [currentRule, pending, grant, memberCount] = await Promise.all([
      this.calendarAt(tx, row.orgId, row.id, now),
      tx.storeCalendarRule.findFirst({ where: { orgId: row.orgId, storeId: row.id, effectiveAt: { gt: now } }, orderBy: [{ effectiveAt: 'desc' }, { version: 'desc' }] }),
      tx.membershipStore.findUnique({ where: { membershipId_storeId: { membershipId: membership.id, storeId: row.id } } }),
      tx.membershipStore.count({ where: { orgId: row.orgId, storeId: row.id, membership: { status: 'ACTIVE', user: { status: 'ACTIVE' } } } }),
    ]);
    const pendingRule: BusinessDayRule | null = pending ? { businessDayStart: `${Math.floor(pending.businessDayStartMinutes / 60)}`.padStart(2, '0') + ':' + `${pending.businessDayStartMinutes % 60}`.padStart(2, '0'), timezone: 'Asia/Shanghai', effectiveAt: pending.effectiveAt.toISOString(), version: pending.version } : null;
    return { id: row.id, orgId: row.orgId, name: row.name, location: row.location, managerName: row.managerName, status: row.status, version: row.version,
      currentRule, pendingRule, memberCount, actions: this.actions(membership.role, grant, row.status) };
  }
  private page<T extends { id: string }>(rows: T[], limit: number): PageResult<T> {
    return { items: rows.slice(0, limit), nextCursor: rows.length > limit ? rows[limit - 1]!.id : null };
  }
  async stores(token: string, orgId: string, query: PageQuery): Promise<PageResult<StoreProfile>> {
    return this.withOrganization(token, orgId, false, async (tx, scope) => {
      if (query.management === 'true') this.owner(scope);
      const rows = await tx.store.findMany({ where: { orgId, ...(query.cursor ? { id: { gt: query.cursor } } : {}),
        ...(query.management === 'true' ? {} : { members: { some: { membershipId: scope.membership.id } } }) }, orderBy: { id: 'asc' }, take: query.limit + 1 });
      const result = this.page(rows, query.limit);
      return { ...result, items: await Promise.all(result.items.map(row => this.profile(tx, row, scope.membership))) };
    });
  }
  async storeProfile(token: string, orgId: string, storeId: string): Promise<StoreProfile> {
    return this.withOrganization(token, orgId, false, async (tx, scope) => {
      this.owner(scope); const row = await tx.store.findFirst({ where: { id: storeId, orgId } });
      if (!row) throw missing(); return this.profile(tx, row, scope.membership);
    });
  }
  async withStoreAccess<T>(token: string, orgId: string, storeId: string, action: StoreAction, run: (tx: Tx, scope: AuthorizedStore) => Promise<T>, exclusive = false): Promise<T> {
    return this.withOrganization(token, orgId, exclusive, async (tx, scope) => {
      const store = await tx.store.findFirst({ where: { id: storeId, orgId, members: { some: { membershipId: scope.membership.id } } } });
      if (!store) throw denied();
      const profile = await this.profile(tx, store, scope.membership);
      if (!profile.actions.includes(action)) throw denied();
      return run(tx, { userId: scope.userId, membershipId: scope.membership.id, orgId, role: scope.membership.role,
        store: profile, actions: profile.actions, filter: { orgId, storeId } });
    });
  }
  async scopeFor(tx:Tx,base:AuthorizedStore,storeId:string,action:StoreAction):Promise<AuthorizedStore>{
    const membership=await tx.membership.findUniqueOrThrow({where:{id:base.membershipId}});
    const store=await tx.store.findFirst({where:{orgId:base.orgId,id:storeId,members:{some:{membershipId:base.membershipId}}}});if(!store)throw denied();
    const profile=await this.profile(tx,store,membership);if(!profile.actions.includes(action))throw denied();
    return{...base,store:profile,actions:profile.actions,filter:{orgId:base.orgId,storeId}};
  }
  async scopeForOrganization(tx:Tx,scope:OrganizationAccess,storeId:string,action:StoreAction):Promise<AuthorizedStore>{
    const store=await tx.store.findFirst({where:{orgId:scope.membership.orgId,id:storeId,members:{some:{membershipId:scope.membership.id}}}});if(!store)throw denied();
    const profile=await this.profile(tx,store,scope.membership);if(!profile.actions.includes(action))throw denied();
    return{userId:scope.userId,membershipId:scope.membership.id,orgId:scope.membership.orgId,role:scope.membership.role,store:profile,actions:profile.actions,filter:{orgId:scope.membership.orgId,storeId}};
  }
  async scopesForOrganization(tx:Tx,scope:OrganizationAccess):Promise<AuthorizedStore[]>{
    const orgId=scope.membership.orgId,rows=await tx.membershipStore.findMany({where:{orgId,membershipId:scope.membership.id},include:{store:true},orderBy:{storeId:'asc'},take:201});if(rows.length>200)throw new AuthError('INPUT_VALIDATION_FAILED',422,'门店较多，请分组织查询');
    const ids=rows.map(r=>r.storeId),now=new Date();const [rules,counts]=await Promise.all([tx.storeCalendarRule.findMany({where:{orgId,storeId:{in:ids}},orderBy:[{effectiveAt:'desc'},{version:'desc'}]}),tx.membershipStore.groupBy({by:['storeId'],where:{orgId,storeId:{in:ids},membership:{status:'ACTIVE',user:{status:'ACTIVE'}}},_count:{_all:true}})]);
    const rule=(r:typeof rules[number]):BusinessDayRule=>({businessDayStart:String(Math.floor(r.businessDayStartMinutes/60)).padStart(2,'0')+':'+String(r.businessDayStartMinutes%60).padStart(2,'0'),timezone:'Asia/Shanghai',effectiveAt:r.effectiveAt.toISOString(),version:r.version});
    return rows.map(grant=>{const row=grant.store,calendar=rules.filter(r=>r.storeId===row.id),current=calendar.find(r=>r.effectiveAt<=now),pending=calendar.find(r=>r.effectiveAt>now);if(!current)throw new Error('Missing store calendar rule');const actions=this.actions(scope.membership.role,grant,row.status);const profile:StoreProfile={id:row.id,orgId,name:row.name,location:row.location,managerName:row.managerName,status:row.status,version:row.version,currentRule:rule(current),pendingRule:pending?rule(pending):null,memberCount:counts.find(c=>c.storeId===row.id)?._count._all??0,actions};return{userId:scope.userId,membershipId:scope.membership.id,orgId,role:scope.membership.role,store:profile,actions,filter:{orgId,storeId:row.id}};});
  }
  storeContext(token: string, orgId: string, storeId: string): Promise<StoreAccess> {
    return this.withStoreAccess(token, orgId, storeId, 'view', async (_tx, scope) => ({ userId: scope.userId, membershipId: scope.membershipId, orgId, role: scope.role, store: scope.store }));
  }
  private async audit(tx: Tx, scope: OrganizationAccess, action: string, targetType: string, targetId: string, before: object | null, after: object) {
    await tx.accessAudit.create({ data: { id: randomUUID(), orgId: scope.membership.orgId, actorUserId: scope.userId, actorMembershipId: scope.membership.id,
      action, targetType, targetId, ...(before ? { before: JSON.parse(JSON.stringify(before)) } : {}), after: JSON.parse(JSON.stringify(after)) } });
  }
  async createStore(token: string, orgId: string, input: CreateStore): Promise<StoreProfile> {
    return this.withOrganization(token, orgId, true, async (tx, scope) => {
      this.owner(scope); const { requestId, ...profile } = input; const hash = digest(JSON.stringify(profile));
      const existing = await tx.store.findUnique({ where: { orgId_creationKey: { orgId, creationKey: requestId } } });
      if (existing) { if (existing.requestDigest !== hash) throw new AuthError('IDEMPOTENCY_CONFLICT', 409, '本次保存内容已变化，请重新打开表单'); return this.profile(tx, existing, scope.membership); }
      const row = await tx.store.create({ data: { id: randomUUID(), orgId, name: input.name, location: input.location, managerName: input.managerName, creationKey: requestId, requestDigest: hash } });
      const [hours, minutes] = input.businessDayStart.split(':').map(Number);
      await tx.storeCalendarRule.create({ data: { id: randomUUID(), orgId, storeId: row.id, version: 1, businessDayStartMinutes: hours! * 60 + minutes!, effectiveAt: new Date(0) } });
      await tx.membershipStore.create({ data: { orgId, storeId: row.id, membershipId: scope.membership.id, canViewPayrollDetails: true, canExport: true } });
      const result = await this.profile(tx, row, scope.membership); await this.audit(tx, scope, 'STORE_CREATED', 'STORE', row.id, null, result); return result;
    });
  }
  async updateStore(token: string, orgId: string, storeId: string, input: UpdateStore): Promise<StoreProfile> {
    return this.withOrganization(token, orgId, true, async (tx, scope) => {
      this.owner(scope); const before = await tx.store.findFirst({ where: { id: storeId, orgId } });
      if (!before) throw missing(); if (before.version !== input.version) throw conflict();
      const previous = await this.profile(tx, before, scope.membership);
      const row = await tx.store.update({ where: { id: storeId }, data: { name: input.name, location: input.location, managerName: input.managerName, status: input.status, version: { increment: 1 } } });
      if ((previous.pendingRule ?? previous.currentRule).businessDayStart !== input.businessDayStart) {
        const [hours, minutes] = input.businessDayStart.split(':').map(Number);
        await tx.storeCalendarRule.create({ data: { id: randomUUID(), orgId, storeId, version: row.version,
          businessDayStartMinutes: hours! * 60 + minutes!, effectiveAt: nextShanghaiMidnight(new Date()) } });
      }
      const result = await this.profile(tx, row, scope.membership); await this.audit(tx, scope, 'STORE_UPDATED', 'STORE', row.id, previous, result); return result;
    });
  }
  private member(row: Membership & { user: { displayName: string | null }; stores: (MembershipStore & { store: { name: string } })[] }): MemberProfile {
    return { id: row.id, userId: row.userId, displayName: row.memberName || row.user.displayName || '微信成员', memberName: row.memberName, role: row.role, status: row.status, version: row.version,
      grants: row.stores.map(s => ({ storeId: s.storeId, storeName: s.store.name, canViewPayrollDetails: s.canViewPayrollDetails, canExport: s.canExport })) };
  }
  members(token: string, orgId: string, query: PageQuery): Promise<PageResult<MemberProfile>> {
    return this.withOrganization(token, orgId, false, async (tx, scope) => {
      this.owner(scope); const rows = await tx.membership.findMany({ where: { orgId, ...(query.cursor ? { id: { gt: query.cursor } } : {}) },
        include: { user: { select: { displayName: true } }, stores: { include: { store: { select: { name: true } } }, orderBy: { storeId: 'asc' } } }, orderBy: { id: 'asc' }, take: query.limit + 1 });
      const result = this.page(rows, query.limit); return { ...result, items: result.items.map(row => this.member(row)) };
    });
  }
  memberProfile(token: string, orgId: string, memberId: string): Promise<MemberProfile> {
    return this.withOrganization(token, orgId, false, async (tx, scope) => {
      this.owner(scope); const row = await tx.membership.findFirst({ where: { id: memberId, orgId }, include: { user: { select: { displayName: true } }, stores: { include: { store: { select: { name: true } } } } } });
      if (!row) throw missing(); return this.member(row);
    });
  }
  private async validateGrants(tx: Tx, orgId: string, grants: StoreGrant[], activeOnly = false) {
    const count = await tx.store.count({ where: { orgId, id: { in: grants.map(g => g.storeId) }, ...(activeOnly ? { status: 'ACTIVE' } : {}) } });
    if (count !== grants.length || !grants.length || new Set(grants.map(g => g.storeId)).size !== grants.length) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '请重新选择本组织可用的门店');
  }
  updateMember(token: string, orgId: string, memberId: string, input: UpdateMember): Promise<MemberProfile> {
    return this.withOrganization(token, orgId, true, async (tx, scope) => {
      this.owner(scope); const before = await tx.membership.findFirst({ where: { id: memberId, orgId }, include: { user: { select: { displayName: true } }, stores: { include: { store: { select: { name: true } } } } } });
      if (!before) throw missing();
      if (before.role === 'OWNER' || before.userId === scope.userId) throw new AuthError('MEMBERSHIP_PROTECTED', 403, '不能在这里更改负责人或自己的权限');
      if (before.version !== input.version) throw conflict(); await this.validateGrants(tx, orgId, input.grants);
      await tx.membership.update({ where: { id: memberId }, data: { role: input.role, status: input.status, memberName: input.memberName, version: { increment: 1 } } });
      await tx.membershipStore.deleteMany({ where: { orgId, membershipId: memberId } });
      await tx.membershipStore.createMany({ data: input.grants.map(g => ({ ...g, orgId, membershipId: memberId })) });
      const row = await tx.membership.findUniqueOrThrow({ where: { id: memberId }, include: { user: { select: { displayName: true } }, stores: { include: { store: { select: { name: true } } } } } });
      const result = this.member(row); await this.audit(tx, scope, 'MEMBERSHIP_UPDATED', 'MEMBERSHIP', memberId, this.member(before), result); return result;
    });
  }
  private invitation(row: Invitation & { stores: (InvitationStore & { store: { name: string } })[] }): InvitationProfile {
    return { id: row.id, role: row.role, version: row.version, status: row.usedAt ? 'USED' : row.revokedAt ? 'REVOKED' : row.expiresAt <= new Date() ? 'EXPIRED' : 'AVAILABLE',
      createdAt: row.createdAt.toISOString(), expiresAt: row.expiresAt.toISOString(), storeNames: row.stores.map(s => s.store.name), memberName: row.memberName };
  }
  invitations(token: string, orgId: string, query: PageQuery): Promise<PageResult<InvitationProfile>> {
    return this.withOrganization(token, orgId, false, async (tx, scope) => {
      this.owner(scope); const rows = await tx.invitation.findMany({ where: { orgId, ...(query.cursor ? { id: { gt: query.cursor } } : {}) }, include: { stores: { include: { store: { select: { name: true } } } } }, orderBy: { id: 'asc' }, take: query.limit + 1 });
      const result = this.page(rows, query.limit); return { ...result, items: result.items.map(row => this.invitation(row)) };
    });
  }
  createInvitation(token: string, orgId: string, input: CreateInvitation): Promise<InvitationIssued> {
    return this.withOrganization(token, orgId, true, async (tx, scope) => {
      this.owner(scope); const { requestId, ...payload } = input; const hash = digest(JSON.stringify({ ...payload, grants: [...payload.grants].sort((a, b) => a.storeId.localeCompare(b.storeId)) }));
      const existing = await tx.invitation.findUnique({ where: { orgId_creationKey: { orgId, creationKey: requestId } }, include: { stores: { include: { store: { select: { name: true } } } } } });
      if (existing) { if (existing.requestDigest !== hash) throw new AuthError('IDEMPOTENCY_CONFLICT', 409, '本次邀请内容已变化，请重新打开表单'); return { invitation: this.invitation(existing), invitationCode: null, alreadyCreated: true }; }
      await this.validateGrants(tx, orgId, input.grants, true);
      const code = newInvitationCode();
      const row = await tx.invitation.create({ data: { id: randomUUID(), orgId, role: input.role, memberName: input.memberName, codeDigest: digest(code), creationKey: requestId, requestDigest: hash,
        createdByMembershipId: scope.membership.id, expiresAt: new Date(Date.now() + 86400000), stores: { create: input.grants.map(g => ({ ...g })) } }, include: { stores: { include: { store: { select: { name: true } } } } } });
      const result = this.invitation(row); await this.audit(tx, scope, 'INVITATION_CREATED', 'INVITATION', row.id, null, { ...result, grants: input.grants });
      return { invitation: result, invitationCode: code, alreadyCreated: false };
    });
  }
  revokeInvitation(token: string, orgId: string, invitationId: string, version: number): Promise<InvitationProfile> {
    return this.withOrganization(token, orgId, true, async (tx, scope) => {
      this.owner(scope); const before = await tx.invitation.findFirst({ where: { orgId, id: invitationId }, include: { stores: { include: { store: { select: { name: true } } } } } });
      if (!before) throw missing(); if (before.version !== version || before.usedAt) throw conflict();
      if (before.revokedAt) return this.invitation(before);
      const row = await tx.invitation.update({ where: { id: invitationId }, data: { revokedAt: new Date(), version: { increment: 1 } }, include: { stores: { include: { store: { select: { name: true } } } } } });
      const result = this.invitation(row); await this.audit(tx, scope, 'INVITATION_REVOKED', 'INVITATION', row.id, this.invitation(before), result); return result;
    });
  }
  audits(token: string, orgId: string, query: PageQuery) {
    return this.withOrganization(token, orgId, false, async (tx, scope) => {
      this.owner(scope); return this.page((await tx.accessAudit.findMany({ where: { orgId, ...(query.cursor ? { id: { gt: query.cursor } } : {}) },
        select: { id: true, action: true, targetType: true, targetId: true, createdAt: true }, orderBy: { id: 'asc' }, take: query.limit + 1 })).map(r => ({ ...r, createdAt: r.createdAt.toISOString() })), query.limit);
    });
  }
}
