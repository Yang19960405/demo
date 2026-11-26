import { loadConfig } from '../src/config.js';
import { checkDatabase } from '../src/database.js';
try {
  await checkDatabase(loadConfig(process.env).databaseUrl);
  console.info('MySQL 连接检查通过（官方 adapter / SELECT 1；不是 Prisma Client 生成验证）');
} catch {
  console.error('MySQL 连接检查失败，请检查数据库服务和本地配置；未输出连接凭证。');
  process.exitCode = 1;
}
