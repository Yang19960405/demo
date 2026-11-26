import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { createInvitationSchema, createStoreSchema, idSchema, pageQuerySchema, revokeInvitationSchema, updateMemberSchema, updateStoreSchema } from '@store-ledger/contracts';
import { AccessService } from './service.js';
import { bearer, envelope, parse } from './http.js';
import type { AccessRequest, AccessResponse } from './http.js';
const id = (value: string) => parse(idSchema, value);
@Controller('access')
export class AccessContextController {
  constructor(@Inject(AccessService) private readonly service: AccessService) {}
  @Get() async context(@Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.context(bearer(request)), response);
  }
}
@Controller('orgs/:orgId')
export class AccessController {
  constructor(@Inject(AccessService) private readonly service: AccessService) {}
  @Get('stores') async stores(@Param('orgId') org: string, @Query() query: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.stores(bearer(request), id(org), parse(pageQuerySchema, query)), response);
  }
  @Get('stores/:storeId/context') async storeContext(@Param('orgId') org: string, @Param('storeId') store: string, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.storeContext(bearer(request), id(org), id(store)), response);
  }
  @Get('stores/:storeId') async store(@Param('orgId') org: string, @Param('storeId') store: string, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.storeProfile(bearer(request), id(org), id(store)), response);
  }
  @Post('stores') @HttpCode(200) async createStore(@Param('orgId') org: string, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.createStore(bearer(request), id(org), parse(createStoreSchema, body)), response);
  }
  @Patch('stores/:storeId') async updateStore(@Param('orgId') org: string, @Param('storeId') store: string, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.updateStore(bearer(request), id(org), id(store), parse(updateStoreSchema, body)), response);
  }
  @Get('members') async members(@Param('orgId') org: string, @Query() query: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.members(bearer(request), id(org), parse(pageQuerySchema, query)), response);
  }
  @Get('members/:memberId') async member(@Param('orgId') org: string, @Param('memberId') member: string, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.memberProfile(bearer(request), id(org), id(member)), response);
  }
  @Patch('members/:memberId') async updateMember(@Param('orgId') org: string, @Param('memberId') member: string, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.updateMember(bearer(request), id(org), id(member), parse(updateMemberSchema, body)), response);
  }
  @Get('invitations') async invitations(@Param('orgId') org: string, @Query() query: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.invitations(bearer(request), id(org), parse(pageQuerySchema, query)), response);
  }
  @Post('invitations') @HttpCode(200) async invite(@Param('orgId') org: string, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.createInvitation(bearer(request), id(org), parse(createInvitationSchema, body)), response);
  }
  @Post('invitations/:invitationId/revoke') @HttpCode(200) async revoke(@Param('orgId') org: string, @Param('invitationId') invitation: string, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.revokeInvitation(bearer(request), id(org), id(invitation), parse(revokeInvitationSchema, body).version), response);
  }
  @Get('access-audits') async audits(@Param('orgId') org: string, @Query() query: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    return envelope(await this.service.audits(bearer(request), id(org), parse(pageQuerySchema, query)), response);
  }
}
