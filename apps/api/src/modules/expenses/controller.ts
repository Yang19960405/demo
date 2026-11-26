import { Body,Controller,Get,Inject,Param,Patch,Post,HttpCode,Query,Req,Res } from '@nestjs/common';
import { z } from 'zod';
import { employeeCreateSchema,employeeUpdateSchema,expensePaymentSchema,idSchema,monthSchema } from '@store-ledger/contracts';
import { bearer,envelope,parse } from '../access/http.js';
import type { AccessRequest,AccessResponse } from '../access/http.js';
import { ExpensesService } from './service.js';
import { shanghaiToday } from '../../common/decimal.js';
const id=(v:string)=>parse(idSchema,v);
@Controller('orgs/:orgId/stores/:storeId/expenses')
export class ExpensesController{
 constructor(@Inject(ExpensesService)readonly service:ExpensesService){}
 @Get('employees')async employees(@Param('orgId')o:string,@Param('storeId')s:string,@Query()q:unknown,@Req()req:AccessRequest,@Res({passthrough:true})res:AccessResponse){const input=parse(z.strictObject({cursor:idSchema.optional()}),q);return envelope(await this.service.employees(bearer(req),id(o),id(s),input.cursor),res);}
 @Post('employees')@HttpCode(200)async createEmployee(@Param('orgId')o:string,@Param('storeId')s:string,@Body()b:unknown,@Req()req:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.createEmployee(bearer(req),id(o),id(s),parse(employeeCreateSchema,b)),res);}
 @Patch('employees/:id')async updateEmployee(@Param('orgId')o:string,@Param('storeId')s:string,@Param('id')e:string,@Body()b:unknown,@Req()req:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.updateEmployee(bearer(req),id(o),id(s),id(e),parse(employeeUpdateSchema,b)),res);}
 @Get('summary')async summary(@Param('orgId')o:string,@Param('storeId')s:string,@Query()q:unknown,@Req()req:AccessRequest,@Res({passthrough:true})res:AccessResponse){const input=parse(z.strictObject({month:monthSchema.default(shanghaiToday().slice(0,7)),cursor:idSchema.optional()}),q);return envelope(await this.service.summary(bearer(req),id(o),id(s),input.month,input.cursor),res);}
 @Get('daily')async daily(@Param('orgId')o:string,@Param('storeId')s:string,@Query()q:unknown,@Req()req:AccessRequest,@Res({passthrough:true})res:AccessResponse){const input=parse(z.strictObject({month:monthSchema}),q);return envelope(await this.service.daily(bearer(req),id(o),id(s),input.month),res);}
 @Get('documents/:id/balance')async balance(@Param('orgId')o:string,@Param('storeId')s:string,@Param('id')d:string,@Req()req:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.balance(bearer(req),id(o),id(s),id(d)),res);}
 @Post('documents/:id/payments')@HttpCode(200)async pay(@Param('orgId')o:string,@Param('storeId')s:string,@Param('id')d:string,@Body()b:unknown,@Req()req:AccessRequest,@Res({passthrough:true})res:AccessResponse){return envelope(await this.service.pay(bearer(req),id(o),id(s),id(d),parse(expensePaymentSchema,b)),res);}
}
