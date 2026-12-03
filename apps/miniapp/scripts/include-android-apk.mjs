// Build-time staging only: published downloads are served by the existing web server.
import {createHash, randomUUID} from 'node:crypto';
import {readFile, mkdir, writeFile, rename, rm} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export function validateRelease(value) {
  if (!value || !/^[0-9]+\.[0-9]+\.[0-9]+-internal$/.test(value.versionName)
    || !Number.isSafeInteger(value.versionCode) || value.versionCode < 1
    || !/^store-ledger-[a-zA-Z0-9._-]+\.apk$/.test(value.fileName)
    || !Number.isSafeInteger(value.bytes) || value.bytes < 4 || value.bytes > 32 * 1024 * 1024
    || !/^[a-f0-9]{64}$/.test(value.sha256)
    || !Array.isArray(value.sources) || value.sources.length < 1 || value.sources.length > 3) throw Error('安卓下载清单无效');
  for (const source of value.sources) {
    const url = new URL(source);
    if (url.username || url.password || url.hash || url.search || url.port
      || !(url.origin === 'http://123.56.156.229' && url.pathname.startsWith('/downloads/')
        || url.origin === 'https://files.catbox.moe' && /^\/[a-zA-Z0-9]+\.apk$/.test(url.pathname))) throw Error('安卓下载来源不可信');
  }
  return value;
}

export function verifyApk(bytes, release) {
  if (bytes.length !== release.bytes || bytes[0] !== 0x50 || bytes[1] !== 0x4b
    || createHash('sha256').update(bytes).digest('hex') !== release.sha256) throw Error('APK大小或SHA256不符合已验证安装包');
  return bytes;
}

export async function includeApk({release, outputDirectory, localFile, fetcher = fetch, delay = ms => new Promise(r => setTimeout(r, ms))}) {
  validateRelease(release);
  let apk;
  if (localFile) apk = verifyApk(await readFile(localFile), release);
  else for (const source of release.sources) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetcher(source, {redirect: 'error', signal: AbortSignal.timeout(60000)});
        if (!response.ok) throw Error('附件响应失败');
        const size = response.headers.get('content-length');
        if (size && Number(size) !== release.bytes) { await response.body?.cancel(); break; }
        const chunks = []; let total = 0;
        for await (const chunk of response.body) {
          total += chunk.length;
          if (total > release.bytes) throw Error('附件超过大小上限');
          chunks.push(chunk);
        }
        apk = verifyApk(Buffer.concat(chunks), release); break;
      } catch {
        if (attempt === 0) await delay(500);
      }
    }
    if (apk) break;
  }
  if (!apk) throw Error('无法取得校验通过的安卓包，已停止网页打包，未发布缺失或损坏文件');
  const directory = resolve(outputDirectory, 'downloads');
  await mkdir(directory, {recursive: true});
  const temporary = resolve(directory, '.apk-' + randomUUID());
  try { await writeFile(temporary, apk, {mode: 0o644}); await rename(temporary, resolve(directory, release.fileName)); }
  finally { await rm(temporary, {force: true}); }
  const publicRelease = {versionName: release.versionName, versionCode: release.versionCode, bytes: release.bytes, sha256: release.sha256, url: '/downloads/' + release.fileName};
  await writeFile(resolve(directory, 'latest.json'), JSON.stringify(publicRelease, null, 2) + '\n', {mode: 0o644});
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" type="image/png" href="/brand/favicon-32.png"><title>多店账本 · 安卓下载</title><style>*{box-sizing:border-box}body{margin:0;background:#fdfbf7;color:#1d1d1f;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;font-size:1rem;line-height:1.6}main{max-width:30rem;margin:10vh auto;padding:1.5rem}img{display:block;width:5.5rem;height:5.5rem;border-radius:1.4rem;margin:0 0 1.2rem}h1{font-size:1.8rem;line-height:1.3;margin:0 0 .5rem}p{color:#746c65}a{display:block;margin:2rem 0 1.5rem;padding:1rem;text-align:center;background:#c84309;border-radius:1rem;color:white;text-decoration:none;font-weight:600}small{font-size:.875rem;color:#746c65}</style></head><body><main><img src="/brand/app-icon.png" width="88" height="88" alt="多店账本图标"><h1>多店账本</h1><p>安卓测试版 ${release.versionName.replace('-internal','')} · 约 ${(release.bytes/1024/1024).toFixed(1)} MB</p><a href="./${release.fileName}" download>下载安装包</a><p>安装后使用原账号登录，可覆盖旧测试版。</p><small>微信中下载受限时，请使用右上角菜单在手机浏览器中打开。</small></main></body></html>`;
  await writeFile(resolve(directory, 'index.html'), html, {mode: 0o644});
  return publicRelease;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const release = JSON.parse(await readFile(resolve(app, 'android-release.json'), 'utf8'));
    const previous = JSON.parse(await readFile(resolve(app, 'android-release.previous.json'), 'utf8'));
    await includeApk({release: previous, outputDirectory: resolve(app, 'dist-h5')});
    const result = await includeApk({release, outputDirectory: resolve(app, 'dist-h5'), localFile: process.env.ANDROID_APK_FILE});
    console.log(`已纳入同站安卓下载：${result.url}（${result.bytes}字节，SHA256已核对）`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
