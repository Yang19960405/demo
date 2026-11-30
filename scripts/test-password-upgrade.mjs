import { randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { loadEnvFile } from 'node:process';
import { existsSync, readdirSync, mkdtempSync, mkdirSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
if (existsSync('.env')) loadEnvFile('.env');
const name = `iter01_test_${randomBytes(6).toString('hex')}`, password = randomBytes(24).toString('hex');
const container = process.env.AUTH_TEST_MYSQL_CONTAINER || 'store-ledger-dev-mysql-1';
const temporary = mkdtempSync(resolve('apps/api/.cache-password-upgrade-'));
function sql(input) { const r = spawnSync('docker', ['exec', '-i', container, 'sh', '-c', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --batch --skip-column-names'], { input, encoding: 'utf8' }); if (r.status !== 0) throw new Error('隔离迁移验证SQL未完成，未输出原始内容'); return r.stdout.trim(); }
function migrate(config, env) { const r = spawnSync('node', ['node_modules/prisma/build/index.js', 'migrate', 'deploy', '--config', config], { cwd: resolve('apps/api'), env, encoding: 'utf8' }); if (r.status !== 0) throw new Error('隔离迁移命令未完成，未输出原始配置或错误'); }
let created = false;
try {
  sql(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4; CREATE USER '${name}'@'%' IDENTIFIED BY '${password}'; GRANT ALL ON \`${name}\`.* TO '${name}'@'%';`); created = true;
  const env = { ...process.env, DATABASE_URL: `mysql://${name}:${password}@127.0.0.1:${process.env.MYSQL_PORT || 3306}/${name}` };
  const migrations = join(temporary, 'migrations'); mkdirSync(migrations);
  for (const entry of readdirSync('database/migrations')) if (entry !== '202611300001_password_login') cpSync(resolve('database/migrations', entry), join(migrations, entry), { recursive: true });
  const config = join(temporary, 'prisma.config.ts');
  writeFileSync(config, `import { defineConfig } from 'prisma/config'; export default defineConfig({schema:${JSON.stringify(resolve('database/schema/schema.prisma'))},migrations:{path:${JSON.stringify(migrations)}},datasource:{url:process.env.DATABASE_URL}});`);
  migrate(config, env);
  const org = randomUUID(), user = randomUUID(), store = randomUUID(), member = randomUUID(), session = randomUUID(), doc = randomUUID();
  sql(`USE \`${name}\`;
    INSERT INTO users(id,display_name) VALUES('${user}','Synthetic owner');
    INSERT INTO organizations(id,name) VALUES('${org}','Synthetic upgrade');
    INSERT INTO stores(id,org_id,name) VALUES('${store}','${org}','Synthetic store');
    INSERT INTO memberships(id,org_id,user_id,role) VALUES('${member}','${org}','${user}','OWNER');
    INSERT INTO membership_stores(org_id,membership_id,store_id,can_export,can_view_payroll_details) VALUES('${org}','${member}','${store}',1,1);
    INSERT INTO wechat_identities(id,user_id,app_id,open_id) VALUES('${randomUUID()}','${user}','synthetic-app','Case-Sensitive-Identity');
    INSERT INTO sessions(id,user_id,access_digest,access_expires_at,absolute_expires_at,terms_version,privacy_version,consented_at) VALUES('${session}','${user}',SHA2('synthetic-access',256),UTC_TIMESTAMP()+INTERVAL 1 HOUR,UTC_TIMESTAMP()+INTERVAL 1 DAY,'legacy-terms','legacy-privacy',UTC_TIMESTAMP());
    INSERT INTO documents(id,org_id,store_id,author_user_id,type,status,business_date,total,payload) VALUES('${doc}','${org}','${store}','${user}','PURCHASE','POSTED','2026-11-29',123.45,JSON_OBJECT('syntheticUpgradeProbe',true));`);
  const snapshot = () => sql(`USE \`${name}\`; SELECT id,author_user_id,type,status,business_date,total,payload FROM documents; SELECT id,user_id,access_digest,terms_version,privacy_version,consented_at FROM sessions; SELECT * FROM wechat_identities; SELECT * FROM memberships; SELECT * FROM membership_stores;`);
  const before = snapshot(); migrate('prisma.config.ts', env);
  if (snapshot() !== before || sql(`USE \`${name}\`; SELECT auth_method FROM sessions; SELECT COUNT(*) FROM password_credentials;`) !== 'WECHAT\n0') throw new Error('11→12既有财务/身份/权限/会话不一致');
  const credential = 'Upgrade-' + randomBytes(16).toString('hex');
  const run = spawnSync('node', ['--import','tsx','src/ops/password-admin.ts','bootstrap','--username','原负责人','--orgId',org,'--userId',user], { cwd: resolve('apps/api'), env, input: credential, encoding: 'utf8' });
  if (run.status !== 0 || run.stdout.includes(credential) || run.stderr.includes(credential)) throw new Error('既有负责人CLI绑定失败或输出了密码');
  if (snapshot() !== before || sql(`USE \`${name}\`; SELECT user_id FROM password_credentials; SELECT COUNT(*) FROM organizations; SELECT COUNT(*) FROM users;`) !== `${user}\n1\n1`) throw new Error('绑定账号更改了原身份/经营数据');
  console.info('PASS: populated 11→12 upgrade preserves financial amount/author, WeChat identity, owner/store grants and consent/session; existing owner CLI binds same User without duplicating organization or leaking password.');
} catch(error) { console.error(error instanceof Error ? error.message : 'Upgrade failed'); process.exitCode = 1; }
finally { if (created) sql(`DROP DATABASE \`${name}\`; DROP USER '${name}'@'%';`); rmSync(temporary, { recursive: true, force: true }); }
