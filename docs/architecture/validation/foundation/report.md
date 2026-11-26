# ITER-00 正式工程基础验证

日期：2026年11月23日。环境：Node24.19.0、pnpm11.25.0、Docker28.4.0 / Compose2.40.3、MySQL8.4.13。正式工作区锁定 Nest12.6.0、Taro4.3.3、React18.3.1、TS6.0.3，Prisma CLI/adapter7.10.1。范围与启动见[00编码交接](../../../development/iter00-foundation.md)。

| 检查 | 实际结果 | 证据 |
| --- | --- | --- |
| pnpm install --frozen-lockfile | 通过，单锁文件、6个工作区；安装脚本策略已显式配置 | [安装日志](frozen-install.log) |
| pnpm check | 通过：类型检查、4个自动测试、共享包/API/微信编译 | [完整检查日志](workspace-check.log) |
| HTTP/config | 缺失/无效配置拒绝；请求号与响应头一致；404、坏JSON400、请求过大413、依赖503；存活不受数据库失败影响；关闭正常 | 同上API测试 |
| 主题/单位 | 平台无关依赖边界；54→103.84615rpx、16→30.76923rpx；CSS变量和原生导航由同一主题生成 | 同上主题测试和产物检查 |
| 临时真实MySQL HTTP | 1个集成测试通过：正常凭证ready200、错误凭证ready503；live保持200，响应不泄露凭证 | [集成日志](mysql-http-integration.log) |
| 数据库工具 | 官方Prisma MariaDB adapter实连SELECT 1通过 | [工具日志](database-command.log) |
| 编译入口 | Node直接运行apps/api/dist/main.js；真实ready200，SIGTERM在限定时间内关闭 | [入口日志](compiled-main.log) |
| 微信产物 | app配置、foundation页js/json/wxml/wxss齐全，白底黑字/橙色变量和rpx输出核对通过 | [结构化结果](results.json) |
| 清理 | 仅本次独立Compose project的容器/网络/卷已删除，一次性配置删除；未写用户根.env | 同上 |
| Prisma CLI validate | **未通过：官方schema-engine校验和下载403**，未忽略校验、未使用假引擎 | [阻塞原始日志](prisma-cli.log) |

MySQL通过仓库compose.dev.yml启动，使用独立测试project和临时随机凭证；集成测试执行 `node --test tests/integration/database.test.mjs`，只通过进程环境注入一次性DATABASE_URL。本地复现用 `pnpm setup:local && pnpm db:up && pnpm test:db`。凭证不写入证据或日志。

原隔离探针报告仍保留在[iter00-report.md](../iter00-report.md)；本目录记录新增正式源码验收，不覆盖历史结果。[结构化数据库结果](database-results.json)将CLI阻塞与adapter通过分开列出。

Prisma Client生成/业务迁移未执行；未做微信开发者工具或真机操作、截图视觉比对、业务T01—T40、性能或部署验收。00完成只表示本次工程基础范围完成，AR-01仍必须在01业务schema前解决。没有业务表、账目变更或生产服务需要回滚；本地停止保留数据卷，禁止将删除真实开发卷当普通回滚步骤。
