import { z } from 'zod';
import type { MembershipRole } from './auth.js';

export const idSchema = z.uuid();
export const stateSchema = z.enum(['ACTIVE', 'DISABLED']);
export const assignableRoleSchema = z.enum(['MANAGER', 'STAFF', 'SHAREHOLDER']);
export const storeActions = ['view', 'record', 'review', 'settle', 'close', 'correct', 'configure', 'payrollDetails', 'export'] as const;
export type StoreAction = typeof storeActions[number];
export const roleActions: Readonly<Record<MembershipRole, readonly StoreAction[]>> = {
  OWNER: ['view', 'record', 'review', 'settle', 'close', 'correct', 'configure'],
  MANAGER: ['view', 'record', 'review'], STAFF: ['view', 'record'], SHAREHOLDER: ['view'],
};
export const roleLabels: Record<MembershipRole, string> = { OWNER: '负责人', MANAGER: '店长', STAFF: '成员', SHAREHOLDER: '股东' };
export const grantSchema = z.strictObject({ storeId: idSchema, canViewPayrollDetails: z.boolean(), canExport: z.boolean() });
const grantsSchema = z.array(grantSchema).min(1).max(200).refine(rows => new Set(rows.map(r => r.storeId)).size === rows.length, '门店不能重复');
const profile = {
  name: z.string().trim().min(1).max(100), location: z.string().trim().max(200), managerName: z.string().trim().max(80),
  businessDayStart: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
};
export const createStoreSchema = z.strictObject({ ...profile, requestId: idSchema });
export const updateStoreSchema = z.strictObject({ ...profile, status: stateSchema, version: z.int().min(1) });
export const updateMemberSchema = z.strictObject({ role: assignableRoleSchema, status: stateSchema, grants: grantsSchema, version: z.int().min(1), memberName: z.string().trim().max(80).default('') });
export const createInvitationSchema = z.strictObject({ role: assignableRoleSchema, grants: grantsSchema, requestId: idSchema, memberName: z.string().trim().max(80).default('') });
export const revokeInvitationSchema = z.strictObject({ version: z.int().min(1) });
export const pageQuerySchema = z.strictObject({ cursor: idSchema.optional(), limit: z.coerce.number().int().min(1).max(50).default(30), management: z.enum(['true', 'false']).optional() });
export type CreateStore = z.infer<typeof createStoreSchema>;
export type UpdateStore = z.infer<typeof updateStoreSchema>;
export type StoreGrant = z.infer<typeof grantSchema>;
export type UpdateMember = z.infer<typeof updateMemberSchema>;
export type CreateInvitation = z.infer<typeof createInvitationSchema>;
export type PageQuery = z.infer<typeof pageQuerySchema>;
export interface PageResult<T> { items: T[]; nextCursor: string | null }
export interface AccessMembership { id: string; orgId: string; organizationName: string; role: MembershipRole; canManage: boolean }
export interface AccessContext { user: { id: string; displayName: string | null }; memberships: AccessMembership[] }
export interface BusinessDayRule { businessDayStart: string; timezone: 'Asia/Shanghai'; effectiveAt: string; version: number }
export interface StoreProfile {
  id: string; orgId: string; name: string; location: string; managerName: string; status: 'ACTIVE' | 'DISABLED'; version: number;
  currentRule: BusinessDayRule; pendingRule: BusinessDayRule | null; memberCount: number; actions: StoreAction[];
}
export interface StoreAccess { userId: string; membershipId: string; orgId: string; role: MembershipRole; store: StoreProfile }
export interface MemberProfile {
  id: string; userId: string; displayName: string; memberName: string; role: MembershipRole; status: 'ACTIVE' | 'DISABLED'; version: number;
  grants: (StoreGrant & { storeName: string })[];
}
export interface InvitationProfile {
  id: string; role: MembershipRole; status: 'AVAILABLE' | 'USED' | 'EXPIRED' | 'REVOKED'; version: number;
  expiresAt: string; createdAt: string; storeNames: string[]; memberName: string;
}
export interface InvitationIssued { invitation: InvitationProfile; invitationCode: string | null; alreadyCreated: boolean }
export interface AccessAuditEntry { id: string; action: string; targetType: string; targetId: string; createdAt: string }
