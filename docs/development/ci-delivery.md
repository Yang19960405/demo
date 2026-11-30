# CI/CD 实现交接

2026-11-30。对应需求 OPS-DELIVERY；使用者约10位，沿用原生 Nginx、PM2 `ledger-api`、本机 MySQL。实现代码与隔离验证已交付，真实服务器首次接入及生产全链验收仍以[任务清单](task-board.md)为准。

## 使用约定

用户日常说“打包发布”，AI检查本任务改动，提交并推送，按现有规则处理PR/合并，固定最终 master SHA 后执行 `pnpm release`。命令检查工作区和远端准确SHA，触发交付工作流，等待该次发布的服务器回执。普通 push、PR、`pnpm build`、定时检查均不发布生产。

命令不会偷偷提交整个工作区，也不会绕过分支保护。AI负责处理已有授权内的版本准备；用户不必逐次选版本、点发布、重启或贴日志。

## 文件与职责

| 位置 | 实际实现 |
| --- | --- |
| `.github/workflows/verify.yml` | 一份 Delivery 工作流；只读检查与写权限发布分开；准确提交的 master 成品复用；固定 `CI / required` 门禁 |
| `scripts/delivery/ci.mjs` | 基础构建、累计真实MySQL/页面、密码专项、五组带数据升级及交付协议测试 |
| `prepare-workflow.py`、`prepare-engine.mjs` | 可信事件/SHA/成品来源检查，匹配 Prisma 引擎版本 |
| `pack.py`、`production-closure.mjs`、`smoke.mjs` | 可携带API/生产依赖、同源H5、独立迁移工具/引擎；规范包内链接、裁剪构建依赖、验证成品真实登录 |
| `publish.py`、`common.py` | 摘要、清单、Ed25519签名、draft附件完整后公开、关联Deployment；公开前先写queued，避免覆盖服务器快速回执 |
| `release.mjs` | 唯一发布入口；精确匹配环境/发布ID/SHA/健康回执后才返回成功 |
| `github.py` | 固定仓库HTTPS接口、限长下载；下载重定向不携带服务器令牌 |
| `agent.py` | 排他锁、签名/资源/配置/迁移预检、维护、备份、迁移、PM2/网页切换、API与Nginx版本检查、恢复及持久回执 |
| `native_backup.py` | 复用既有认证加密/一致性备份和空目标恢复，适配本机 mysql/mysqldump 私有 defaults-file |
| `install.py`、`setup.mjs` | 首次授权与固定版本安装脚本；保留旧配置/进程/网页，验证回执写权限，实际初始备份，安装中断恢复和两个systemd timer |
| `tests/delivery/` | 签名/解包/失败/回执/安装恢复/发布命令测试，以及真实PM2、Nginx、MySQL与恢复演练 |

新增公开只读接口 `/api/v1/health/version`，返回构建SHA；无构建标识时为null，不暴露配置或密钥。`BuildVersionStatus`共享契约与维护期间访问测试同步增加；没有业务表或迁移变更。

## 不重复执行与失败边界

服务器按序号、前置SHA与签名识别新版本；本地状态在锁内重读，记录各阶段和未送达回执。重复发布命令接续同一部署，重复轮询不重复备份或迁移；失败版本不自动每五分钟停机重试。下载只检查模式清理临时目录，可以重复检查后再应用。

迁移历史逐条校验，已应用迁移不可改写/缺失。首版自动恢复应用仅允许迁移清单完全一致，或在迁移前已失败；部分DDL/未知兼容性保留维护，不能用旧数据库覆盖新账。恢复旧版后同时检查本机API与已接管Nginx；进程中断按持久阶段恢复或停住维护。

最近三份已成功版本自动清理；当前/上一版额外保护，原基线和未知目录不清理。数据库、票据、导出及备份不放版本目录。备份尚未配置独立异地副本，也未擅自按天数删除。

## 验证与剩余条件

实际结果和环境边界见[验证报告](../architecture/validation/ci-delivery/report.md)。本地候选包含尚未提交改动时，仅用于隔离验证；不能把其旧HEAD标识当可发布成品。GitHub工作流会从准确、干净提交重新构建。

真实GitHub Secret、服务器窄权限回执令牌、首次root安装、目标机实际附件下载/引擎兼容及首个生产回执均必须真实核验；本地通过不能替代它们。[一次接入说明](../deployment/ci-delivery.md)给出具体步骤。
