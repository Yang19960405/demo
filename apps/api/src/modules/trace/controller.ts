import { Controller,Get,Inject,Param,Query,Req,Res } from '@nestjs/common';
import { activityQuerySchema,idSchema,traceQuerySchema } from '@store-ledger/contracts';
import { bearer,envelope,parse } from '../access/http.js';
import type { AccessRequest,AccessResponse } from '../access/http.js';
import { TraceService } from './service.js';
@Controller('orgs/:orgId/stores/:storeId')
export class TraceController{
 constructor(@Inject(TraceService)readonly service:TraceService){}
 @Get('trace')async trace(@Param('orgId')o:string,@Param('storeId')s:string,@Query()q:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.get(bearer(r),parse(idSchema,o),parse(idSchema,s),parse(traceQuerySchema,q)),res);}
 @Get('activity')async feed(@Param('orgId')o:string,@Param('storeId')s:string,@Query()q:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.feed(bearer(r),parse(idSchema,o),parse(idSchema,s),parse(activityQuerySchema,q).cursor),res);}
}
