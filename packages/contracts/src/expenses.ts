import { z } from 'zod';
import { idSchema,stateSchema } from './access.js';
import { decimalString } from './catalog.js';
const draft=z.union([z.literal(''),decimalString]);
export const monthSchema=z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/);
export const expenseInputSchema=z.strictObject({stage:z.enum(['ESTIMATE','ACTUAL']),serviceMonth:monthSchema,categoryId:idSchema.nullable(),employeeId:idSchema.nullable(),amount:draft,payee:z.string().trim().max(100),allocations:z.array(z.strictObject({storeId:idSchema,weight:decimalString})).min(1).max(100)});
export type ExpenseInput=z.infer<typeof expenseInputSchema>;
export interface ExpenseSaved extends ExpenseInput{snapshot:{categoryName:string;categoryVersion:number|null;employeeName:string|null;employeeVersion:number|null;stores:{id:string;name:string}[]}}
export const employeeCreateSchema=z.strictObject({requestId:idSchema,name:z.string().trim().min(1).max(80),storeIds:z.array(idSchema).min(1).max(100)});
export const employeeUpdateSchema=employeeCreateSchema.omit({requestId:true}).extend({version:z.int().min(1),status:stateSchema});
export interface EmployeeRecord{id:string;name:string;version:number;status:'ACTIVE'|'DISABLED';stores:{id:string;name:string}[]}
export interface ExpenseQuote{amount:string;allocations:{storeId:string;storeName:string;amount:string;reversed:string;net:string}[];net:string;reversal:string;stage:'ACTUAL'|'ESTIMATE';serviceMonth:string;recognizedMonth:string}
export interface ExpenseSummary{month:string;total:string;wages:string;other:string;hasRecords:boolean;hasWages:boolean;entries:{id:string;documentId:string|null;sourceStoreId:string|null;kind:'EXPENSE'|'PAYROLL'|'SETTLEMENT';stage:'ESTIMATE'|'ACTUAL';categoryName:string;amount:string;serviceMonth:string;recognizedMonth:string;settlementId?:string;correctionId?:string;correction?:boolean;reversal:boolean}[];nextCursor:string|null}
export interface ExpenseBalanceRecord{documentId:string;amount:string;paid:string;balance:string;version:number;stage:'ESTIMATE'|'ACTUAL';superseded:boolean;replacementDocumentId:string|null;payments:{reversed?:boolean;id:string;amount:string;accountName:string;businessDate:string;note:string}[]}
export const expensePaymentSchema=z.strictObject({requestId:idSchema,version:z.int().min(1),amount:decimalString,accountId:idSchema,businessDate:z.iso.date(),note:z.string().trim().max(500)});
