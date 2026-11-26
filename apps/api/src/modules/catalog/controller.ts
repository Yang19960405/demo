import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { z } from 'zod';
import { catalogQuerySchema, categoryInputSchema, categoryUpdateSchema, feeInputSchema, feePreviewSchema, feeReplaceSchema, fieldInputSchema, fieldUpdateSchema, idSchema, itemInputSchema, itemUpdateSchema, supplierInputSchema, supplierUpdateSchema, unitInputSchema, unitUpdateSchema } from '@store-ledger/contracts';
import { bearer, envelope, parse } from '../access/http.js';
import type { AccessRequest, AccessResponse } from '../access/http.js';
import { CatalogService } from './service.js';
const simpleKind = z.enum(['units', 'suppliers', 'categories', 'fields']);
const keys = (params: Record<string, string>) => ({ org: parse(idSchema, params.orgId), store: parse(idSchema, params.storeId) });
@Controller('orgs/:orgId/stores/:storeId/catalog')
export class CatalogController {
  constructor(@Inject(CatalogService) private readonly service: CatalogService) {}
  @Get('items') async items(@Param() params: Record<string, string>, @Query() query: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.items(bearer(request), p.org, p.store, parse(catalogQuerySchema, query)), response);
  }
  @Post('items') @HttpCode(200) async createItem(@Param() params: Record<string, string>, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.createItem(bearer(request), p.org, p.store, parse(itemInputSchema, body)), response);
  }
  @Get('items/:id') async item(@Param() params: Record<string, string>, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.itemDetail(bearer(request), p.org, p.store, parse(idSchema, params.id)), response);
  }
  @Patch('items/:id') async updateItem(@Param() params: Record<string, string>, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.updateItem(bearer(request), p.org, p.store, parse(idSchema, params.id), parse(itemUpdateSchema, body)), response);
  }
  @Get('history/:kind/:id') async history(@Param() params: Record<string, string>, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params), kind = parse(z.enum(['UNIT', 'ITEM', 'SUPPLIER', 'CATEGORY', 'FIELD', 'FEE_RULE']), params.kind);
    return envelope(await this.service.history(bearer(request), p.org, p.store, kind, parse(idSchema, params.id)), response);
  }
  @Get('fee-rules') async fees(@Param() params: Record<string, string>, @Query() query: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.fees(bearer(request), p.org, p.store, parse(catalogQuerySchema, query)), response);
  }
  @Post('fee-rules/preview') @HttpCode(200) async preview(@Param() params: Record<string, string>, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.feePreview(bearer(request), p.org, p.store, parse(feePreviewSchema, body)), response);
  }
  @Post('fee-rules') @HttpCode(200) async createFee(@Param() params: Record<string, string>, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.createFee(bearer(request), p.org, p.store, parse(feeInputSchema, body)), response);
  }
  @Post('fee-rules/:id/replace') @HttpCode(200) async replaceFee(@Param() params: Record<string, string>, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.replaceFee(bearer(request), p.org, p.store, parse(idSchema, params.id), parse(feeReplaceSchema, body)), response);
  }
  @Get(':kind') async list(@Param() params: Record<string, string>, @Query() query: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.list(bearer(request), p.org, p.store, parse(simpleKind, params.kind), parse(catalogQuerySchema, query)), response);
  }
  @Get(':kind/:id') async detail(@Param() params: Record<string, string>, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params); return envelope(await this.service.detail(bearer(request), p.org, p.store, parse(simpleKind, params.kind), parse(idSchema, params.id)), response);
  }
  @Post(':kind') @HttpCode(200) async create(@Param() params: Record<string, string>, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params), kind = parse(simpleKind, params.kind), token = bearer(request);
    const result = kind === 'units' ? await this.service.createUnit(token, p.org, p.store, parse(unitInputSchema, body)) : kind === 'suppliers' ? await this.service.createSupplier(token, p.org, p.store, parse(supplierInputSchema, body)) : kind === 'categories' ? await this.service.createCategory(token, p.org, p.store, parse(categoryInputSchema, body)) : await this.service.createField(token, p.org, p.store, parse(fieldInputSchema, body));
    return envelope(result, response);
  }
  @Patch(':kind/:id') async update(@Param() params: Record<string, string>, @Body() body: unknown, @Req() request: AccessRequest, @Res({ passthrough: true }) response: AccessResponse) {
    const p = keys(params), kind = parse(simpleKind, params.kind), token = bearer(request), id = parse(idSchema, params.id);
    const result = kind === 'units' ? await this.service.updateUnit(token, p.org, p.store, id, parse(unitUpdateSchema, body)) : kind === 'suppliers' ? await this.service.updateSupplier(token, p.org, p.store, id, parse(supplierUpdateSchema, body)) : kind === 'categories' ? await this.service.updateCategory(token, p.org, p.store, id, parse(categoryUpdateSchema, body)) : await this.service.updateField(token, p.org, p.store, id, parse(fieldUpdateSchema, body));
    return envelope(result, response);
  }
}
