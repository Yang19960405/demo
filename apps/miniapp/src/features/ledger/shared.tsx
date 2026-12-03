import Browser from '../../platform/browser';
import type { StoreAccess } from '@store-ledger/contracts';
import { useAccessPage } from '../stores/shared';
import type { PageLoadOptions } from '../stores/shared';
import { accessApi } from '../../services/access';
import { selectedCatalogStore } from '../catalog/shared';
import './ledger.scss';
export { Button, Consent, Field, Page, useOperation } from '../stores/shared';
export { default as DecimalInput } from '../../components/fields/decimal-input';
export { default as DateField } from '../../components/fields/date-field';
export { default as Card } from '../../components/card';
export { default as Feedback } from '../../components/feedback';
export { default as SelectionPanel } from '../../components/selection-panel';
export function useStorePage<T>(orgId: string | undefined, load: (scope: StoreAccess) => Promise<T>, sourceStoreId?:string, options?: PageLoadOptions) {
  return useAccessPage<{ scope: StoreAccess; value: T }>(orgId,false,async(context,org)=>{const scope=sourceStoreId&&org?await accessApi.storeContext(org.orgId,sourceStoreId):await selectedCatalogStore(context,org);return {scope,value:await load(scope)};}, options);
}
export function businessNavigate(page:string,org:string,id?:string,extra:Record<string,string>={}){const params={orgId:org,...(id?{id}:{}),...extra};void Browser.navigateTo({url:'/pages/'+page+'/index?'+Object.entries(params).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&')});}

export const unitLabel = (name: string) => ({kg:'公斤',g:'克',L:'升',ml:'毫升'} as Record<string,string>)[name] ?? name;
export const recordLabel = (type: string) => ({PURCHASE:'采购登记',CONSUMPTION:'原料领用',PURCHASE_RETURN:'退货',STOCK_OPENING:'登记期初库存',SALE:'营业额',SALE_REFUND:'销售退款',EXPENSE:'日常费用',PAYROLL:'员工工资'} as Record<string,string>)[type] ?? '查看记录';

/** Display only: remove insignificant zeros, retaining every significant digit and at least two decimal places. */
export function compactDecimal(value:string){const parts=value.split('.');return parts.length===2?parts[0]+'.'+parts[1]!.replace(/0+$/,'').padEnd(2,'0'):value;}
