# 单实例部署与恢复操作手册

首版按约10位使用者执行单机部署，保留现有工具供维护人员使用，店员无需接触这些配置。下文百万数据压测命令为历史容量探索，非日常发布必跑项，也非当前上线门槛；见[范围决定](../decisions/2026-11-25-small-team-scope.md)。

实施：ITER-14。适用于一台 Linux x86_64 Docker 主机、一个 API、私有 MySQL 与持久文件卷；未验证多副本、跨地域和自动扩容。没有生产凭证时只在隔离环境使用合成数据演练。

## 先准备配置与镜像

1. 从 `deploy/environments/compose.env.example`、`production.env.example` 复制到仓库外 `/etc/store-ledger/`，目录700、文件600。每次发布用新的、不可覆盖的 API 环境文件；保留上一版本，便于回滚配置。数据库 URL 的用户、密码、数据库需与 MySQL 初始化设置一致；密码特殊字符 URL 编码。MySQL 文件密钥放私有 SECRETS_DIR。MySQL按1GiB缓冲池/2GiB容器上限、最多100连接起步，API示例池10，需按实测容量调整。默认不信任客户端转发 IP，只信任 Compose 私有代理网段。
2. `NODE_ENV=production` 要求真实 AppID/AppSecret、业务确认的协议及版本、绝对持久文件目录。校验只能判断配置形式，无法证明密钥有效、协议已获同意或微信已放行。`*_FILE` 可用于挂载密钥；需要运维通过 Compose override 挂入相应文件并保证 UID1000 可读，不能同时设置直接值。
3. 提供与 Prisma7.10.1 一致的 Linux 引擎目录。正常网络机器在 API 目录执行 `pnpm exec prisma --version` 后，从 `node_modules/.pnpm/@prisma+engines@7.10.1*/node_modules/@prisma/engines/` 找到 Linux schema-engine，复制到单独目录命名 `schema-engine`。受限环境按[精确官方源码构建记录](../architecture/validation/iter01/engine-provenance.md)准备。引擎是公开程序，不是密钥；不要把环境文件或用户数据放进该构建上下文。当前已实测 Ubuntu24.04、Node24 与精确提交的源码引擎。
4. 设置 `LEDGER_ENGINE_DIRECTORY`、唯一 `LEDGER_IMAGE_TAG`，执行 `bash scripts/ops/build-images.sh`。代理自签 CA 仅用 `LEDGER_PROXY_CA_FILE` BuildKit secret，不写入最终镜像，不跳过 TLS 校验。引擎提交不匹配会终止构建。锁文件冻结安装，镜像记录内容摘要；Compose 必须用 `sha256:...` 本机 ID 或 registry `repo@sha256:...`。
5. API 镜像不含 Prisma CLI、编译器、测试登录替身或测试数据库口令；迁移镜像包含 CLI 和对应引擎。H5 使用同源 `/api`；小程序构建时必须填实际 HTTPS API 地址和合法域名，不能使用 localhost。Taro 单一源码，不另建 Web 管理端。

## TLS 与发布

1. DNS 指向主机，获取真实域名证书与私钥；私钥600、不能进仓库。`python3 scripts/ops/install-tls.py --certificate /私有/cert.pem --key /私有/key.pem --volume store-ledger_tls --image sha256:实际API镜像` 将证书通过标准输入写入证书卷并归属容器 UID1000；会校验公私钥匹配及剩余有效期。默认 Compose 项目名 store-ledger，覆盖项目名时同步卷名。
2. `python3 scripts/ops/deploy.py check --env /私有/compose.env --state /私有/release-日期.json` 验证配置格式和生产 API 启动配置；不会把密钥打印到终端。不要直接运行 `docker compose config` 输出完整配置。
3. 先对现有账目执行下面的加密备份，成功 JSON 保存为600文件并另存摘要到独立可信清单。首次安装也应先创建空库并备份当前空状态，或由维护人明确完成独立数据库快照；不能伪造备份记录绕过门禁。
4. 用新的状态文件执行 `deploy.py apply --env ... --state ... --backup-record ...`；升级已有实例还需 `--previous-state 上一成功记录.json`，核对现有镜像与旧环境文件。先等数据库健康，把服务端公开认证公钥固定到独立db-auth卷（只复制公钥，不挂数据库数据到API），单次迁移退出0，再替换 API、等就绪、最后启动代理。迁移失败不会替换应用。单实例替换存在短暂中断，提前切维护模式并通知门店；不是零停机蓝绿发布。
5. 检查 HTTPS、真实微信登录、本人/股东各授权店、票据上传下载、样例汇总/明细及导出。反代就绪只表示进程可响应；业务核验未做不能扩大门店。HTTP 默认仅绑定 loopback，如直接承接公网流量，在主机防火墙和证书都准备后配置 HTTP_BIND/HTTPS_BIND。
6. 初次建组织：受控运维终端执行 `docker compose ... exec -T api node dist/ops/admin.js bootstrap --organization 名称 --store 店名`。仅操作者可见的邀请码按私密渠道交给老板，不放访问日志、聊天截图或 CI 输出。日常成员邀请在老板页面完成；CLI不能把普通角色提升成 OWNER。

## 备份与恢复

`python3 scripts/ops/backup.py keygen --directory /全新/安全目录` 生成 RSA3072 私钥与证书。公钥证书可留备份机；私钥独立保管并做离线冗余，不能与归档和源码一起分发。备份使用 OpenSSL3 CMS AES-256-GCM 认证加密与 RSA-OAEP-SHA256。

复制 `backup.example.json` 到私有600文件，填 MySQL 客户端容器名、专用备份账号数据库 URL、宿主可读的私有文件目录、新 `.slbackup` 路径及备份证书。URL 主机/端口按容器内部连接设置，脚本内端口默认3306。现有恢复演练使用 rootful Docker、UID1000绑定私有目录；命名卷目录通过 `docker volume inspect` 定位并由运维授权读取。rootless主机的文件读取映射尚需实际验证，不宣称通用。

运行 `python3 scripts/ops/backup.py backup --config /私有/backup.json`。脚本临时冻结所有组织写入（包括新组织范围），复制所有票据和未到期的 READY 导出并核摘要，再取得一致 SQL；整个过程中源账不修改。账号需要对本库 SELECT/SHOW VIEW/TRIGGER/EVENT/例程与锁读取等所需权限，先在实际 MySQL 版本验证，权限不足应失败而非跳过表。脚本使用客户端容器，凭证只经 stdin 临时600文件，完成后删除。

成功输出只有归档路径、大小、摘要、文件数及耗时。归档新建且600，不覆盖旧包。把 SHA256 记录保存在独立可信清单；加密公钥是公开的，因此归档来源的确认仍依赖独立摘要清单。定期复制到独立存储并确认可读。备份不能替代原始票据和账目的长期留存策略。

恢复时先由维护人创建**新的空数据库、独立账号、新的空文件目录**，不复用生产地址。复制 `restore.example.json`，填独立记录中的 `expected_sha256`、私钥与新目标，执行 `python3 scripts/ops/backup.py restore --config ...`。先校验归档摘要、认证解密、结构与全部文件摘要，才开始导入。拒绝非空目标；导入中途异常保留新目标现场，服务不能接流量，换新的空目标重试。不会 DROP、覆盖或清空生产库。

恢复保留账目、权限及来源，但撤销所有旧会话并删除下载凭据，使用者需重新登录。恢复后对汇总、来源明细、私有票据、有效导出、股东及工资权限核对，再决定切换。不能用旧备份覆盖源库，否则会损失备份后的新账。实际演练耗时只适用于小型合成库，不能当生产 RTO；每日全量也达不到 RPO15分钟，需另外部署并演练 binlog/PITR 和文件版本。

## 失败与回滚

候选启动/就绪失败，部署器尝试使用保存的上一 API/代理镜像与上一 API 配置恢复并再次健康检查。也可显式 `deploy.py rollback --env ... --state 失败发布记录.json`。保留私有卷、SQL和当前新账；**只回退应用，不回退数据库**。此前镜像必须已验证兼容新 schema；有破坏性迁移时停止推广，修复前进并由运维核账。

迁移部分执行时不要直接把失败标记为已回滚。检查迁移实际执行语句和数据库状态，保存现场，通过新的前向修复迁移恢复；隔离测试故意执行首句非法 SQL，确认没有DDL运行后才清理其失败标记。禁止把这一测试处理机械应用到真实部分执行迁移。

## 监控与日常操作

`GET /api/v1/health/live` 仅看进程；`ready` 验证真实数据库和私有文件可读写，故障503。`MAINTENANCE_MODE=true` 拒绝业务请求、保留可重试提示；不会假装已保存，客户端原有失败保留内容机制继续生效。

`python3 scripts/ops/monitor.py --origin https://实际域名` 以正常 CA 校验证书，检查就绪及14天到期阈值，异常退出1，由维护人接入告警。接口和反代访问日志只保留请求号、方法、路由模板/目标类别、状态与耗时，不打印完整 URL、下载令牌、正文或个人工资。不要把临时调试改成 request body 日志。

`docker compose ... exec -T api node dist/ops/purge.js` 清理过期导出及快照/票据，不清原票据和业务审计；`node dist/ops/auth-cleanup.js` 清过期换码摘要。调度接法见 `deploy/systemd/ledger-maintenance.md`，目前只是交付模板，未替用户安装生产定时器。

## MySQL 8.4 冷认证

API与健康检查支持 `DATABASE_RSA_PUBLIC_KEY_FILE`，固定 `caching_sha2_password` 的服务端公开认证密钥；Compose由部署器在MySQL健康后运行 `install-db-key.py` 写入只读db-auth卷。不启用任意服务端公钥检索，也不依赖迁移时缓存的快速认证。首次连接或MySQL重启仍能认证；更换数据库实例/认证密钥后必须重新固定公钥并复验。当前单机Compose通过私有Docker网络传输SQL，认证固定公钥不等于SQL连接已加TLS；跨主机/托管数据库要另行配置并验证数据库TLS，不能直接暴露该网络。

## 性能复测

`python3 scripts/ops/performance.py` 启动全新的隔离MySQL（1GiB buffer pool、2GiB内存上限），自动生成30店/100万销售过账及同数商品明细，按49个列表+1个跨店月报同时请求、重复3轮，共150次。结果写 `performance.json`，目标不达标时非0退出并清理测试库/一次性账号/专用容器与匿名卷，不能把生成数据或测量完成记成通过。需要足够构建/数据磁盘，测试时不要与生产共用主机。当前未把该压测接入每次PR的CI。

当前百万数据结果尚未达到列表p95<1秒、月报p95<3秒；已修复大查询超时和来源关联读法，最终150次请求均成功且财务与独立SQL一致，但高量级上线仍须专门优化和在目标硬件复测。只允许按真实小规模试点另行验账，不据此承诺30店百万规模服务。

当前验证拓扑为Linux/rootful Docker、宿主与API文件UID1000；恢复也应以匹配UID写入新目标，或由运维仅对新恢复目录调整归属后核对原票据/导出。不能只靠目录就绪就省略文件验收。云环境默认代理会影响BusyBox wget的loopback请求，因此健康探针固定只对127.0.0.1直连；外网代理/证书策略不改变。迁移使用有退出状态的正式一次性服务，再分别检查API/HTTPS，避开Compose把已删除one-off任务当依赖继续等待。

HTTPS入口同时接入edge网络与内部proxy网络，支持宿主端口发布；API另接database内部网络与outbound网络。MySQL不发布宿主端口。
