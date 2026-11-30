# 首次真实发布交接

2026-11-30（北京时间）。**自动发布主链已跑通。** 当前账本入口：http://123.56.156.229 。

## 实际结果

| 项目 | 已验证结果 |
| --- | --- |
| 发布入口 | 实际执行 `pnpm release`，等待服务器回执后退出0 |
| 版本 | `ledger-13-dde05d60cedd` |
| 代码SHA | `dde05d60cedd3f62c3e0648b4cfd4ea22449f578` |
| GitHub工作流 | [46392570652](https://github.com/Yang19960405/demo/actions/runs/46392570652)，检查、成品、签名与发布成功 |
| 生产Deployment | 8162275470；最终healthy/success，发布ID与完整SHA一致 |
| 成功时间 | 2026-11-30 18:00:23；本地再次核验18:01 |
| 应用/网页 | 首页、live、ready、API版本、H5版本均200；API与H5均为该SHA |
| 手机页面 | 390×844匿名实际登录页正常，无JS运行错误；没有提交账号密码或创建测试账 |
| 同版本重试 | 再次运行返回“当前版本已上线”，退出0；生产Deployment仍只有一条 |

完整可读和机器证据见[验证报告](../architecture/validation/ci-delivery/report.md)、[production-acceptance.json](../architecture/validation/ci-delivery/production-acceptance.json)及[实际登录页](../architecture/validation/ci-delivery/production-login.png)。

## 之后怎么操作

使用者对AI说 **“打包发布”**。AI核对本次改动、按仓库规则提交/推送，固定最终master提交，执行 `pnpm release`并持续核验准确服务器回执。正常发布不再要求用户选版本、点Release或登录服务器重启；普通push/build仍不触发生产部署。

服务器由systemd timer每5分钟检查，附加少量错峰；每次检查是oneshot，完成后service显示`inactive (dead)`正常，timer应保持`active (waiting)`。终端可以关闭，不影响后台任务。

首次成品约166MB。本次服务17:54:39启动，18:00:17才进入preflight回执，18:00:23健康成功。下载和预检会占用时间，不能把仍在queued直接判为失败；先跟随自动回执期限，出现明确故障或超时再取服务状态，减少让使用者重复贴日志。备份、迁移核验和启动阶段本次约6秒；这不是停机时长的精确测量或未来保证。

## 备份与保留的边界

首次安装和本次正式更新前已运行本机一致加密备份；健康成功位于备份完成和迁移/API/Nginx核验之后。每日北京时间03:30的备份调度已由安装器启用，首个夜间执行尚未单独观察。数据库、原票据和有效导出不在版本清理目录，近期成功版本保留三份，原基线受保护。

实际恢复、启动失败恢复和部分DDL保护已在隔离环境验证，没有在生产故意制造故障、覆盖数据库或导出私有经营数据。异地副本目的地/授权尚未配置，备份解密私钥的独立保管尚未验证；当前本机副本不能称为异地容灾。域名备案/正式HTTPS也仍单列，当前应用入口为HTTP，GitHub签名分发和部署回执使用HTTPS。

CI.A与CI.B按真实发布证据完成，CI.C核心发布验收完成；独立副本等剩余项见[任务清单](../development/task-board.md)，不因主链成功而一起勾掉。
