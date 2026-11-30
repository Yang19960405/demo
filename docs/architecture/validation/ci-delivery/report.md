# CI/CD 验证报告

日期：2026-11-30（北京时间）。对应 OPS-DELIVERY；机器可读结果见[results.json](results.json)，工程和首次接入见[交接](../../../development/ci-delivery.md)、[安装说明](../../../deployment/ci-delivery.md)。

## 实际执行

| 检查 | 结果与范围 |
| --- | --- |
| `pnpm check` | 类型、API 10项、基础3项、客户端10项；共享包/API/微信/H5构建通过。H5入口约300KiB保留构建体积提示，未冒充无警告 |
| `pnpm test:delivery` | 最新本地Python发现25项，其中24通过、1项真实演练单独运行；Node命令/回执3项通过 |
| actionlint v1.7.7 / Python编译 | 工作流静态检查和Python语法通过，actionlint下载摘要已核验 |
| `pnpm delivery:ci` | 最终完整串行命令通过，直接服务生产H5；23项H5、累计真实业务/页面、密码专项及五组带数据升级均通过 |
| `pack.py` → `smoke.mjs` | 已提交04da347版本成品176,593,442字节；包内delivery文件逐个与该提交核对一致，解包、生产依赖/API启动、迁移、H5浏览器账号密码登录与隔离MySQL通过 |
| `LEDGER_CANDIDATE_DIR=... test_native.py` | 最终真实演练61.212秒通过；使用实际恢复CLI，恢复后再次拒绝覆盖非空目标，检查旧API/H5/Nginx和金额/票据 |

协议检查覆盖真实OpenSSL签名/换钥/篡改、成品损坏、仓库/前置SHA/迁移摘要、路径穿越/依赖链接、重复只检查后应用、失败备份、部分DDL留维护、相同迁移启动失败恢复、部署前要求回执、回执中断重传、各阶段中断恢复、版本清理保护未知目录、Nginx规则保留/幂等、首次安装中断恢复，发布queued必须早于Release公开，以及更新交接后发生异常也不能删除正在运行的版本目录。最后一项随9df2a9b新增，本地协议验证通过；PR d3f6a9a的GitHub成功记录对应新增前24项，未混算。

## GitHub实际执行

[PR #1](https://github.com/Yang19960405/demo/pull/1)的最终代码d3f6a9a已通过[Delivery运行46369389524](https://github.com/Yang19960405/demo/actions/runs/46369389524)：prepare、verify、CI / required成功，publish按预期跳过；PR事件不发布/不上传正式候选。随后按既有上传主分支授权合并为1812280。[master运行46371011882](https://github.com/Yang19960405/demo/actions/runs/46371011882)也全部成功：完整CI、打包、解包后H5/API登录、真实PM2/Nginx/MySQL与加密恢复、成品上传及required通过，publish按预期跳过。生成candidate-1812280成品，Artifact ID15354708135、ZIP 165,130,237字节，摘要见JSON；这是CI成品，尚未签名公开成生产Release。

一次接入脚本已实际生成于被忽略的.cache/delivery/install-on-server.sh，另交付/workspace/shared/store-ledger-delivery-install.sh；固定源码SHA及下载SHA256，权限700且不含密钥，具体版本写在实际交接文件中，末次从干净推送提交重新生成。pnpm delivery:setup随后在GitHub API权限读取处被网络拦住，未写Secret。

## 真正演练了什么

原生代理演练使用**真实PM2 7.1.2、真实MySQL8.4、真实Nginx代理**。API、网页、迁移工具与依赖均从成品解包启动；PM2使用独立临时PM2_HOME，仅本机随机端口，不接触现用服务。

在随机隔离库写合成123.45单据与带真实摘要的PNG票据，执行签名发布、停服务、一致加密数据库/文件备份、API/网页切换、Nginx版本检查，再用独立空数据库/目录解密恢复，核对123.45与票据逐字节一致。人为占用新版端口触发真实启动失败，恢复旧API/网页，再核验旧版本及账目；重复失败版本不会再次部署。

容器仅为本地验证工具：mysql/mysqldump通过测试专用Docker传输调用**真实MySQL8客户端**，生产适配器使用主机原生CLI；GitHub下载/状态发送替换为本地传输夹具，签名、备份、PM2/Nginx/数据库没有替换为空实现。这不等同于Alibaba Cloud Linux原生二进制、systemd安装或真实GitHub网络已验证。

## 事实边界

- 最终本地候选来自已提交04da347代码，包内delivery文件已逐个与提交对照一致，只用于隔离验证，未发布。最后新增预检失败回执的d3f6a9a在本地及GitHub协议测试中通过；正式发布仍必须从最终准确master提交重新构建/签名，不能拿旧SHA候选代替。
- GitHub关联仓库可读，git可推送；当前云端 `gh api` 对 `api.github.com` 出站仍被拒绝，签名Secret尚未写入。仅追加API主机的确认未完成；用户反馈平台完整白名单弹窗太长，改为全部公网的请求被自动审批以“广泛持久扩大出站边界/缺少可信重新授权”拒绝，未绕过或继续申请；网络设置未改。
- 未在真实服务器执行root安装器，尚未取得Deployments窄权限令牌，也未验证真实Release附件重定向、目标机引擎兼容和生产回执。当前线上业务未被本轮演练修改。
- 每日备份timer和首次安装器已编码；没有把本地恢复演练称作目标机日备份已调度，更没有把本机副本称作异地容灾。独立副本仍需目的地与授权。

CI.A/B/C整阶段完成与具体剩余项在[任务清单](../../../development/task-board.md)单独勾选；普通源码push不触发生产发布。


## 最终增量保护

9df2a9b只增加预检/应用交接状态隔离，防止更新器接管后异常被外层当成预检失败而删除可能运行中的版本。新增故障注入验证及全部交付协议测试已通过（25项Python发现、1项原生演练单独运行、3项Node）；该增量不改API/H5或打包逻辑。最新推送会按工作流自动复验，前述GitHub成功证据对应明确1812280快照，不能冒充后续SHA的运行结果。


## 后续接入复核：网络已恢复

用户完成环境操作后，当前实例revision3、unrestricted/enforced、observations_current=true；实际gh访问仓库成功，Actions运行可读。最新master 4bc6144的运行46372608637已completed/success，包含最终清理保护。

实际再次执行delivery:setup和单独gh secret set，GitHub返回HTTP403、Resource not accessible by integration；Actions管理设置和Secrets元数据也被拒绝。网络阻塞已解除，当前剩余阻塞是GitHub集成的Secrets管理权限，发布密钥没有写入。为所有者准备600权限的本地密钥交接文件，不写入源码、日志或聊天正文；保存入口与后续核验见[接入复核](../../../development/ci-access-followup.md)。真实服务器仍未安装代理或发布。

## 发布密钥实际校验通过

随后用户完成Secret保存。[GitHub运行46386835734](https://github.com/Yang19960405/demo/actions/runs/46386835734)，源b01800d：prepare、check-signing、required成功，普通verify与publish跳过。实际用LEDGER_RELEASE_KEY签名随机消息并用仓库公钥验证，没有打印密钥、生成正式Release/Deployment或触碰服务器。这解除发布密钥配置待办，不冒充正式发布或目标机安装已验收。新增模式的30项Python检查（含1项原生演练单独运行）和3项Node检查、actionlint均通过。

当前服务器22端口普通TCP连接返回ConnectionRefusedError，未作SSH登录或远程变更；一次安装脚本已固定到已验证4bc6144源码和SHA256，并确认其公钥与校验通过的公钥完全相同。接下来需要目标机实际安装、下载/兼容与正式回执验证。


## 首次生产发布验收通过

[运行46392570652](https://github.com/Yang19960405/demo/actions/runs/46392570652)固定dde05d60cedd3f62c3e0648b4cfd4ea22449f578，prepare/verify/required/publish全部成功。实际执行`pnpm release`返回0，发布ledger-13-dde05d60cedd，Deployment 8162275470。签名清单及64字节签名已再次用仓库公钥核验，成品165,587,276字节，摘要1413ce4bbc586210d52e4f2a5569e551712157289ab954867f3954953a0f81cc，12条迁移清单；未导出生产账或创建测试单据。

GitHub回执北京时间17:48:57 queued，18:00:17 preflight/in_progress，18:00:23 healthy/success，实际SHA与发布ID匹配。用户systemctl截图显示服务17:54:39开始、18:00:24以deployed/0退出，timer enabled/active(waiting)；因此前期等待主要在拉取与预检阶段，不能把queued直接判为服务失败。inactive(dead)为oneshot执行结束的正常状态。

18:01复验首页/live/ready/API version/H5 version均200，两个版本JSON均为目标SHA；390×844真实HTTP生产登录页无脚本错误，账号/密码框与登录按钮正常，截图见[production-login.png](production-login.png)，没有提交账号密码。再执行同版本pnpm release返回已上线且退出0，生产Deployment仍仅一条，未重复发版。

证据见[production-acceptance.json](production-acceptance.json)与[首次发布交接](../../../deployment/first-release-20261130.md)。健康回执在程序顺序上位于一致加密备份、迁移核验、API/H5/Nginx检查之后；没有将生产备份下载到云端解密或做生产故障注入，空目标恢复与失败分支证据来自前述隔离演练。每日备份调度已配置，首个夜间执行未独立观察；异地副本、备份私钥独立保管及域名HTTPS仍未在本轮完成。
