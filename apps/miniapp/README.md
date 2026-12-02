# 多店账本 Web 前端

当前为 React 18 + Vite 7 的移动优先 Web 应用，小程序暂缓。`apps/miniapp` 和 `@store-ledger/miniapp` 是为兼容现有发布与测试保留的旧名称，当前构建不依赖 Taro、Webpack 或 Vant Weapp。

从仓库根目录运行：

```sh
pnpm install --frozen-lockfile
pnpm dev:web
# 生产构建
pnpm build:web
```

开发默认监听 5173，API 另行启动在 3000。开发代理可用 `WEB_API_PROXY` 调整；生产默认同源 `/api/v1`，可选 `VITE_API_BASE_URL` 为编译时变量，不要写密钥。最终静态产物仍为 `dist-h5`，保留原 hash 地址及 Nginx 部署路径。

`src/main.tsx` 自动按页面拆包；`src/platform` 使用原生 HTML、浏览器导航与 HTTP；`src/services` 仍消费原 NestJS 接口。主题入口为 `src/styles/theme/web.ts`，基于共享 theme 包生成语义变量。会话、草稿格式、金额服务端计算、审核及角色权限不变。

源码对照、页面规则、截图及验证限制见 [本轮交接](../../docs/design/web-ezbookkeeping-20261202/README.md)。旧小程序实现可从 Git 基线 `746cbae` 查阅；不把暂缓状态标成已验收。
