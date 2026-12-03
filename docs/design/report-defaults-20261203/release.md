# 零值参考、默认门店与新版安卓测试包

**已完成。** 用户授权“发布。顺便打包一个新的安卓包”。`ledger-59-a183de288c59` / Deployment`8255234653`于北京时间`2026-12-03T20:04:30+08:00`返回精确healthy，`pnpm release:all`返回0。公网Web/API均为`a183de288c59c8f755b9d9ca0b41c96dd213c5fe`，Android`0.1.1-internal`已独立生成并校验。

## 发布内容和范围

未登记营业额按0参与参考计算，已有成本费用仍扣除；只有1726元费用时利润-1726。完整度、待核对、个人工资/资金权限和结账门禁保持，不创建假0营业额，不重写历史账/旧快照。概览第一笔请求显式当前门店，多店需主动选择；筛选不切换录入门店。

服务器从df0bf0d隔离工作树提交，仅带本轮Web/API源码、测试和文档，没有捎带原工作区未提交的Android适配、根依赖/锁文件/工作流。无新增数据库迁移；联合流程依既有协议完成备份、核验和切换。发布代理源码/传输方式未更改，未重发或要求用户执行服务器命令。此前ledger-54的晚到成功已另归档，本轮不是重复发布54。

## 检查及成品

- [CI47099632647](https://github.com/Yang19960405/demo/actions/runs/47099632647)通过：52项Web、146项真实MySQL业务、59项真实库UI；类型/构建、旧库升级、发布协议、实际解包成品检查、PM2/MySQL/加密恢复演练成功。另有14项API单测、4项月份/旧快照专项、10项客户端检查，数量不与本地76项重复相加。
- [签名发布47101143167](https://github.com/Yang19960405/demo/actions/runs/47101143167)成功，复用同一CI成品，无重建；Request`bae3c396-7ab4-43fc-b050-ae9dfeffeea6`。
- Artifact15715354783，ZIP168,064,960字节，digest`70a14396cc39d570c8b1dbd179f1a9d976f7937e959b43888d5e9c24e739d8a9`。归档168,517,619字节，SHA256`4f88c357c531e1c5df930d55a9ad7388ec7bf2e76c8d1cafe55c871beeaa9efc`。
- 清单/签名在本环境重新下载并用可信公钥核验，前置版本4818f685正确。queued12:00:01、download12:03:43、preflight12:04:24、healthy12:04:29 UTC（updated12:04:30）；实际回执保存在production-status.json，不推断未观测的网络原因或停机精确时长。

## 生产检查

[production-status.json](production-status.json)、[匿名登录](production-login.png)、[线上页面+合成API筛选检查](production-ui-synthetic-scope.png)。

公网前后端完整SHA、live/ready均符合。实际主JS/CSS、报表/首页资源200且含新零值提示；390×844匿名登录、未登录月报回登录和无横向溢出检查通过。线上托管的真实前端搭配合成身份/API响应，确认第一笔请求仅当前店、全选未默认勾选及-1726显示，无JS错误。此检查不是生产账号登录或实际费用复算；真实金额逻辑由CI隔离MySQL验证。没有写生产测试账或读取私人工资。

## Android交付

- `output/android/store-ledger-0.1.1-internal-20261203.apk`，13,369,326字节（约12.8MiB）；包名`com.storeledger.app.debug`，versionCode`96298599`高于上一包96286951。
- SHA256`6c7d4793b485dac6fe8ebb558049874d600a9ad92c9d84a4639a1276940e349d`；证书SHA256`49974984f0cc02deefea9aeed05805fe4dcace5d702573c56a514f845cd69b3a`与上一包一致，具备同包覆盖更新的签名/版本条件；手机实际覆盖安装仍未验证。
- 原工作区构建，元数据sourceSha与这次服务器源码相同，`localChanges=true`明确包含此前未提交的原生适配，不能只用master HEAD复现完整APK。243个内置Web输出逐字节匹配，月份/零值提示已包含，原始插画一致；没有远程WebView页面、私有配置或签名文件随包。
- 完整Gradle编译/打包和Lint成功（0错误）；7项Android构建/凭据专项、3项模拟原生桥浏览器检查通过，apksigner和aapt2核验包名/版本/签名，备份关闭。应用Java单测NO-SOURCE不计行为验收；未作Android真机/模拟器的键盘、相机、分享、Keystore生命周期测试。
- 测试包仍连接现有真实HTTP后台；正式HTTPS/持久发行签名未配置。没有上架商店、静默更新或热更新。旧包已在本地缓存保留，新包和JSON交付文件位于output/android，二进制及密钥不入Git。

APK完整证据见[android-build.json](android-build.json)。此后的记录提交仅文档，不再次生产发布。

## 后续网络下载入口

用户明确“有链接即可下载”，同一APK已提供经匿名下载/摘要核验的公开直链 https://files.catbox.moe/id48rc.apk ，不需要ChatGPT登录；[分发记录](apk-download.json)。没有重新打包或再次部署服务器。第三方文件托管不作为永久可用保证。
