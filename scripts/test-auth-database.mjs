import { randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { loadEnvFile } from 'node:process';
import { existsSync, readFileSync } from 'node:fs';
if (existsSync('.env')) loadEnvFile('.env');
const releaseRound=process.argv.includes('--release');
const frontendUI=process.argv.includes('--frontend-ui');
const exportsRound=process.argv.includes('--exports')||releaseRound||frontendUI;
const reports=process.argv.includes('--reports')||exportsRound;
const closing=process.argv.includes('--closing')||reports;
const finance=process.argv.includes('--finance')||closing;
const expenses=process.argv.includes('--expenses')||finance;
const sales=process.argv.includes('--sales')||expenses;
const inventory = process.argv.includes('--inventory')||sales;
const documents = process.argv.includes('--documents') || inventory;
const catalog = process.argv.includes('--catalog') || documents;
const passwordRound = process.argv.includes('--password') || process.argv.includes('--password-ui') || frontendUI;
const access = process.argv.includes('--access') || catalog || passwordRound;
const round = releaseRound?'iter14':exportsRound?'iter13':reports?'iter12':closing?'iter11':finance?'iter10':expenses?'iter08':sales ? 'iter07' : inventory ? 'iter06' : documents ? 'iter05' : catalog ? 'iter04' : access ? 'iter02' : 'iter01';
const name = `${round}_test_${randomBytes(6).toString('hex')}`;
const password = randomBytes(24).toString('hex');
const container = process.env.AUTH_TEST_MYSQL_CONTAINER || 'store-ledger-dev-mysql-1';
function sql(input) {
  const r = spawnSync('docker', ['exec', '-i', container, 'sh', '-c', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --batch --skip-column-names'], { input, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('无法准备隔离测试库；请先启动开发MySQL。');
  return r.stdout.trim();
}
function run(args, env = process.env, cwd = process.cwd()) {
  const r = spawnSync(args[0], args.slice(1), { cwd, env, stdio: 'inherit' });
  if (r.status !== 0) throw new Error('Auth verification command failed');
}
let created = false;
try {
  run(['pnpm', 'build:packages']); run(['pnpm', '--filter', '@store-ledger/api', 'build']);
  sql(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_bin; CREATE USER '${name}'@'%' IDENTIFIED BY '${password}'; GRANT ALL PRIVILEGES ON \`${name}\`.* TO '${name}'@'%';`);
  created = true;
  const url = `mysql://${name}:${password}@127.0.0.1:${process.env.MYSQL_PORT || 3306}/${name}`;
  const env = { ...process.env, DATABASE_URL: url, AUTH_TEST_DATABASE_URL: url };
  if (access) {
    const orgId = randomUUID(), storeId = randomUUID(), ownerId = randomUUID(), staffId = randomUUID(), ownerMember = randomUUID(), staffMember = randomUUID(), invitationId = randomUUID();
    const legacy = readFileSync(new URL('../database/migrations/202611230001_auth_init/migration.sql', import.meta.url), 'utf8');
    sql(`USE \`${name}\`;\n` + legacy + `
      INSERT INTO users (id) VALUES ('${ownerId}'), ('${staffId}');
      INSERT INTO organizations (id, name) VALUES ('${orgId}', 'Migration probe');
      INSERT INTO stores (id, org_id, name) VALUES ('${storeId}', '${orgId}', 'Legacy store');
      INSERT INTO memberships (id, org_id, user_id, role) VALUES ('${ownerMember}', '${orgId}', '${ownerId}', 'OWNER'), ('${staffMember}', '${orgId}', '${staffId}', 'STAFF');
      INSERT INTO membership_stores (org_id, membership_id, store_id) VALUES ('${orgId}', '${ownerMember}', '${storeId}'), ('${orgId}', '${staffMember}', '${storeId}');
      INSERT INTO invitations (id, org_id, role, code_digest, expires_at) VALUES ('${invitationId}', '${orgId}', 'OWNER', SHA2('isolated-upgrade-fixture', 256), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY));
      INSERT INTO invitation_stores (org_id, invitation_id, store_id) VALUES ('${orgId}', '${invitationId}', '${storeId}');`);
    run(['node', 'node_modules/prisma/build/index.js', 'migrate', 'resolve', '--applied', '202611230001_auth_init', '--config', 'prisma.config.ts'], env, new URL('../apps/api/', import.meta.url));
    env.ACCESS_UPGRADE_PROBE_STORE_ID = storeId;
  }
  run(['node', 'node_modules/prisma/build/index.js', 'migrate', 'deploy', '--config', 'prisma.config.ts'], env, new URL('../apps/api/', import.meta.url));
  if (access) {
    const backfill = sql(`USE \`${name}\`; SELECT CONCAT(m.role, ':', ms.can_view_payroll_details, ':', ms.can_export) FROM membership_stores ms JOIN memberships m ON m.id = ms.membership_id WHERE ms.store_id = '${env.ACCESS_UPGRADE_PROBE_STORE_ID}' ORDER BY m.role; SELECT business_day_start_minutes FROM store_calendar_rules WHERE store_id = '${env.ACCESS_UPGRADE_PROBE_STORE_ID}';`);
    if (backfill !== 'OWNER:1:1\nSTAFF:0:0\n0') throw new Error('01→02带既有成员的增量迁移回填验证失败');
    console.info('Populated ITER-01 to ITER-02 migration preserves rows and backfills OWNER/STAFF/calendar correctly.');
  }
  const cli = spawnSync('node', ['--import', 'tsx', 'scripts/auth-admin.ts', 'bootstrap', '--', '--organization', '隔离CLI测试组织', '--store', '隔离CLI测试门店'], { cwd: new URL('../apps/api/', import.meta.url), env, encoding: 'utf8' });
  if (cli.status !== 0 || !cli.stdout.includes('invitationCode')) throw new Error('受控CLI烟测失败；未输出邀请码或原始错误。');
  console.info('Controlled CLI bootstrap passed in isolated database; invitation output withheld.');
  if(process.argv.includes('--browser')||process.argv.some(a=>a.endsWith('-ui')))run(['curl','-fsS','--max-time','60','http://127.0.0.1:5173/','-o','/dev/null']);
  run(['node', '--import', 'tsx', '--test', ...(process.argv.includes('--release-deploy-only')?['--test-name-pattern=actual deployment command']:[]), ...(process.argv.includes('--page-review-ui')?['test/ui-simplification-browser.integration.ts']:frontendUI?['test/ui-simplification-browser.integration.ts','test/access-browser.integration.ts','test/catalog-browser.integration.ts','test/inventory-browser.integration.ts','test/interaction-browser.integration.ts','test/sales-browser.integration.ts','test/expenses-browser.integration.ts','test/finance-browser.integration.ts','test/closing-browser.integration.ts','test/reports-browser.integration.ts','test/exports-browser.integration.ts','test/password-browser.integration.ts']:process.argv.includes('--password-ui')?['test/password-browser.integration.ts']:process.argv.includes('--perf-only')?['test/performance.integration.ts']:process.argv.includes('--release-only')?['test/release.integration.ts']:process.argv.includes('--exports-only')?['test/exports.integration.ts']:process.argv.includes('--exports-ui')?['test/exports-browser.integration.ts']:process.argv.includes('--reports-only')?['test/reports.integration.ts']:process.argv.includes('--reports-ui')?['test/reports-browser.integration.ts']:process.argv.includes('--closing-ui')?['test/closing-browser.integration.ts']:process.argv.includes('--closing-only')?['test/closing.integration.ts']:process.argv.includes('--finance-ui')?['test/finance-browser.integration.ts']:process.argv.includes('--expenses-ui')?['test/expenses-browser.integration.ts']:process.argv.includes('--sales-ui')?['test/sales-browser.integration.ts']:process.argv.includes('--ui-only') ? ['test/catalog-browser.integration.ts', 'test/inventory-browser.integration.ts', 'test/interaction-browser.integration.ts',...(sales?['test/sales-browser.integration.ts']:[]),...(expenses?['test/expenses-browser.integration.ts']:[])] : ['test/auth.integration.ts', ...(passwordRound ? ['test/password.integration.ts'] : []), ...(access ? ['test/access.integration.ts'] : []), ...(catalog ? ['test/catalog.integration.ts'] : []), ...(documents ? ['test/documents.integration.ts'] : []), ...(inventory ? ['test/inventory.integration.ts', 'test/interaction.integration.ts'] : []), ...(sales?['test/sales.integration.ts']:[]),...(expenses?['test/expenses.integration.ts']:[]),...(finance?['test/finance.integration.ts']:[]),...(closing?['test/closing.integration.ts']:[]),...(reports?['test/reports.integration.ts']:[]),...(exportsRound?['test/exports.integration.ts']:[]),...(releaseRound?['test/release.integration.ts']:[]), ...(access && process.argv.includes('--browser') ? ['test/access-browser.integration.ts'] : []), ...(catalog && process.argv.includes('--browser') ? ['test/catalog-browser.integration.ts'] : []), ...(inventory && process.argv.includes('--browser') ? ['test/inventory-browser.integration.ts', 'test/interaction-browser.integration.ts'] : []),...(sales&&process.argv.includes('--browser')?['test/sales-browser.integration.ts']:[]),...(expenses&&process.argv.includes('--browser')?['test/expenses-browser.integration.ts']:[]),...(finance&&process.argv.includes('--browser')?['test/finance-browser.integration.ts']:[]),...(closing&&process.argv.includes('--browser')?['test/closing-browser.integration.ts']:[]),...(reports&&process.argv.includes('--browser')?['test/reports-browser.integration.ts']:[]),...(exportsRound&&process.argv.includes('--browser')?['test/exports-browser.integration.ts']:[])])], env, new URL('../apps/api/', import.meta.url));
  console.info(`${round.toUpperCase()} isolated MySQL integration passed.`);
} catch (error) { console.error(error instanceof Error ? error.message : 'Auth checks failed'); process.exitCode = 1; }
finally {
  if (created) {
    try { sql(`DROP DATABASE \`${name}\`; DROP USER '${name}'@'%';`); console.info('已清理本次隔离测试库与一次性账号；开发数据库保持原样。'); }
    catch { console.error(`临时测试资源清理失败，请仅检查本次${round}_test_前缀资源。`); process.exitCode = 1; }
  }
}
