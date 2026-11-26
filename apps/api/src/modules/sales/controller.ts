import { Controller, Get, Inject, Param, Query, Req, Res } from '@nestjs/common';
import { z } from 'zod';
import { idSchema } from '@store-ledger/contracts';
import { bearer, envelope, parse } from '../access/http.js';
import type { AccessRequest, AccessResponse } from '../access/http.js';
import { SalesService } from './service.js';
import { SettlementsService } from '../settlements/service.js';
import { shanghaiToday } from '../../common/decimal.js';
const date = z.iso.date().refine(s => s >= '2000-01-01' && s <= '2100-12-31');
@Controller('orgs/:orgId/stores/:storeId/sales')
export class SalesController {
    constructor(
    @Inject(SalesService)
    private readonly sales: SalesService, 
    @Inject(SettlementsService)
    private readonly settlements: SettlementsService) { }
    @Get('context')
    async context(
    @Param('orgId')
    org: string, 
    @Param('storeId')
    store: string, 
    @Query()
    query: unknown, 
    @Req()
    req: AccessRequest, 
    @Res({ passthrough: true })
    res: AccessResponse) { const input = parse(z.strictObject({ businessDate: date.default(shanghaiToday()) }), query); return envelope(await this.sales.context(bearer(req), parse(idSchema, org), parse(idSchema, store), input.businessDate), res); }
    @Get('receivables')
    async receivables(
    @Param('orgId')
    org: string, 
    @Param('storeId')
    store: string, 
    @Query()
    query: unknown, 
    @Req()
    req: AccessRequest, 
    @Res({ passthrough: true })
    res: AccessResponse) { const input = parse(z.strictObject({ cursor: idSchema.optional() }), query); return envelope(await this.settlements.receivables(bearer(req), parse(idSchema, org), parse(idSchema, store), input.cursor), res); }
    @Get('documents/:id/posting')
    async posting(
    @Param('orgId')
    org: string, 
    @Param('storeId')
    store: string, 
    @Param('id')
    id: string, 
    @Req()
    req: AccessRequest, 
    @Res({ passthrough: true })
    res: AccessResponse) { return envelope(await this.sales.posting(bearer(req), parse(idSchema, org), parse(idSchema, store), parse(idSchema, id)), res); }
}
