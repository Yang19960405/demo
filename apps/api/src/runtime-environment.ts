import { readFileSync,statSync } from 'node:fs';
const fileKeys=['DATABASE_URL','WECHAT_APP_SECRET','AUTH_TERMS_TEXT','AUTH_PRIVACY_TEXT'] as const;
export function runtimeEnvironment(base:NodeJS.ProcessEnv):NodeJS.ProcessEnv{
 const env={...base};for(const key of fileKeys){const path=env[key+'_FILE'];if(!path)continue;if(env[key])throw new Error(key+'不能同时使用环境值和文件');try{const s=statSync(path);if(!s.isFile()||s.size>65536)throw new Error();env[key]=readFileSync(path,'utf8').replace(/\r?\n$/,'');}catch{throw new Error(key+'配置文件无法读取');}}return env;
}
