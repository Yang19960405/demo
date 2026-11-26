import { Controller,Get,Inject,Param,Query,Req,Res } from '@nestjs/common';
import { idSchema,reportFilterSchema,reportEntriesSchema } from '@store-ledger/contracts';
import { bearer,envelope,parse } from '../access/http.js';
import type { AccessRequest,AccessResponse } from '../access/http.js';
import { ReportsService } from './service.js';
@Controller('orgs/:orgId/reports')
export class ReportsController{
 constructor(@Inject(ReportsService)readonly service:ReportsService){}
 @Get()async report(@Param('orgId')o:string,@Query()q:unknown,@Req()r:AccessRequest,@Res({passthrough:true})s:AccessResponse){return envelope(await this.service.get(bearer(r),parse(idSchema,o),parse(reportFilterSchema,q)),s);}
 @Get('entries')async entries(@Param('orgId')o:string,@Query()q:unknown,@Req()r:AccessRequest,@Res({passthrough:true})s:AccessResponse){return envelope(await this.service.entries(bearer(r),parse(idSchema,o),parse(reportEntriesSchema,q)),s);}
}
