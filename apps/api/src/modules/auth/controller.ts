import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import { passwordLoginSchema, joinRequestSchema, loginRequestSchema, logoutRequestSchema, refreshRequestSchema } from '@store-ledger/contracts';
import type { ApiSuccess } from '@store-ledger/contracts';
import type { ZodType } from 'zod';
import { digest } from './crypto.js';
import { PasswordService } from './password-service.js';
import { AuthService } from './service.js';
import { AuthError } from './error.js';
type Request = { ip?:string;headers: { authorization?: string }; socket: { remoteAddress?: string } };
type Response = { locals: { requestId: string } };
function parse<T>(schema: ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success && parsed.error.issues.some(issue => issue.path[0] === 'accepted')) throw new AuthError('CONSENT_REQUIRED', 422, '请先阅读并勾选协议');
  if (!parsed.success) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '请检查填写的内容', parsed.error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.path[0] === 'invitationCode' ? '请填写完整的邀请码' : '请检查此项' })));
  return parsed.data;
}
function bearer(request: Request): string {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.authorization ?? '');
  if (!match?.[1]) throw new AuthError('AUTH_UNAUTHENTICATED', 401, '请重新登录');
  return match[1];
}
@Controller('auth')
export class AuthController {
  private readonly buckets = new Map<string, { count: number; until: number }>();
  constructor(@Inject(AuthService) private readonly service: AuthService, @Inject(PasswordService) private readonly passwords: PasswordService) {}
  private limit(request: Request, operation: string, maximum: number, identity?: string) {
    const now = Date.now();
    for (const [key, bucket] of this.buckets) if (bucket.until <= now) this.buckets.delete(key);
    const key = operation + ':' + (identity ?? request.ip ?? request.socket.remoteAddress ?? 'unknown');
    const bucket = this.buckets.get(key) ?? { count: 0, until: now + 60000 };
    if (this.buckets.size >= 10000 || bucket.count >= maximum) throw new AuthError('RATE_LIMITED', 429, '操作有些频繁，请稍后再试', undefined, Math.max(1, Math.ceil((bucket.until - now) / 1000)));
    bucket.count++; this.buckets.set(key, bucket);
  }
  private response<T>(data: T, response: Response): ApiSuccess<T> { return { data, meta: { requestId: response.locals.requestId } }; }
  @Get('config') configuration(@Res({ passthrough: true }) response: Response) { return this.response(this.service.configuration(), response); }
  @Post('wechat/login') @HttpCode(200) async login(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.limit(request, 'login', 20); return this.response(await this.service.login(parse(loginRequestSchema, body)), response);
  }
  @Post('password/login') @HttpCode(200) async passwordLogin(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.limit(request, 'password-ip', 20); const input = parse(passwordLoginSchema, body);
    this.limit(request, 'password-account', 10, digest(input.username));
    return this.response(await this.passwords.login(input), response);
  }
  @Get('me') async me(@Req() request: Request, @Res({ passthrough: true }) response: Response) { return this.response(await this.service.me(bearer(request)), response); }
  @Post('join') @HttpCode(200) async join(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.limit(request, 'join', 5); const input = parse(joinRequestSchema, body);
    return this.response(await this.service.join(bearer(request), input.invitationCode), response);
  }
  @Post('refresh') @HttpCode(200) async refresh(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.limit(request, 'refresh', 30); return this.response(await this.service.refresh(parse(refreshRequestSchema, body).refreshToken), response);
  }
  @Post('logout') @HttpCode(200) async logout(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const input = parse(logoutRequestSchema, body ?? {});
    return this.response(await this.service.logout(bearer(request), input.refreshToken), response);
  }
}
