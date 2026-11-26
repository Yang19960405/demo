import { AuthError } from '../auth/error.js';
import { digest } from '../auth/crypto.js';
import { dec } from '../../common/decimal.js';
export const invalid=(message:string)=>new AuthError('INPUT_VALIDATION_FAILED',422,message);
export const conflict=(message='内容已变化，请重新读取后再确认')=>new AuthError('VERSION_CONFLICT',409,message);
export const missing=()=>new AuthError('RESOURCE_NOT_FOUND',404,'没有找到这条记录');
export const iso=(d:Date)=>d.toISOString().slice(0,10);
export const sum=(rows:{toString():string}[])=>rows.reduce<ReturnType<typeof dec>>((s,r)=>s.add(r.toString()),dec('0'));
export function fingerprint(value:unknown):string{const sorted=(v:unknown):unknown=>{if(v instanceof Date)return v.toISOString();if(v&&typeof v==='object'&&'toFixed' in v&&'toString' in v)return String(v);if(Array.isArray(v))return v.map(sorted);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sorted(x)]));return v;};return digest(JSON.stringify(sorted(value)));}
export function bounds(grain:string,key:string){if(grain==='DAY'){const d=new Date(key);if(!/^20\d{2}-\d{2}-\d{2}$/.test(key)||!Number.isFinite(d.getTime())||iso(d)!==key)throw invalid('请选择正确日期');return{start:key,end:key};}if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(key))throw invalid('请选择正确月份');const end=iso(new Date(Date.UTC(Number(key.slice(0,4)),Number(key.slice(5,7)),0)));return{start:key+'-01',end};}
