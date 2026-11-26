import { Body,Controller,Get,HttpCode,Inject,Param,Post,Query,Req,Res } from '@nestjs/common';
import { z } from 'zod';
import { exportCreateSchema,exportRetrySchema,exportTicketSchema,idSchema } from '@store-ledger/contracts';
import { bearer,envelope,parse } from '../access/http.js';
import type { AccessRequest,AccessResponse } from '../access/http.js';
type Response={set(values:Record<string,string>):void;send(data:Buffer):void};
import { ExportsService } from './service.js';
@Controller('orgs/:orgId/exports')
export class ExportsController{
 constructor(@Inject(ExportsService)readonly service:ExportsService){}
 @Get()async list(@Param('orgId')o:string,@Query()q:unknown,@Req()r:AccessRequest,@Res({passthrough:true})s:AccessResponse){return envelope(await this.service.list(bearer(r),parse(idSchema,o),parse(z.strictObject({cursor:idSchema.optional()}),q).cursor),s);}
 @Post()@HttpCode(200)async create(@Param('orgId')o:string,@Body()b:unknown,@Req()r:AccessRequest,@Res({passthrough:true})s:AccessResponse){return envelope(await this.service.create(bearer(r),parse(idSchema,o),parse(exportCreateSchema,b)),s);}
 @Get(':id')async get(@Param('orgId')o:string,@Param('id')id:string,@Req()r:AccessRequest,@Res({passthrough:true})s:AccessResponse){return envelope(await this.service.get(bearer(r),parse(idSchema,o),parse(idSchema,id)),s);}
 @Post(':id/retry')@HttpCode(200)async retry(@Param('orgId')o:string,@Param('id')id:string,@Body()b:unknown,@Req()r:AccessRequest,@Res({passthrough:true})s:AccessResponse){return envelope(await this.service.generate(bearer(r),parse(idSchema,o),parse(idSchema,id),parse(exportRetrySchema,b).requestId),s);}
 @Post(':id/ticket')@HttpCode(200)async ticket(@Param('orgId')o:string,@Param('id')id:string,@Req()r:AccessRequest,@Res({passthrough:true})s:AccessResponse){return envelope(await this.service.ticket(bearer(r),parse(idSchema,o),parse(idSchema,id)),s);}
 @Get(':id/file')async file(@Param('orgId')o:string,@Param('id')id:string,@Query()q:unknown,@Req()r:AccessRequest,@Res()s:Response){const file=await this.service.download(bearer(r),parse(idSchema,o),parse(idSchema,id),parse(exportTicketSchema,q).ticket);s.set({'Content-Type':file.mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Disposition':`attachment; filename="ledger.${file.name.endsWith('.xlsx')?'xlsx':'csv'}"; filename*=UTF-8''${encodeURIComponent(file.name)}`});s.send(file.bytes);}
}
