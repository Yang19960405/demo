# CI接入复核

2026-11-30（北京时间）。此记录补充此前的网络阻塞记录，进度以[任务清单](task-board.md)为准。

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

## 仍待完成

GitHub发布密钥保存、服务器首次root安装/限定仓库Deployments写入令牌、实际附件链/目标机兼容与首个生产回执。网络已恢复和CI通过不等于这些步骤已完成。当前没有修改线上账目。
