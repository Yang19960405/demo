import { isAbsolute,resolve } from 'node:path';
import { isIP } from 'node:net';
import { runtimeEnvironment } from './runtime-environment.js';
export interface AppConfig {
  host: string; port: number; environment: 'development' | 'test' | 'production'; databaseUrl: string;
  fileStorageRoot: string; exportRetentionHours:number; exportTicketSeconds:number;
  maintenance:boolean; accessLogs:boolean; databasePoolSize:number; databaseRsaPublicKeyFile:string; trustedProxies:string[];
  auth: {
    passwordEnabled: boolean; appId: string; appSecret: string; termsVersion: string; privacyVersion: string;
    termsText: string; privacyText: string; accessSeconds: number; refreshDays: number;
  };
}
export function loadConfig(input: NodeJS.ProcessEnv): AppConfig {
  const env=runtimeEnvironment(input);
  const environment = env.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(environment)) throw new Error('NODE_ENV 配置无效');
  const port = env.PORT ?? '3000';
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error('PORT 必须为 1—65535');
  let database: URL;
  try { database = new URL(env.DATABASE_URL ?? ''); }
  catch { throw new Error('请配置 DATABASE_URL'); }
  if (database.protocol !== 'mysql:' || !database.hostname || !database.username || !database.password || database.pathname.length < 2 || database.search || database.hash) {
    throw new Error('DATABASE_URL 必须包含 MySQL 主机、用户名、密码和数据库名，不支持查询参数');
  }
  const host = env.HOST ?? '127.0.0.1';
  if (!host.trim()) throw new Error('HOST 不能为空');
  const bounded = (value: string | undefined, fallback: number, minimum: number, maximum: number) => {
    if (value === undefined) return fallback;
    if (!/^\d+$/.test(value) || Number(value) < minimum || Number(value) > maximum) throw new Error('会话有效期配置无效');
    return Number(value);
  };
  const flag=(key:string,fallback:boolean)=>{const v=env[key];if(v===undefined||v==='')return fallback;if(!['true','false'].includes(v))throw new Error(key+'必须为true或false');return v==='true';};
  const auth = {
    passwordEnabled: flag('AUTH_PASSWORD_ENABLED', true),
    appId: env.WECHAT_APP_ID ?? '', appSecret: env.WECHAT_APP_SECRET ?? '',
    termsVersion: env.AUTH_TERMS_VERSION ?? '', privacyVersion: env.AUTH_PRIVACY_VERSION ?? '',
    termsText: env.AUTH_TERMS_TEXT ?? '', privacyText: env.AUTH_PRIVACY_TEXT ?? '',
    accessSeconds: bounded(env.AUTH_ACCESS_SECONDS, 900, 60, 3600), refreshDays: bounded(env.AUTH_REFRESH_DAYS, 30, 1, 90),
  };
  if (Boolean(auth.appId) !== Boolean(auth.appSecret)) throw new Error('微信登录配置不完整');
  if(environment==='production'&&((Boolean(auth.appId)&&(!/^wx[a-f0-9]{16}$/.test(auth.appId)||auth.appSecret.length<16||!auth.termsVersion.trim()||!auth.privacyVersion.trim()||!auth.termsText.trim()||!auth.privacyText.trim()))||(!auth.passwordEnabled&&!auth.appId)||!env.FILE_STORAGE_ROOT||!isAbsolute(env.FILE_STORAGE_ROOT)))throw new Error('生产环境需要可用登录方式、微信启用时的完整协议配置及绝对持久文件目录');
  const trustedProxies=(env.TRUST_PROXY_CIDRS??'').split(',').map(v=>v.trim()).filter(Boolean);if(trustedProxies.length>20||trustedProxies.some(v=>{const parts=v.split('/');if(parts.length>2)return true;const [address,prefix]=parts;const kind=isIP(address??'');return !kind||(prefix!==undefined&&(!/^\d+$/.test(prefix)||Number(prefix)>(kind===4?32:128)));}))throw new Error('TRUST_PROXY_CIDRS必须是明确的IP或网段');
  if(env.DATABASE_RSA_PUBLIC_KEY_FILE&&!isAbsolute(env.DATABASE_RSA_PUBLIC_KEY_FILE))throw new Error('数据库认证公钥必须使用绝对挂载路径');
  return { databaseRsaPublicKeyFile:env.DATABASE_RSA_PUBLIC_KEY_FILE??'',trustedProxies,maintenance:flag('MAINTENANCE_MODE',false),accessLogs:flag('HTTP_ACCESS_LOGS',environment==='production'),databasePoolSize:bounded(env.DATABASE_POOL_SIZE,5,1,50),host, port: Number(port), environment: environment as AppConfig['environment'], databaseUrl: database.toString(), fileStorageRoot: resolve(env.FILE_STORAGE_ROOT || '.cache/private-files'),exportRetentionHours:bounded(env.EXPORT_RETENTION_HOURS,24,1,168),exportTicketSeconds:bounded(env.EXPORT_TICKET_SECONDS,300,60,900), auth };
}
export const APP_CONFIG = Symbol('APP_CONFIG');
