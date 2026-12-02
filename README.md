# 多店铺经营账目系统

当前前端已切换为 **React + Vite Web**，小程序暂缓。启动 `pnpm install --frozen-lockfile` 后执行 `pnpm dev:web`；构建 `pnpm build:web`。后端仍为现有 NestJS/MySQL，开发时另起 API（默认 3000 端口）。旧目录名 `apps/miniapp` 及 `dist-h5` 保留供发布兼容；它们不表示仍使用 Taro。详情见 [Web 改版交接](docs/design/web-ezbookkeeping-20261202/README.md)。下方原双端说明为历史记录，当前方向以上述交接为准。

面向熟食档口和多店经营的记账系统，供店员记录、财务复核、老板和授权股东看汇总与明细。

当前已实现00工程、01身份本地代码、02门店权限、03自有主题、04配置、05单据复核、06采购库存、07销售、08费用工资、10收付款结算、11日月结更正，以及[12概览报表](docs/development/iter12-reports.md)、[13导出与追溯](docs/development/iter13-exports-trace.md)。235项功能/运维检查及类型/API/微信/H5构建通过；[14部署与恢复交接](docs/development/iter14-release.md)已交付。用户已明确总使用者约10位，按小团队简化方案；旧百万数据/50并发不再是首版门槛。10人日常专项检查、真实微信/手机、生产配置与门店试点仍待验收；09暂缓，14完整DONE保留。[任务清单](docs/development/task-board.md)为唯一进度入口，当前11/15轮DONE。

技术：Node.js 24、pnpm 11.25.0、NestJS 12.6.0、Taro 4.3.3、React 18.3.1、TypeScript 6.0.3、MySQL 8.4。当前环境已用同版本官方源码编译引擎打通 Prisma Client 与身份迁移；下载域仍受限，[构建证据](docs/architecture/validation/iter01/engine-provenance.md)。

新增Web账号密码登录：无需微信配置，负责人开户后成员可在同一H5登录，保留已有门店/角色权限。[开户与部署步骤](docs/deployment/web-password.md) · [验证交接](docs/development/web-password.md)。原Sites地址仍是未连接后端的静态预览，不是正式业务入口。

CI/CD已完成[真实发布验收](docs/deployment/first-release-20261130.md)：`pnpm release`已跑通检查、成品签名、服务器备份/更新与准确版本回执；同版本重试不重复部署。[账本入口](http://123.56.156.229)。日常对AI说“打包发布”即可；普通push/build不自动上线。异地备份/备份私钥独立保管与域名HTTPS仍单列，见[任务清单](docs/development/task-board.md)。

## 本地启动

先安装 Node.js 24、pnpm 11.25.0 和带 Compose v2 的 Docker。

```sh
pnpm install --frozen-lockfile
pnpm setup:local
pnpm db:up
pnpm db:check
pnpm db:generate
pnpm db:migrate
pnpm dev:api
```

`setup:local` 在本机生成随机开发密码并写入被 Git 忽略的 `.env`（已有文件会保留）。默认 API 为 `127.0.0.1:3000`、MySQL 为 `127.0.0.1:3306`。端口冲突时在 `.env` 调整端口；MySQL 端口需同时更新 `MYSQL_PORT` 和 `DATABASE_URL`。使用已有 MySQL 时按 [.env.example](.env.example) 配置即可，不必创建 Compose 数据库。

另开终端启动浏览器预览（复用同一份 Taro 页面）：

```sh
pnpm dev:h5
```

在运行该服务的电脑上访问 `http://localhost:5173/`。H5 开发服务监听 `0.0.0.0:5173`，默认同源代理 `/api` 到 `127.0.0.1:3000`；点击“检查服务连接”会请求真实后端。云端运行时，需通过环境提供的 HTTP 预览入口访问该端口；你电脑上的 localhost 指向你电脑，不能作为云端已开放的链接。已另行发布本人私有的[H5静态预览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site)；访问和后端限制见[预览交接](docs/deployment/web-preview.md)。

需要改端口时设置 `H5_PORT`，改后端代理目标时设置 `H5_API_PROXY_TARGET`，例如在终端设置后再执行 dev:h5。H5 默认无需配置绝对 API 地址；这两个选项是开发服务配置，不向页面注入凭证。

微信小程序使用另一条命令：

```sh
pnpm dev:miniapp
```

微信开发者工具导入 **apps/miniapp**（其 `miniprogramRoot` 是 `dist/`）。已配置用户提供的 AppID `wx7ea90fa74b4b01c8`，也可直接导入[03—06微信编译包](/workspace/shared/store-ledger-iter06-wechat-preview.zip)，步骤见[真机预览说明](docs/development/wechat-preview.md)。小程序默认页面为“登录与加入门店”，真实微信登录仍在小程序中使用；H5默认“登录账本”，可使用账号密码，先按Web部署说明初始化或绑定负责人。基础验证页保留在/#/pages/foundation/index；没有硬编码营业额或假登录。开发者工具本地联调可临时关闭合法域名校验，提交前应开启并配置真实 HTTPS 合法域名。真机无法访问电脑的 `127.0.0.1`；将 `TARO_APP_API_BASE_URL` 设置为可达的 API 地址后重建，正式环境必须 HTTPS。微信真机尚未验收。

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `pnpm check` | 类型检查、API/基础/客户端自动测试、API/微信/H5构建 |
| `pnpm test:db` | 使用本机 `.env` 做真实数据库 HTTP 就绪/凭证失败测试；需数据库已启动 |
| `pnpm dev:h5` / `pnpm build:h5` | H5 开发预览 / 产物构建（apps/miniapp/dist-h5） |
| `pnpm test:h5` | 23项浏览器检查，权限场景使用明确的接口测试样例；基础健康检查连真实API，需H5和API已启动 |
| `pnpm test:password` / `pnpm test:password:ui` | 真实隔离MySQL账号密码与auth/access回归 / 完整真实H5流程，后者先启动H5 |
| `pnpm test:password:upgrade` | 11→12带历史财务、微信身份、权限和会话升级及受控CLI绑定 |
| `pnpm test:access` | 随机隔离MySQL中的13项权限与10项登录回归，含带01数据升级迁移检查 |
| `pnpm test:access:browser` | 上述23项加真实Taro→NestJS→MySQL操作流程；先启动H5，微信交换仅在测试DI中替代 |
| `pnpm test:documents` | 单据/复核/私有票据及身份/配置的隔离MySQL验证 |
| `pnpm test:inventory:browser` | 49项隔离MySQL/真实前后端检查；先启动H5 |
| `pnpm build` | 共享包 → API → 微信小程序 → H5 |
| `pnpm release` | 明确发布已同步master的版本，等待可信服务器回执；首次接入后使用 |
| `pnpm delivery:setup` | AI首次配置签名Secret并生成固定SHA/摘要的服务器接入脚本 |
| `pnpm delivery:ci` | 执行完整隔离CI，需本地Docker/MySQL与浏览器 |
| `pnpm test:delivery` | 交付协议与命令测试；真实PM2演练需候选包参数 |
| `pnpm db:stop` | 停止本地数据库，保留数据卷 |
| `pnpm db:validate` / `pnpm db:generate` | 真实Prisma工具入口；当前环境已通过，受限机器需配置验证后的引擎 |

修改共享包后执行 `pnpm build:packages`；修改主题后再执行 `pnpm --filter @store-ledger/miniapp theme:generate` 或重启小程序构建，不能手改生成的样式文件。

## 项目结构

```text
apps/api/                 NestJS API、配置、健康检查、HTTP 错误处理
apps/miniapp/             Taro React 微信小程序与平台主题适配
packages/contracts/      无框架 API 契约
packages/design-tokens/  颜色、字号和 390 设计基准量尺
packages/theme/          项目语义主题；与 UI 库解耦
database/                Prisma 配置对应的 schema、后续迁移与种子位置
deploy/docker/           仅本地开发 MySQL Compose
tests/                   工程基础测试与后续业务集成测试
docs/                    原始需求、UI、技术方案、任务进度和验证证据
```

[文档导航](docs/README.md) · [整体架构](docs/architecture/overall-architecture.md) · [完整 UI 稿](docs/design/ui-v1/README.md) · [目录与依赖边界](docs/architecture/repository-structure.md) · [Agent 约定](AGENTS.md)

既有 `One/`、`.metadata/` 和 Git 历史保持原样，不参与 pnpm workspace。主应用仓库未提交或推送；仅H5静态构建产物在独立托管仓库提交并发布为本人私有预览。


H5 浏览器检查使用 Playwright Chromium。普通开发机先运行 `pnpm exec playwright install chromium`；已有系统 Chromium 的机器可设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`。云端本次使用 `/usr/bin/chromium` 完成检查，报告见[H5验证记录](docs/architecture/validation/h5/report.md)。H5当前默认显示01登录页；真实微信/原生组件/真机体验仍待配置和验收。


01检查：`pnpm test:auth` 使用正在运行的开发MySQL创建随机隔离库/账号，迁移并执行10项集成测试后清理，另含CLI初始化烟测；不会清空开发库。`pnpm test:client`验证6项无框架客户端会话竞态。真实微信配置与受控初始化命令见[01交接](docs/development/iter01-auth.md)。

## 采购与私有票据运行说明

默认从“选择门店→采购、领用与记录”进入。组织需真实授权身份；本地测试只在测试DI替代微信，不新增开发假登录。首次期初由负责人核对，采购填写实收数量，付款只记录真实已付，不发起转账。

PNG/JPEG/PDF票据仅保存在私有目录，FILE_STORAGE_ROOT为空使用API工作目录.cache/private-files；正式部署设持久化绝对私有目录，并同时备份数据库和票据，多实例需共享存储。上传文件不在静态H5或源码包中。全部生产部署与真实微信验收按14继续。


当前交互修订：[易用性前后审查与真实验证](docs/design/usability-20261124/README.md)。本人私有页面总览：https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/usability/index.html （实际代码截图；静态托管尚未连接生产后端）。


最新ITER-10：[收付款、核销与超市结算交接](docs/development/iter10-settlements.md)，代码与本地验证已完成，当前进度8/15轮，09首版暂缓，下一轮11未启动。本人私有实际页面总览：https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter10/index.html 。147项独立检查和带数据迁移通过，真实微信/手机仍待验收；静态预览不连接生产后端。
