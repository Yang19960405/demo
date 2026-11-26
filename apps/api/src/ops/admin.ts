import { parseArgs } from 'node:util';
import { loadConfig } from '../config.js';
import { createPrisma } from '../prisma.js';
import { bootstrapOrganization, issueInvitation } from '../modules/auth/initialization.js';
import type { MembershipRole } from '@store-ledger/contracts';
const args = process.argv.slice(2).filter((value, index) => !(index === 0 && value === '--'));
const action = args.shift();
if (args[0] === '--') args.shift();
const parsed = parseArgs({ args, options: { help: { type: 'boolean' }, organization: { type: 'string' }, store: { type: 'string' }, orgId: { type: 'string' }, storeIds: { type: 'string' }, role: { type: 'string' } } });
const v = parsed.values;
if (v.help) {
  console.info('bootstrap --organization <名称> --store <首家店名>；invite --orgId <UUID> --storeIds <UUID,UUID> --role <MANAGER|STAFF|SHAREHOLDER>');
  process.exit(0);
}
const config=loadConfig(process.env);const db = createPrisma(config.databaseUrl,config.databasePoolSize,config.databaseRsaPublicKeyFile);
try {
  let result;
  if (action === 'bootstrap' && v.organization && v.store) result = await bootstrapOrganization(db, { organizationName: v.organization, storeName: v.store });
  else if (action === 'invite' && v.orgId && v.storeIds && v.role && ['MANAGER', 'STAFF', 'SHAREHOLDER'].includes(v.role)) result = await issueInvitation(db, { orgId: v.orgId, storeIds: v.storeIds.split(','), role: v.role as Exclude<MembershipRole, 'OWNER'> });
  else throw new Error('Invalid arguments');
  console.info('受控操作成功。下面的邀请码仅提供给本机操作者，请私下交给受邀人，不要纳入日志或公开截图。');
  console.info(JSON.stringify(result, null, 2));
} catch {
  console.error('受控初始化未完成。请检查参数、数据库连接和门店范围；未输出原始数据库错误。'); process.exitCode = 1;
} finally { await db.$disconnect(); }
