import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { documentActionSchema, documentCreateSchema, documentFinishSchema, documentQuerySchema, documentSaveSchema, idSchema, workflowPolicySchema } from '@store-ledger/contracts';
import { bearer, envelope, parse } from '../access/http.js';
import type { AccessRequest, AccessResponse } from '../access/http.js';
import { DocumentService } from './service.js';
import { DocumentFiles } from './files.js';
import type { IncomingFile } from './files.js';
const id = (value: string) => parse(idSchema, value);
const uploadSchema = z.strictObject({ requestId: idSchema, version: z.coerce.number().int().min(1) });
@Controller('orgs/:orgId/stores/:storeId/workflow')
export class DocumentController {
  constructor(@Inject(DocumentService) private readonly service: DocumentService, @Inject(DocumentFiles) private readonly files: DocumentFiles) {}
  @Get('documents') async list(@Param('orgId') org: string, @Param('storeId') store: string, @Query() query: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.list(bearer(req), id(org), id(store), parse(documentQuerySchema, query)), res); }
  @Post('documents') @HttpCode(200) async create(@Param('orgId') org: string, @Param('storeId') store: string, @Body() body: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.create(bearer(req), id(org), id(store), parse(documentCreateSchema, body)), res); }
  @Get('documents/:id') async get(@Param('orgId') org: string, @Param('storeId') store: string, @Param('id') doc: string, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.get(bearer(req), id(org), id(store), id(doc)), res); }
  @Patch('documents/:id') async save(@Param('orgId') org: string, @Param('storeId') store: string, @Param('id') doc: string, @Body() body: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.save(bearer(req), id(org), id(store), id(doc), parse(documentSaveSchema, body)), res); }
  @Post('documents/:id/discard') @HttpCode(200) async discard(@Param('orgId') org:string,@Param('storeId') store:string,@Param('id') doc:string,@Body() body:unknown,@Req() req:AccessRequest,@Res({passthrough:true}) res:AccessResponse){return envelope(await this.service.discard(bearer(req),id(org),id(store),id(doc),parse(documentActionSchema,body)),res);}
  @Post('documents/:id/finish') @HttpCode(200) async finish(@Param('orgId') org: string, @Param('storeId') store: string, @Param('id') doc: string, @Body() body: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.finish(bearer(req), id(org), id(store), id(doc), parse(documentFinishSchema, body)), res); }
  @Post('documents/:id/preview') @HttpCode(200) async preview(@Param('orgId') org: string, @Param('storeId') store: string, @Param('id') doc: string, @Body() body: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.preview(bearer(req), id(org), id(store), id(doc), parse(documentSaveSchema, body)), res); }
  @Post('documents/:id/actions/:action') @HttpCode(200) async action(@Param('orgId') org: string, @Param('storeId') store: string, @Param('id') doc: string, @Param('action') action: string, @Body() body: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.action(bearer(req), id(org), id(store), id(doc), parse(z.enum(['submit', 'return', 'post']), action), parse(documentActionSchema, body)), res); }
  @Get('documents/:id/audit') async audits(@Param('orgId') org: string, @Param('storeId') store: string, @Param('id') doc: string, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.audits(bearer(req), id(org), id(store), id(doc)), res); }
  @Get('documents/:id/quote') async quote(@Param('orgId')org:string,@Param('storeId')store:string,@Param('id')doc:string,@Req()req:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.quote(bearer(req),id(org),id(store),id(doc)),res);}
  @Get('policy') async policy(@Param('orgId') org: string, @Param('storeId') store: string, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.policy(bearer(req), id(org), id(store)), res); }
  @Patch('policy') async setPolicy(@Param('orgId') org: string, @Param('storeId') store: string, @Body() body: unknown, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { return envelope(await this.service.setPolicy(bearer(req), id(org), id(store), parse(workflowPolicySchema, body)), res); }
  @Post('documents/:id/files') @HttpCode(200) @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 } }))
  async upload(@Param('orgId') org: string, @Param('storeId') store: string, @Param('id') doc: string, @Body() body: unknown, @UploadedFile() file: IncomingFile | undefined, @Req() req: AccessRequest, @Res({ passthrough: true }) res: AccessResponse) { const input = parse(uploadSchema, body); return envelope(await this.files.upload(bearer(req), id(org), id(store), id(doc), input.requestId, input.version, file), res); }
  @Get('documents/:id/files/:fileId') async download(@Param('orgId') org: string, @Param('storeId') store: string, @Param('id') doc: string, @Param('fileId') fileId: string, @Req() req: AccessRequest, @Res() res: { setHeader(name: string, value: string): void; send(data: Buffer): void }) {
    const file = await this.files.download(bearer(req), id(org), id(store), id(doc), id(fileId));
    res.setHeader('Content-Type', file.mime); res.setHeader('Content-Disposition', "attachment; filename=receipt; filename*=UTF-8''" + encodeURIComponent(file.name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))); res.setHeader('Content-Security-Policy', "default-src 'none'"); res.send(file.bytes);
  }
}
