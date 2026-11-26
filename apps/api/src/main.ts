import { createApp } from './app.js';
import { loadConfig } from './config.js';

try {
  const config = loadConfig(process.env);
  const app = await createApp(config);
  await app.listen(config.port, config.host);
  console.info(`API started on ${config.host}:${config.port}`);
} catch {
  // Configuration and driver errors may contain credentials. Never dump the original error.
  console.error('API 启动失败，请检查环境配置和端口占用；详情见本地启动说明。');
  process.exitCode = 1;
}
