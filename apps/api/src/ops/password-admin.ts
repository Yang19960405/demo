import { parseArgs } from 'node:util';
import { loadConfig } from '../config.js';
import { createPrisma } from '../prisma.js';
import { provisionPasswordOwner, recoverPasswordOwner } from '../modules/auth/password-initialization.js';
const args = process.argv.slice(2).filter(v => v !== '--');
const action = args.shift();
const { values: v } = parseArgs({ args, options: { help: { type: 'boolean' }, username: { type: 'string' }, organization: { type: 'string' }, store: { type: 'string' }, orgId: { type: 'string' }, userId: { type: 'string' } } });
if (v.help) {
  console.info('bootstrap --username <账号> --organization <组织> --store <首店>；已有负责人改用 --orgId <ID> --userId <ID>；recover --orgId <ID> --userId <ID>。密码仅从标准输入接收一行，不接受命令行参数。'); process.exit(0);
}
const config = loadConfig(process.env), db = createPrisma(config.databaseUrl, config.databasePoolSize, config.databaseRsaPublicKeyFile);
try {
  if (process.stdin.isTTY) throw new Error('请使用无回显读取后，将密码通过标准输入传入');
  let password = '';
  for await (const chunk of process.stdin) { password += chunk.toString(); if (Buffer.byteLength(password) > 1024) throw new Error('输入过长'); }
  password = password.replace(/\r?\n$/, '');
  if (action === 'bootstrap' && v.username) {
    const result = await provisionPasswordOwner(db, { username: v.username, password, organizationName: v.organization, storeName: v.store, orgId: v.orgId, userId: v.userId });
    console.info('负责人账号已建立；请私下交付登录信息。'); console.info(JSON.stringify(result));
  } else if (action === 'recover' && v.orgId && v.userId) { await recoverPasswordOwner(db, { orgId: v.orgId, userId: v.userId, password }); console.info('负责人密码已恢复，旧登录已失效。'); }
  else throw new Error('参数不完整');
} catch { console.error('账号操作未完成；请检查参数、密码长度（8—128位）、账号是否重复及负责人范围。未输出密码或数据库错误。'); process.exitCode = 1; }
finally { await db.$disconnect(); }
