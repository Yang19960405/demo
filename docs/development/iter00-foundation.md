# ITER-00 工程基础编码与交接

2026年11月23日。用户在整体架构交付后明确要求“开始00出码吧”。本次将 00 扩展为正式工程基础实现；原隔离探针证据保留。实施进度只看[任务清单](task-board.md)，不将基础入口当作业务功能完成。

## 范围与实现

| 层 | 已写入正式工作区的内容 | 边界 |
| --- | --- | --- |
| workspace | 单锁文件、锁定依赖、共享 TypeScript 严格配置、分包构建、安装脚本显式策略 | 不增加 Turbo、Web 管理端或其他包管理器 |
| API | NestJS/Express、ESM、启动前配置检查、请求号、统一错误、JSON 256kb 限额、关闭钩子 | 只开放两个健康端点，经营数据端点未开放 |
| 数据库 | MySQL 8.4 固定镜像摘要、持久开发卷、健康检查、随机本地配置生成、官方 adapter SELECT 1 | 没有业务表、seed、迁移或生成 Prisma Client |
| contracts | API 前缀、success/error envelope、基础错误码和健康响应判断 | 无 ORM、Nest、React 依赖；不暴露数据库内部类型 |
| theme | design-tokens → defaultTheme → CSS 变量/导航/Taro 尺寸配置生成 | 最小主题基础先落地；完整组件状态和第三方库主题接入在 ITER-03 |
| 小程序 | Taro React 入口、真实 API 连接检查、加载/失败/重试/成功状态、防重复点击 | 仅工程验证页；99张业务设计稿不等于已实现 |

API 不依赖页面，packages 不依赖 apps；theme 只依赖 design-tokens。服务端无跨应用源码导入。共享包导出真实 `dist` 类型和 ESM 入口；根命令先构建依赖包再构建应用。小程序工具配置采用 CommonJS（Taro 的 config/index.js 约定），页面源码仍使用 TypeScript/React 模块。

## 已实现接口

| 方法与路径 | 成功 | 失败/用途 |
| --- | --- | --- |
| GET /api/v1/health/live | 200，`data.status=ok` | 进程存活，不因数据库暂时不可用而重启进程 |
| GET /api/v1/health/ready | 200，`data.status=ready` | 真正执行数据库 SELECT 1；不可用返回 503 / DEPENDENCY_UNAVAILABLE |

两者仅提供基础探针，无登录要求，不包含版本、数据库地址或经营数据。成功带 `meta.requestId`；响应头 `X-Request-Id` 与其一致。服务端生成请求号，不信任调用者传入的任意 ID；配置 `no-store` 和 `nosniff`。

未知路由 404/RESOURCE_NOT_FOUND；坏 JSON 400/INPUT_VALIDATION_FAILED；超过请求限额 413/REQUEST_TOO_LARGE；未知内部异常统一 500/INTERNAL_ERROR。错误中不回显 SQL、凭证、输入内容和堆栈。接入登录后再补具体认证/权限错误与请求校验，不能用此轮的有限错误映射充当完整业务门禁。

## 环境与启动

完整步骤见[根 README](../../README.md)。`pnpm setup:local` 创建 0600 的 `.env`，密码使用 cryptographic random bytes；不打印内容，不覆盖已有文件。模板只保留空密码说明。开发 Compose 仅向 127.0.0.1 绑定 MySQL，不用于生产部署。

| 配置 | 读取方 | 说明 |
| --- | --- | --- |
| NODE_ENV / HOST / PORT | API | 环境枚举、监听地址和整数端口，默认 development/127.0.0.1/3000 |
| DATABASE_URL | API、Prisma 工具 | 必需 mysql URL，含用户名/密码/库名；特殊字符 URL 编码；00 不支持 URL 查询选项 |
| MYSQL_PORT / MYSQL_DATABASE / MYSQL_USER / MYSQL_PASSWORD / MYSQL_ROOT_PASSWORD | Compose | 与 DATABASE_URL 对齐；更换密码不会自动重设已有数据卷的用户 |
| TARO_APP_API_BASE_URL | 小程序构建 | 无秘密；默认本机 3000。通过终端环境变量传入后重建，不声称复制 .env.example 会被自动加载 |

API 开发命令从根 `.env` 读取；编译后 `apps/api/dist/main.js` 由运行环境注入变量。启动缺失配置时退出，不采用测试数据库回退值。当前配置和 Compose 面向开发，生产 TLS、网关、备份、监控及凭证托管在后续部署轮实现。

pnpm workspace 的 `allowBuilds` 显式允许已安装的 esbuild/SWC/Taro/parcel native 检查；core-js 安装通知禁用，Prisma 安装时的 native engine 下载明确禁用，CLI validate/generate 仍真实执行并报告 403。该设置不关闭下载校验，不伪造引擎或生成产物。新的安装脚本必须显式判断，不能全局信任所有依赖脚本。

## 主题和单位

运行真值在 `packages/design-tokens/src/index.ts` 和 `packages/theme/src/index.ts`；UI V1 JSON 留作版本化设计快照。页面只引用语义变量，普通字色苹果黑、主背景白、主操作橙；没有蓝绿默认皮肤。

`apps/miniapp/scripts/generate-theme.mjs` 生成：

- `src/styles/theme/generated.scss`：以 page 为作用域，390 逻辑量尺转换一次为 rpx。
- `src/styles/theme/navigation.ts`：原生导航和背景的主题映射。
- `config/theme.generated.json`：Taro designWidth/deviceRatio，从同一设计基准生成。

这些文件被 Git 忽略，由 build/dev/typecheck 自动生成，不能手动维护副本。54设计单位→103.84615rpx，16→30.76923rpx；生成值不再按 px 换算。Taro 剩余源码 px 由同一基准转换，1px 细线通过 onePxTransform:false 保留。第三方 UI 库尚未安装；后续接入要验证自身 rpx 不重复缩放。

## 验证与限制

[正式工作区验证报告](../architecture/validation/foundation/report.md)记录当前命令、结果和范围；原架构探针在相邻的 iter00-report.md 中保留。

工程验收覆盖可复现安装、类型、HTTP 错误/JSON/请求号/服务关闭、主题单位和微信编译，以及临时 MySQL 真正联通与错误凭证。业务用例 T01—T40、微信开发者工具/真机、性能、生产部署均未执行。不提供未经截图/真机验证的视觉一致性承诺。

Prisma CLI 7.10.1 官方 native schema-engine 下载仍为 HTTP 403，AR-01 未解决；validate 失败，生成 Client/迁移未通过。00 没有业务 schema，adapter 连通只证明数据库基础，不可冒充完整 ORM 链路。ITER-01 业务建模前必须解决，不能跳过校验、改用假文件或先勾登录业务完成。

## 交接与回滚

本次没有业务 DDL 或经营数据变更。`pnpm db:stop` 停服务并保留开发卷；不要为回滚源码随意删除已有卷。临时验收使用独立 Compose project，结束只清理该 project 的容器、网络、测试卷和一次性配置。恢复源码时保留用户 `.env`、既有 One/.metadata 和原 Git 历史；生成 dist/theme 文件可由锁定依赖重建。

ITER-01 从登录技术工作页细化身份模型、首位管理员受控初始化、邀请和可撤销会话；补完整 Prisma Client/迁移链路与微信配置验证，再实现登录。ITER-03 继续公共组件库选型和真机交互，不重复维护另一套主题真值。


## 00补充：同源码H5开发预览

用户明确提出Taro多端、先Web显示，现已添加dev:h5/build:h5。apps/miniapp/config/index.js按TARO_ENV选择dist或dist-h5；H5监听0.0.0.0:5173，通过/api开发代理连接现有NestJS。未另建Web管理端，也未开放CORS通配。

theme生成器同时生成generated.scss（page/rpx）和generated.h5.scss（:root/rem），styles/theme/index.ts按编译平台选择；原生导航保持微信映射。H5 rem基于浏览器默认16字阶，html font-size:100%覆盖Taro动态根缩放，支持用户浏览器字体设置。平台按钮在H5使用原生button，微信使用Taro Button；禁用样式由明确状态类控制，避免H5 false属性触发错误皮肤。

pnpm build/check已包含H5构建；pnpm test:h5需要真实服务运行并准备Chromium。源码、锁文件、启动文档、测试和验证证据已更新；[H5报告](../architecture/validation/h5/report.md)记录真实浏览器与平台边界。没有修改业务schema、迁移、权限或登录范围，Prisma AR-01仍未解决。
