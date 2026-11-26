import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const directory = fileURLToPath(new URL('../apps/api/', import.meta.url));
const envFile = new URL('../.env', import.meta.url);
const args = [...(existsSync(envFile) ? [`--env-file=${fileURLToPath(envFile)}`] : []), 'node_modules/prisma/build/index.js', 'generate', '--config', 'prisma.config.ts'];
const result = spawnSync(process.execPath, args, { cwd: directory, stdio: 'inherit' });
process.exitCode = result.status ?? 1;
