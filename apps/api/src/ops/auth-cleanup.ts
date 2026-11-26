import { createPrisma } from '../prisma.js';
import { loadConfig } from '../config.js';
const config=loadConfig(process.env);const db = createPrisma(config.databaseUrl,config.databasePoolSize,config.databaseRsaPublicKeyFile);
try { const result = await db.loginCodeUse.deleteMany({ where: { expiresAt: { lt: new Date() } } }); console.info(`已清理${result.count}条过期登录code摘要；未删除用户、会话或业务记录。`); }
catch { console.error('清理未完成，请检查数据库配置。'); process.exitCode = 1; }
finally { await db.$disconnect(); }
