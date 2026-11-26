import type { DocumentFinish, DocumentAction, DocumentAuditRecord, DocumentCreate, DocumentQuery, DocumentPreview, DocumentRecord, DocumentSave, FundsAccountRecord, PageResult, PayableRecord, PaymentRecord, PurchaseLineRecord, StockMovementRecord, StockRecord, WorkflowPolicy } from '@store-ledger/contracts';
import { authorizedRequest } from './api';
export const workflowPath = (org: string, store: string) => `/orgs/${encodeURIComponent(org)}/stores/${encodeURIComponent(store)}/workflow`;
export const inventoryPath = (org: string, store: string) => `/orgs/${encodeURIComponent(org)}/stores/${encodeURIComponent(store)}/inventory`;
const queryString = (input: object) => Object.entries(input).filter(([,v]) => v !== undefined && v !== '').map(([k,v]) => encodeURIComponent(k) + '=' + encodeURIComponent(String(v))).join('&');
export const documentApi = {
  discard:(org:string,store:string,id:string,input:{requestId:string;version:number;reason:string})=>authorizedRequest<DocumentRecord>(workflowPath(org,store)+'/documents/'+id+'/discard','POST',input),
  list: (org: string, store: string, query: Partial<DocumentQuery> = {}) => authorizedRequest<PageResult<DocumentRecord>>(workflowPath(org,store) + '/documents?' + queryString(query), 'GET'),
  create: (org: string, store: string, input: DocumentCreate) => authorizedRequest<DocumentRecord>(workflowPath(org,store) + '/documents', 'POST', input),
  get: (org: string, store: string, id: string) => authorizedRequest<DocumentRecord>(workflowPath(org,store) + '/documents/' + id, 'GET'),
  preview: (org: string, store: string, id: string, input: DocumentSave) => authorizedRequest<DocumentPreview>(workflowPath(org,store) + '/documents/' + id + '/preview', 'POST', input),
  save: (org: string, store: string, id: string, input: DocumentSave) => authorizedRequest<DocumentRecord>(workflowPath(org,store) + '/documents/' + id, 'PATCH', input),
  finish: (org: string, store: string, id: string, input: DocumentFinish) => authorizedRequest<DocumentRecord>(workflowPath(org,store) + '/documents/' + id + '/finish', 'POST', input),
  action: (org: string, store: string, id: string, action: 'submit'|'return'|'post', input: DocumentAction) => authorizedRequest<DocumentRecord>(workflowPath(org,store) + '/documents/' + id + '/actions/' + action, 'POST', input),
  quote: (org:string,store:string,id:string)=>authorizedRequest<DocumentPreview>(workflowPath(org,store)+'/documents/'+id+'/quote','GET'),
  audit: (org: string, store: string, id: string) => authorizedRequest<DocumentAuditRecord[]>(workflowPath(org,store) + '/documents/' + id + '/audit', 'GET'),
  policy: (org: string, store: string) => authorizedRequest<WorkflowPolicy>(workflowPath(org,store) + '/policy','GET'),
  setPolicy: (org: string, store: string, input: WorkflowPolicy) => authorizedRequest<WorkflowPolicy>(workflowPath(org,store) + '/policy','PATCH',input),
};
export const inventoryApi = {
  stocks: (org: string, store: string, cursor?: string) => authorizedRequest<PageResult<StockRecord>>(inventoryPath(org,store) + '/stocks?' + queryString({cursor}), 'GET'),
  movements: (org: string, store: string, item: string, cursor?: string) => authorizedRequest<PageResult<StockMovementRecord>>(inventoryPath(org,store) + '/stocks/' + item + '/movements?' + queryString({cursor}), 'GET'),
  accounts: (org: string, store: string) => authorizedRequest<FundsAccountRecord[]>(inventoryPath(org,store) + '/accounts', 'GET'),
  createAccount: (org: string, store: string, input: {requestId: string;name:string}) => authorizedRequest<FundsAccountRecord>(inventoryPath(org,store) + '/accounts', 'POST',input),
  updateAccount: (org: string, store: string, id: string, input: {version:number;name:string;status:'ACTIVE'|'DISABLED'}) => authorizedRequest<FundsAccountRecord>(inventoryPath(org,store) + '/accounts/' + id,'PATCH',input),
  payables: (org: string, store: string, cursor?: string) => authorizedRequest<PageResult<PayableRecord>>(inventoryPath(org,store) + '/payables?' + queryString({cursor}), 'GET'),
  payments: (org: string, store: string, id: string) => authorizedRequest<PaymentRecord[]>(inventoryPath(org,store) + '/payables/' + id + '/payments', 'GET'),
  pay: (org: string, store: string, id: string, input: object) => authorizedRequest<PayableRecord>(inventoryPath(org,store) + '/payables/' + id + '/payments', 'POST',input),
  lines: (org: string, store: string, id: string) => authorizedRequest<PurchaseLineRecord[]>(inventoryPath(org,store) + '/purchases/' + id + '/lines', 'GET'),
};
