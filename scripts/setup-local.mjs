import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const password = randomBytes(24).toString('hex');
const rootPassword = randomBytes(24).toString('hex');
const content = [
  '# Local development only. Generated credentials: never commit this file.',
  'NODE_ENV=development', 'HOST=127.0.0.1', 'PORT=3000', 'MYSQL_PORT=3306',
  'MYSQL_DATABASE=store_ledger', 'MYSQL_USER=store_ledger',
  `MYSQL_PASSWORD=${password}`, `MYSQL_ROOT_PASSWORD=${rootPassword}`,
  `DATABASE_URL=mysql://store_ledger:${password}@127.0.0.1:3306/store_ledger`, '',
].join('\n');
try {
  await writeFile(new URL('../.env', import.meta.url), content, { flag: 'wx', mode: 0o600 });
  console.info('已创建本地 .env，随机密码仅保存在该忽略文件中。下一步：pnpm db:up');
} catch (error) {
  if (error.code === 'EEXIST') {
    console.info('.env 已存在，已保留原配置。');
  } else {
    console.error('无法创建本地 .env，请检查文件权限。');
    process.exitCode = 1;
  }
}
