import { Body,Controller,Get,HttpCode,Inject,Param,Patch,Post,Query,Req,Res } from '@nestjs/common';
import { z } from 'zod';
import { closingConfirmSchema,closingPolicySchema,closingQuerySchema,closingReopenSchema,correctionDecisionSchema,correctionInputSchema,correctionPreviewSchema,idSchema } from '@store-ledger/contracts';
import { bearer,envelope,parse } from '../access/http.js';
import type { AccessRequest,AccessResponse } from '../access/http.js';
import { ClosingService } from './service.js';
import { CorrectionsService } from './corrections.js';
const id=(s:string)=>parse(idSchema,s);
@Controller('orgs/:orgId/stores/:storeId/closing')
export class ClosingController{
 constructor(@Inject(ClosingService)readonly service:ClosingService,@Inject(CorrectionsService)readonly corrections:CorrectionsService){}
 @Get('check')async check(@Param('orgId')o:string,@Param('storeId')s:string,@Query()q:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.check(bearer(r),id(o),id(s),parse(closingQuerySchema,q)),res);}
 @Patch('policy')async policy(@Param('orgId')o:string,@Param('storeId')s:string,@Body()b:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.configure(bearer(r),id(o),id(s),parse(closingPolicySchema,b)),res);}
 @Post('confirm')@HttpCode(200)async close(@Param('orgId')o:string,@Param('storeId')s:string,@Body()b:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.close(bearer(r),id(o),id(s),parse(closingConfirmSchema,b)),res);}
 @Post('reopen')@HttpCode(200)async reopen(@Param('orgId')o:string,@Param('storeId')s:string,@Body()b:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.reopen(bearer(r),id(o),id(s),parse(closingReopenSchema,b)),res);}
 @Get('history')async history(@Param('orgId')o:string,@Param('storeId')s:string,@Query()q:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.history(bearer(r),id(o),id(s),parse(closingQuerySchema,q)),res);}
 @Post('corrections/preview')@HttpCode(200)async previewCorrection(@Param('orgId')o:string,@Param('storeId')s:string,@Body()b:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.corrections.preview(bearer(r),id(o),id(s),parse(correctionPreviewSchema,b)),res);}
 @Post('corrections/finish')@HttpCode(200)async finishCorrection(@Param('orgId')o:string,@Param('storeId')s:string,@Body()b:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.corrections.finish(bearer(r),id(o),id(s),parse(correctionInputSchema,b)),res);}
 @Post('corrections')@HttpCode(200)async requestCorrection(@Param('orgId')o:string,@Param('storeId')s:string,@Body()b:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.corrections.request(bearer(r),id(o),id(s),parse(correctionInputSchema,b)),res);}
 @Get('corrections')async correctionsList(@Param('orgId')o:string,@Param('storeId')s:string,@Query()q:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.corrections.list(bearer(r),id(o),id(s),parse(z.strictObject({cursor:idSchema.optional()}),q).cursor),res);}
 @Get('corrections/:id')async correction(@Param('orgId')o:string,@Param('storeId')s:string,@Param('id')c:string,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.corrections.get(bearer(r),id(o),id(s),id(c)),res);}
 @Post('corrections/:id/:action')@HttpCode(200)async decide(@Param('orgId')o:string,@Param('storeId')s:string,@Param('id')c:string,@Param('action')a:string,@Body()b:unknown,@Req()r:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.corrections.decide(bearer(r),id(o),id(s),id(c),parse(z.enum(['approve','reject']),a),parse(correctionDecisionSchema,b)),res);}
}
