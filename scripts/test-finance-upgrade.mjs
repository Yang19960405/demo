import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
if(existsSync('.env'))loadEnvFile('.env');
const name='iter10_upgrade_'+randomBytes(6).toString('hex'),container=process.env.AUTH_TEST_MYSQL_CONTAINER||'store-ledger-dev-mysql-1';
if(!/^iter10_upgrade_[a-f0-9]{12}$/.test(name))throw Error('Isolated upgrade database required');
function sql(input){const r=spawnSync('docker',['exec','-i',container,'sh','-c','MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --batch --skip-column-names'],{input,encoding:'utf8'});if(r.status!==0)throw Error('Isolated finance upgrade SQL failed; raw output withheld');return r.stdout.trim();}
let created=false;
try{
 sql('CREATE DATABASE `'+name+'` CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;');created=true;
 const directory='database/migrations/',folders=readdirSync(directory).filter(n=>existsSync(directory+n+'/migration.sql')).sort().slice(0,8);assert.equal(folders.length,8);
 const before=folders.slice(0,7).map(n=>readFileSync(directory+n+'/migration.sql','utf8')).join('\n');sql('USE `'+name+'`;\n'+before);
 const org=randomUUID(),store=randomUUID(),user=randomUUID(),account=randomUUID(),supplier=randomUUID(),purchase=randomUUID(),expense=randomUUID(),payable=randomUUID(),payment=randomUUID(),expensePayment=randomUUID();
 sql(`USE \`${name}\`;
 INSERT INTO organizations(id,name) VALUES('${org}','升级测试组织');
 INSERT INTO stores(id,org_id,name) VALUES('${store}','${org}','升级测试店');
 INSERT INTO users(id) VALUES('${user}');
 INSERT INTO funds_accounts(id,org_id,store_id,name,request_id,request_digest) VALUES('${account}','${org}','${store}','升级前现金','${randomUUID()}',REPEAT('a',64));
 INSERT INTO suppliers(id,org_id,name,contact_name,phone,note,creation_key,request_digest) VALUES('${supplier}','${org}','测试供应商','','','','${randomUUID()}',REPEAT('b',64));
 INSERT INTO documents(id,org_id,store_id,author_user_id,type,status,business_date,total,payload) VALUES('${purchase}','${org}','${store}','${user}','PURCHASE','POSTED','2026-11-01',100,JSON_OBJECT()),('${expense}','${org}','${store}','${user}','PAYROLL','POSTED','2026-11-01',10,JSON_OBJECT());
 INSERT INTO payables(id,org_id,store_id,document_id,supplier_id,original_amount,balance) VALUES('${payable}','${org}','${store}','${purchase}','${supplier}',100,80);
 INSERT INTO payments(id,org_id,store_id,payable_id,account_id,amount,business_date,request_id,request_digest,note) VALUES('${payment}','${org}','${store}','${payable}','${account}',20,'2026-11-01','${randomUUID()}',REPEAT('c',64),'原货款');
 INSERT INTO expense_balances(document_id,org_id,store_id,amount,paid,balance) VALUES('${expense}','${org}','${store}',10,5,5);
 INSERT INTO expense_payments(id,org_id,store_id,document_id,account_id,amount,business_date,note,request_id,request_digest) VALUES('${expensePayment}','${org}','${store}','${expense}','${account}',5,'2026-11-01','原费用付款','${randomUUID()}',REPEAT('d',64));`);
 sql('USE `'+name+'`;\n'+readFileSync(directory+folders[7]+'/migration.sql','utf8'));
 const result=sql(`USE \`${name}\`;SELECT CONCAT(account_name,':',amount) FROM payments WHERE id='${payment}'; SELECT CONCAT(account_name,':',amount) FROM expense_payments WHERE id='${expensePayment}';SELECT balance FROM payables WHERE id='${payable}';SELECT balance FROM expense_balances WHERE document_id='${expense}';SELECT COUNT(*) FROM account_openings;SELECT COUNT(*) FROM market_settlements;`);
 assert.equal(result,'升级前现金:20.00\n升级前现金:5.00\n80.00\n5.00\n0\n0');
 console.info('PASS: populated 7→8 migration preserves purchase/wage payments and liabilities; snapshots known account names; creates no opening or market financial facts.');
}finally{if(created){sql('DROP DATABASE `'+name+'`;');console.info('Removed isolated finance-upgrade database; development database untouched.');}}
