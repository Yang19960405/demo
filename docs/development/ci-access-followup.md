# CI接入复核

2026-11-30（北京时间）。此记录补充此前的网络阻塞记录，进度以[任务清单](task-board.md)为准。

**最新：用户已保存发布密钥，GitHub实际签名校验通过。** [运行46386835734](https://github.com/Yang19960405/demo/actions/runs/46386835734)针对b01800d执行随机消息Ed25519签名及仓库公钥验证，prepare/check-signing/required成功，verify/publish按预期跳过，没有部署业务或输出私钥。此前403记录保留为历史。

## 已实测

- 用户更新后的当前运行环境：网络revision3，unrestricted、enforced，观察结果为当前值。
- `gh api repos/Yang19960405/demo` 成功，仓库管理标记为true；Actions运行读取成功。
- 最新源4bc6144的[master流水线46372608637](https://github.com/Yang19960405/demo/actions/runs/46372608637)已全部成功；早先PR/master验证同样保留。
- `pnpm delivery:setup`已准备固定源码SHA与下载摘要的安装脚本。原先读取Actions管理设置遇到403；已改为读取Delivery工作流是否active，避免要求不必要的管理设置权限，相关密钥stdin/匹配检查测试通过。
- 已独立验证 `gh secret set LEDGER_RELEASE_KEY`：HTTP403，Resource not accessible by integration。密钥管理失败不再归因为网络；仓库admin标记不代表GitHub集成取得Secrets管理权限。

## 所有者一次保存

当前连接没有Secrets管理权限。所有者可用自己的GitHub登录，打开：

https://github.com/Yang19960405/demo/settings/secrets/actions/new

Name填写 `LEDGER_RELEASE_KEY`，Secret填写已准备的匹配公钥的私钥文件全文，然后保存。私钥不放源码或本文、不发聊天正文；本轮600权限交接文件位于 `/workspace/shared/LEDGER_RELEASE_KEY.txt`，只用于所有者保存至GitHub Secret。

保存后核验Secret元数据（若当前集成仍无读取权限，如实保留限制），签名发布的最终验证必须在明确发布指令和真实服务器接入后执行，不能为了验证密钥擅自部署生产。

实际验证改为同一Delivery工作流的`checkSigning=true, release=false`模式，仅接受受信仓库master的显式dispatch；普通CI不接触私钥，Secret内容不通过API读回或打印。该模式不生成可复用业务成品、不创建Release或Deployment，不能替代发布检查。30项Python交付测试（1项原生演练单独运行）、3项Node测试与actionlint通过，包含错误/缺失密钥拒绝及不可信事件/分支/双模式拒绝。

## 首次发布已完成后的状态

服务器首次root安装/限定仓库Deployments写入令牌、实际附件链/目标机兼容与首个生产回执。GitHub发布密钥已验证，不再作为待办。当前环境对服务器22端口的普通TCP连接被拒绝，不能据此判断是远端服务还是网络策略原因；尚未SSH登录。固定源码/摘要的[一次安装脚本](../../deploy/bootstrap/install.sh)与[窄权限令牌说明](../../deploy/bootstrap/README.md)已准备。当前没有修改线上账目。


## 首次下载故障与替代入口

用户服务器截图为admin账号，raw.githubusercontent.com的curl在下载阶段报35/Connection reset by peer；提供的&&命令未启动安装器。已改为固定提交的GitHub Contents API（Accept: application/vnd.github.raw+json），本环境实际curl返回与已验证脚本完全相同的内容，并用bash -n检查命令语法。改用sudo -i执行安装器，避免admin权限和PM2_HOME差异。服务器侧安装、回执尚待实际执行，未提前标记完成。命令见[一次接入说明](../../deploy/bootstrap/README.md)。


上述服务器首次接入与首个正式回执已实际完成，见[首次发布交接](../deployment/first-release-20261130.md)。GitHub公开签名清单、精确目标回执、网页/API版本和同版本不重发均验证通过；此前安装/下载故障和未完成表述保留为历史。独立副本和备份私钥保管仍未验证。


发布已验证后，临时密钥下载副本已撤下；GitHub发布Secret保持配置，常规发布不需要再次读取或粘贴私钥。
