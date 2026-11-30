import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req, Res } from '@nestjs/common';
import { changePasswordSchema, createPasswordAccountSchema, idSchema, resetPasswordSchema } from '@store-ledger/contracts';
import { bearer, envelope, parse, type AccessRequest, type AccessResponse } from '../access/http.js';
import { AuthError } from './error.js';
import { digest } from './crypto.js';
import { PasswordService } from './password-service.js';
@Controller()
export class PasswordController {
  private readonly changes = new Map<string, { count: number; until: number }>();
  private limit(token: string) {
    const now = Date.now();
    for (const [key, value] of this.changes) if (value.until <= now) this.changes.delete(key);
    const key = digest(token), bucket = this.changes.get(key) ?? { count: 0, until: now + 60000 };
    if (bucket.count >= 5 || this.changes.size >= 10000) throw new AuthError('RATE_LIMITED', 429, '操作有些频繁，请稍后再试', undefined, Math.max(1, Math.ceil((bucket.until - now) / 1000)));
    bucket.count++; this.changes.set(key, bucket);
  }
  constructor(@Inject(PasswordService) private readonly service: PasswordService) {}
  @Get('auth/password/profile') profile(@Req() r: AccessRequest, @Res({ passthrough: true }) s: AccessResponse) { return this.service.profile(bearer(r)).then(v => envelope(v, s)); }
  @Post('auth/password/change') @HttpCode(200) change(@Body() body: unknown, @Req() r: AccessRequest, @Res({ passthrough: true }) s: AccessResponse) { const token = bearer(r); this.limit(token); return this.service.change(token, parse(changePasswordSchema, body)).then(v => envelope(v, s)); }
  @Post('orgs/:orgId/password-accounts') @HttpCode(200) create(@Param('orgId') org: string, @Body() body: unknown, @Req() r: AccessRequest, @Res({ passthrough: true }) s: AccessResponse) { return this.service.create(bearer(r), parse(idSchema, org), parse(createPasswordAccountSchema, body)).then(v => envelope(v, s)); }
  @Get('orgs/:orgId/members/:id/password') member(@Param('orgId') org: string, @Param('id') id: string, @Req() r: AccessRequest, @Res({ passthrough: true }) s: AccessResponse) { return this.service.memberProfile(bearer(r), parse(idSchema, org), parse(idSchema, id)).then(v => envelope(v, s)); }
  @Post('orgs/:orgId/members/:id/password') @HttpCode(200) reset(@Param('orgId') org: string, @Param('id') id: string, @Body() body: unknown, @Req() r: AccessRequest, @Res({ passthrough: true }) s: AccessResponse) { return this.service.reset(bearer(r), parse(idSchema, org), parse(idSchema, id), parse(resetPasswordSchema, body)).then(v => envelope(v, s)); }
}
