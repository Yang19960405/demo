import type { ZodType } from 'zod';
import { AuthError } from '../auth/error.js';
export type AccessRequest = { headers: { authorization?: string } };
export type AccessResponse = { locals: { requestId: string } };
export function bearer(request: AccessRequest): string {
  const value = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.authorization ?? '')?.[1];
  if (!value) throw new AuthError('AUTH_UNAUTHENTICATED', 401, '请重新登录');
  return value;
}
export function parse<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '请检查填写的内容', result.error.issues.map(i => ({ path: i.path.join('.'), message: '请检查此项' })));
  return result.data;
}
export const envelope = <T>(data: T, response: AccessResponse) => ({ data, meta: { requestId: response.locals.requestId } });
