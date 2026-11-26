import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { z } from 'zod';
import { accountCreateSchema, accountUpdateSchema, idSchema, paymentSchema } from '@store-ledger/contracts';
import { bearer, envelope, parse } from '../access/http.js';
import type { AccessRequest, AccessResponse } from '../access/http.js';
import { SettlementsService } from '../settlements/service.js';
import { InventoryService } from './service.js';
const id = (v: string) => parse(idSchema, v);
const query = z.strictObject({ cursor: idSchema.optional() });
@Controller('orgs/:orgId/stores/:storeId/inventory')
export class InventoryController {
  constructor(@Inject(InventoryService) private readonly service: InventoryService, @Inject(SettlementsService) private readonly finances: SettlementsService) {}
  @Get('stocks') async stocks(@Param('orgId') org: string, @Param('storeId') store: string, @Query() q: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.stocks(bearer(req), id(org), id(store), parse(query, q).cursor), res); }
  @Get('stocks/:item/movements') async movements(@Param('orgId') org: string, @Param('storeId') store: string, @Param('item') item: string, @Query() q: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.movements(bearer(req), id(org), id(store), id(item), parse(query, q).cursor), res); }
  @Get('purchases/:doc/lines') async lines(@Param('orgId') org: string, @Param('storeId') store: string, @Param('doc') doc: string, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.purchaseLines(bearer(req), id(org), id(store), id(doc)), res); }
  @Get('accounts') async accounts(@Param('orgId') org: string, @Param('storeId') store: string, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.finances.accounts(bearer(req), id(org), id(store)), res); }
  @Post('accounts') @HttpCode(200) async createAccount(@Param('orgId') org: string, @Param('storeId') store: string, @Body() body: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.finances.createAccount(bearer(req), id(org), id(store), parse(accountCreateSchema, body)), res); }
  @Patch('accounts/:account') async updateAccount(@Param('orgId') org: string, @Param('storeId') store: string, @Param('account') account: string, @Body() body: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.finances.updateAccount(bearer(req), id(org), id(store), id(account), parse(accountUpdateSchema, body)), res); }
  @Get('payables') async payables(@Param('orgId') org: string, @Param('storeId') store: string, @Query() q: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.finances.payables(bearer(req), id(org), id(store), parse(query, q).cursor), res); }
  @Post('payables/:payable/payments') @HttpCode(200) async pay(@Param('orgId') org: string, @Param('storeId') store: string, @Param('payable') payable: string, @Body() body: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.finances.pay(bearer(req), id(org), id(store), id(payable), parse(paymentSchema, body)), res); }
  @Get('payables/:payable/payments') async payments(@Param('orgId') org: string, @Param('storeId') store: string, @Param('payable') payable: string, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.finances.payments(bearer(req), id(org), id(store), id(payable)), res); }
}
