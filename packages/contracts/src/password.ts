import { z } from 'zod';
import { createInvitationSchema } from './access.js';
export const usernameSchema = z.string().max(128).transform(v => v.normalize('NFKC').trim().toLowerCase()).pipe(z.string().min(2).max(32).regex(/^[a-z0-9\u4e00-\u9fff._-]+$/, '账号可用中文、字母、数字、点、下划线或短横线'));
export const passwordSchema = z.string().min(8, '密码至少8位').max(128, '密码最多128位');
export const passwordLoginSchema = z.strictObject({ username: usernameSchema, password: z.string().min(1).max(128) });
export const createPasswordAccountSchema = createInvitationSchema.omit({ requestId: true }).extend({ username: usernameSchema, password: passwordSchema, memberName: z.string().trim().min(1).max(80) });
export const changePasswordSchema = z.strictObject({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema });
export const resetPasswordSchema = z.strictObject({ newPassword: passwordSchema, username: usernameSchema.optional() });
export type PasswordLogin = z.infer<typeof passwordLoginSchema>;
export type CreatePasswordAccount = z.infer<typeof createPasswordAccountSchema>;
export interface PasswordAccount { memberId: string; username: string }
