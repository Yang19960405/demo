import { z } from 'zod';

export const membershipRoleSchema = z.enum(['OWNER', 'MANAGER', 'STAFF', 'SHAREHOLDER']);
export type MembershipRole = z.infer<typeof membershipRoleSchema>;
export const invitationCodeSchema = z.string().max(40).transform(value => value.replace(/[\s-]/g, '').toUpperCase())
  .pipe(z.string().regex(/^[0-9A-HJKMNP-TV-Z]{12}$/, '请填写完整的邀请码'));
export const loginRequestSchema = z.strictObject({
  code: z.string().min(1).max(256), accepted: z.literal(true),
  termsVersion: z.string().min(1).max(64), privacyVersion: z.string().min(1).max(64),
});
export const joinRequestSchema = z.strictObject({ invitationCode: invitationCodeSchema });
export const refreshRequestSchema = z.strictObject({ refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
export const logoutRequestSchema = z.strictObject({ refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/).optional() });
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export interface AuthConfiguration {
  wechatConfigured: boolean; legalReady: boolean; passwordLoginEnabled?: boolean;
  terms: { version: string; text: string } | null;
  privacy: { version: string; text: string } | null;
}
export interface AuthContext {
  user: { id: string; displayName: string | null };
  memberships: { id: string; organization: { id: string; name: string }; role: MembershipRole; stores: { id: string; name: string }[] }[];
  needsInvitation: boolean;
}
export interface TokenPair {
  accessToken: string; refreshToken: string; accessExpiresAt: string; sessionExpiresAt: string;
}
export interface LoginResult { tokens: TokenPair; context: AuthContext }
