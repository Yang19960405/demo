import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, extname } from 'node:path';
const root = resolve(import.meta.dirname, '../dist');
const app = JSON.parse(readFileSync(resolve(root, 'app.json'), 'utf8'));
const seen = new Set();
function verify(target) {
  if (seen.has(target)) return; seen.add(target);
  for (const extension of ['.json', '.js', '.wxml', '.wxss']) if (!existsSync(target + extension)) throw new Error('Native component missing: ' + target + extension);
  const data = JSON.parse(readFileSync(target + '.json', 'utf8'));
  for (const value of Object.values(data.usingComponents ?? {})) verify(value.startsWith('/') ? resolve(root, value.slice(1)) : resolve(dirname(target), value));
}
for (const value of Object.values(app.usingComponents ?? {})) verify(resolve(root, value.replace(/^\//, '')));
function walk(directory) {
  for (const name of readdirSync(directory)) {
    const file = resolve(directory, name);
    if (statSync(file).isDirectory()) { walk(file); continue; }
    if (!['.js', '.wxs', '.wxss', '.wxml'].includes(extname(file))) continue;
    const content = readFileSync(file, 'utf8');
    for (const match of content.matchAll(/(?:require\(\s*|@import\s+|(?:src|module)\s*=\s*)['"]((?:\.\.?\/)[^'"]+)['"]/g)) {
      const target = resolve(dirname(file), match[1]);
      if (!['', '.js', '.wxs', '.wxss', '.wxml', '/index.js'].some(suffix => existsSync(target + suffix))) throw new Error('Native dependency missing: ' + target);
    }
  }
}
walk(resolve(root, 'vendor/vant'));
console.info(`Verified ${seen.size} native components and their relative runtime dependencies.`);
