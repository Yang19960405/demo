# 一次接入与日常发布

2026-12-01补充：[前后端独立发布](split-releases.md)。纯UI只更新静态网页；组件SHA分别验证。旧服务器首次启用需明确联合升级，不能静默降为全量。下方早期完整包流程继续用于联合发布。

2026-11-30。实现见[工程交接](../development/ci-delivery.md)，方案见[CI/CD](ci-cd-plan.md)。这里的命令已实现；真实接入是否完成只看[任务清单](../development/task-board.md)，不能把命令文档当上线证据。

## 日常只需一句话

首次接入完成后，用户说 **“打包发布”**。AI负责版本提交/推送、必要PR、检查与结果跟踪，最终在已同步master的干净工作区运行：

```bash
pnpm release
```

GitHub完成检查、构建/验包、签名后，服务器每五分钟主动HTTPS检查、备份更新并回传Deployment结果。命令只在该版本的可信健康回执到达后报告“已上线”；超时表示待确认。原生服务继续使用PM2，服务器不安装开发依赖、不运行Taro构建、不需要SSH或Git目录。

## 首次接入：AI先做

当前发布密钥已经用户手动保存，并通过GitHub实际签名校验。若集成仍不能管理Secrets，无需继续尝试写入相同密钥。可由AI显式调用同一工作流`checkSigning=true, release=false`验证；此模式仅在受信master读取Secret，不部署或生成业务成品。

1. 将代码和公钥提交到关联仓库，核验GitHub Actions实际运行。首次发布Secret名为 `LEDGER_RELEASE_KEY`，值为与仓库公钥匹配的Ed25519私钥。检查任务不能读取该Secret。
2. 凭已有仓库管理授权运行 `pnpm delivery:setup`：私钥只从被忽略的 `.cache/delivery-keys/release-private.pem` 经标准输入写入GitHub Secret，不进入命令参数、源码或日志。首次私钥若丢失/公钥不匹配则停止，不自动换掉服务器信任公钥。需要轮换时按单独配置变更处理。
3. 命令生成 `.cache/delivery/install-on-server.sh`，内容固定源码完整SHA与下载SHA256，只下载并执行这一版。该文件权限700，不含发布私钥或服务器令牌。AI将实际生成的文件交给服务器控制台使用，不能复制未替换的占位命令假装已接入。

云端首次配置需要 `api.github.com` HTTPS访问与GitHub管理授权；GitHub连接器能读仓库不代表命令行 `gh` 已取得相同网络能力。网络被平台拒绝时不能通过改URL绕过策略。

## 首次接入：服务器控制台一次执行

已提供[固定源码/摘要安装脚本](../../deploy/bootstrap/install.sh)和[限定Deployments权限的令牌说明](../../deploy/bootstrap/README.md)。脚本固定于已验证的4bc6144源码，保持同一公钥，不要求生产服务器编译或安装开发依赖。

目前没有可用SSH控制通道，因此这一步需要有root控制台的人运行一次已经生成、可核验的脚本。脚本会交互读取一个GitHub fine-grained token：仅限 `Yang19960405/demo`，**Deployments: read and write**；Metadata保留平台默认读取即可，不需要仓库内容写入。值使用不回显输入或服务器600权限文件，不能发到聊天。

安装器默认现有位置：

| 内容 | 路径/要求 |
| --- | --- |
| Node / MySQL / Nginx / PM2 | Node24、可用mysql/mysqldump、有效Nginx配置、唯一 `ledger-api` |
| 原API配置 | `/srv/store-ledger/.env`；自动读取真实端口与票据位置，快照到 `/etc/store-ledger/api.env` |
| Nginx站点 | `/etc/nginx/conf.d/store-ledger.conf`；保留原配置，仅给已识别 `/` 和 `/api/` 加维护门禁，保留ACME |
| H5入口 | `/var/www/h5`；首次把已有实目录保留为同级基线后改链接 |
| 业务附件 | 使用原API实际配置，例如 `/data/private-files`，不会搬进发布目录 |
| 原进程与配置备份 | `/etc/store-ledger/`，私有权限 |
| 成品与代理 | `/srv/store-ledger-releases/<发布ID>/`；代理 `/opt/store-ledger-delivery/current` |
| 发布状态与令牌 | `/var/lib/store-ledger-deploy/state.json`、`/etc/store-ledger/github.token`，权限600 |
| 加密备份与解密钥 | `/root/ledger-backups/`、`/etc/store-ledger/backup-keys/`，权限700；解密私钥另存独立安全位置 |

默认路径不符时，由AI先核对配置再生成固定参数入口；不要盲目覆盖现场。直接安装器参数可通过 `python3 scripts/delivery/install.py --help` 查看。

安装器验证数据库无未处理失败迁移、真实回执写入权限、签名公钥，先完成真实一致性加密备份，再修改Nginx/网页入口和systemd。已保存安装日志可恢复中断配置；重复安装已完成实例只恢复timer，不覆盖现有配置。

```bash
python3 /opt/store-ledger-delivery/current/agent.py status
python3 /opt/store-ledger-delivery/current/agent.py check
systemctl list-timers ledger-delivery.timer ledger-delivery-backup.timer
```

以上为AI或维护者诊断命令，使用者日常不需要操作。`check`只验包，不停止服务；没有正式签名Release时无可验包目标，不能据此声称首版接入验收。

## 备份、故障与后续

轮询为每五分钟（另加少量随机错峰）；备份为北京时间每日03:30及每次更新前；两者共用排他锁。当前每天备份存本机，未承诺15分钟RPO或异地容灾；异地副本需要真实存储目的地及授权，当前没有自动配置。不会擅自删除经营账/票据或历史备份；磁盘空间不足时停止发版并保留当前服务。

单份备份含一致数据库和私有附件，已有认证加密及**仅空目标**恢复。维护者使用 `python3 /opt/store-ledger-delivery/current/native_backup.py restore --config /root/ledger-restore.json`；JSON使用 `env_file` 指定新的空库配置，另填 `archive`、独立记录的 `expected_sha256`、`backup_private_key`、新 `files_root`，文件权限600。恢复工具 `scripts/delivery/native_backup.py` 的 `restore` 接收600权限配置文件，配置字段见其代码及隔离演练；不得把备份直接恢复到现用账库。迁移失败/不可判断兼容时保留维护，AI依据回执处理，不强行撤销DDL或覆盖新账。

当前IP网站使用HTTP，域名备案/正式HTTPS单独处理；GitHub下载、签名、Deployment回执使用HTTPS。首次目标机仍需实际验证附件重定向下载、引擎与libc/OpenSSL、可恢复备份，以及一条命令发布的准确生产回执。不得把本地演练或Release上传成功当现场完成。
