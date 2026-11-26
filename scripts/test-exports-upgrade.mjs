import assert from 'node:assert/strict';
import { randomBytes,randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync,readFileSync,readdirSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
if(existsSync('.env'))loadEnvFile('.env');
const database='iter13_upgrade_'+randomBytes(6).toString('hex'),container=process.env.AUTH_TEST_MYSQL_CONTAINER||'store-ledger-dev-mysql-1';
if(!/^iter13_upgrade_[a-f0-9]{12}$/.test(database))throw Error('Isolated closing upgrade database required');
function execute(input){return spawnSync('docker',['exec','-i',container,'sh','-c','MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --batch --skip-column-names'],{input,encoding:'utf8'});}
function sql(input){const result=execute(input);if(result.status!==0)throw Error('Report upgrade SQL failed; raw output withheld');return result.stdout.trim();}
let created=false;
try{
 sql('CREATE DATABASE `'+database+'` CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;');created=true;
 const directory='database/migrations/',folders=readdirSync(directory).filter(n=>existsSync(directory+n+'/migration.sql')).sort().slice(0,11);assert.equal(folders.length,11);assert.equal(folders[10],'202611240008_exports_trace');
 sql('USE `'+database+'`;\n'+folders.slice(0,10).map(n=>readFileSync(directory+n+'/migration.sql','utf8')).join('\n'));
 const org=randomUUID(),store=randomUUID(),user=randomUUID(),account=randomUUID(),supplier=randomUUID(),purchase=randomUUID(),payable=randomUUID(),payment=randomUUID();
 sql(`USE \`${database}\`;
 INSERT INTO organizations(id,name) VALUES('${org}','升级测试组织');INSERT INTO stores(id,org_id,name) VALUES('${store}','${org}','升级测试店');INSERT INTO users(id) VALUES('${user}');
 INSERT INTO funds_accounts(id,org_id,store_id,name,request_id,request_digest) VALUES('${account}','${org}','${store}','历史现金','${randomUUID()}',REPEAT('a',64));
 INSERT INTO suppliers(id,org_id,name,contact_name,phone,note,creation_key,request_digest) VALUES('${supplier}','${org}','测试供应商','','','','${randomUUID()}',REPEAT('b',64));
 INSERT INTO documents(id,org_id,store_id,author_user_id,type,status,business_date,total,payload) VALUES('${purchase}','${org}','${store}','${user}','PURCHASE','POSTED','2026-10-31',100,JSON_OBJECT());
 INSERT INTO payables(id,org_id,store_id,document_id,supplier_id,original_amount,balance) VALUES('${payable}','${org}','${store}','${purchase}','${supplier}',100,80);
 INSERT INTO payments(id,org_id,store_id,payable_id,account_id,account_name,amount,business_date,request_id,request_digest,note) VALUES('${payment}','${org}','${store}','${payable}','${account}','历史现金',20,'2026-10-31','${randomUUID()}',REPEAT('c',64),'已付款');
 INSERT INTO store_periods(org_id,store_id,month,closed,version) VALUES('${org}','${store}','2026-10',1,7);`);
 sql('USE `'+database+'`;\n'+readFileSync(directory+folders[10]+'/migration.sql','utf8'));
 const result=sql(`USE \`${database}\`;SELECT CONCAT(closed,':',version,':',correction_only) FROM store_periods WHERE store_id='${store}';SELECT CONCAT(account_name,':',amount) FROM payments WHERE id='${payment}';SELECT balance FROM payables WHERE id='${payable}';SELECT COUNT(*) FROM closing_records;SELECT COUNT(*) FROM correction_cases;SELECT COUNT(*) FROM documents WHERE reversal_of_id IS NOT NULL;`);
 assert.equal(result,'1:7:0\n历史现金:20.00\n80.00\n0\n0\n0');
 assert.equal(sql(`SELECT COUNT(DISTINCT index_name) FROM information_schema.statistics WHERE table_schema='${database}' AND index_name IN ('documents_org_id_store_id_business_date_id_idx','stock_movements_org_id_store_id_business_date_id_idx','expense_charges_org_id_store_id_service_month_idx');`),'3');
 assert.equal(sql(`USE \`${database}\`;SELECT COUNT(*) FROM export_tasks;SELECT COUNT(*) FROM export_download_tickets;`),'0\n0');
 const invalidDocument=execute(`USE \`${database}\`;UPDATE documents SET total=-1 WHERE id='${purchase}';`);assert.notEqual(invalidDocument.status,0);assert.ok(invalidDocument.stderr.includes('documents_total_nonnegative'));
 const invalidCredit=execute(`USE \`${database}\`;INSERT INTO payable_credits(id,org_id,store_id,payable_id,document_id,amount) VALUES('${randomUUID()}','${org}','${store}','${payable}','${purchase}',-1);`);assert.notEqual(invalidCredit.status,0);assert.ok(invalidCredit.stderr.includes('credit_nonnegative'));
 console.info('PASS: populated 10→11 export migration preserves locked month/version, payment snapshot and payable; creates no fake verification/correction; ordinary negative documents and credits remain blocked by database checks.');
}finally{if(created){sql('DROP DATABASE `'+database+'`;');console.info('Removed isolated export-upgrade database; development database untouched.');}}
