# 服务器首次接入

`install.sh`是一次接入脚本的固定快照，下载已通过完整云端成品与恢复验证的4bc6144源码，核验下载SHA256后执行原生安装器。不包含私钥、服务器令牌或业务配置；公钥与当前已通过GitHub签名校验的公钥一致。实际业务发布仍只接受之后的正式签名Release。

维护者在GitHub创建fine-grained token，Resource owner为Yang19960405，Only select repositories仅选demo，Repository permissions仅需Deployments: Read and write，Metadata使用默认Read。可使用以下预填链接，再自行限定到demo仓库：

https://github.com/settings/personal-access-tokens/new?name=store-ledger-server&target_name=Yang19960405&expires_in=365&deployments=write

令牌只在服务器root终端的安装器提示中输入，不写到命令参数或聊天。GitHub可能按账号策略限制有效期；过期时需更新服务器私有令牌文件，不影响日常打包命令。

从固定Git提交下载本目录的install.sh后以root运行；不要为方便而关闭TLS验证。安装器会核对现场、完成加密备份、验证最小回执权限，再启用原生发布/备份timer。实际路径不符会停止并保留现场，参数与故障说明见[一次接入说明](../../docs/deployment/ci-delivery.md)。
