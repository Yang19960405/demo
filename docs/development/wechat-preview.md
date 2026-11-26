# 微信真机预览

2026年11月23日。用户提供的 AppID `wx7ea90fa74b4b01c8` 已写入 apps/miniapp/project.config.json，重新构建通过，dist 中的 AppID 一致。尚未校验该 AppID 的归属、开发权限或真实扫码。

## 直接导入预览包

下载并解压 [微信预览包](/workspace/shared/store-ledger-wechat-preview.zip)。微信开发者工具选择“导入项目”，选择解压后的 store-ledger-wechat-preview 文件夹（含 project.config.json）。使用具有该 AppID 开发权限的微信登录；编译后点击工具顶部“预览”，再用有权限的微信扫码。

包内已有 JS/WXML/WXSS 和资源，不需要在本机安装 Node/pnpm。此包的 miniprogramRoot 是 ./；完整源码仍导入 apps/miniapp，其 miniprogramRoot 是 dist/，不要混用路径。

## 当前预览范围

01 登录、帮助与隐私界面。未登录访问“我的”会回到登录页，不提供假账号或账目。AppSecret、完整协议及后端可达地址尚未配置，正式登录仍不可用。

默认 API 是 http://127.0.0.1:3000，在手机上指向手机自身，无法访问原云端后端。真机调用接口需设置 TARO_APP_API_BASE_URL 为手机可达的后端地址后重建，并完成正式 HTTPS 合法域名配置。Sites 静态域名尚未连接 Node API。

## 两种密钥的用途

- 本机微信开发者工具预览前端页面，不需要后端 AppSecret。
- AppSecret 用于 Node 后端换取微信身份，后续与服务端 WECHAT_APP_ID 一起配置。当前只配置前端 AppID，避免触发服务端已有的配置完整性校验。
- 云端自动生成二维码另需小程序“代码上传密钥”和上传网络/白名单条件，它不是 AppSecret。当前缺少上传密钥和微信开发者工具，未生成二维码、上传微信代码或发布上线。

密钥仅放私有环境，不能纳入聊天、源码或压缩包。当前预览包不包含真实凭证。
# ITER-02编译包补充

02已新增门店与权限页面，当前可导入包为[store-ledger-iter02-wechat-preview.zip](/workspace/shared/store-ledger-iter02-wechat-preview.zip)。AppID不变，登录仍需01中的真实微信/协议/可达后端，不能凭编译包访问受保护管理页。旧01包保留历史，不将两个版本混用。


## 2026年11月24日03—06最新编译包

[下载当前微信编译包](/workspace/shared/store-ledger-iter06-wechat-preview.zip)，解压后用开发者工具导入根目录project.config.json，miniprogramRoot指向miniprogram/，AppID仍为wx7ea90fa74b4b01c8。包含163个编译文件约669KB及官方Vant按需依赖/许可证；没有上传微信或伪造扫码二维码。

代码覆盖主题/资料配置/单据票据/采购库存/应付付款。真实AppSecret、正式协议和可达HTTPS API仍未配置，真机扫码及登录尚未验收；编译成功不能替代这些条件。源码按README配置TARO_APP_API_BASE_URL并重建后才指向相应真实后端。
