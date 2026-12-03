# 安卓安装包下载链接

用户索要网络链接，并明确选择“有链接即可下载”。

## 当前迁移：用户服务器（发布中）

用户反馈国外下载入口在中国打不开，要求放到自有服务器。拟使用同站下载页 `http://123.56.156.229/downloads/index.html` 和版本直链 `http://123.56.156.229/downloads/store-ledger-0.1.1-internal-20261203.apk`；当前正在仅frontend发布，真实上线以精确回执及完整匿名下载摘要核验为准。

构建清单apps/miniapp/android-release.json锁定既有APK版本/字节/SHA。构建优先读取服务器已托管副本；首次站内文件不存在时，在CI构建机取得原文件并校验后随签名前端成品发布。访问者只下载用户服务器文件，不需要访问源文件站。构建失败/摘要不符阻断发布，不静默省略或分发损坏文件。后端进程/版本及数据库保持；APK没有重打或改签名，原生APK构建不运行此Web下载注入，避免包内再套APK。

旧入口记录：https://files.catbox.moe/id48rc.apk（不再作为中国用户主入口）

v0.1.1-internal，13,369,326字节，SHA256 `6c7d4793b485dac6fe8ebb558049874d600a9ad92c9d84a4639a1276940e349d`。已匿名下载并与原APK逐字节摘要比对，安装包没有重打，服务器没有再次发布或改动账目权限；打开App后仍使用原账号登录。链接由Catbox托管，不保证第三方服务永久可用，原包继续保留在output/android/store-ledger-0.1.1-internal-20261203.apk。微信中下载受限时，用手机浏览器打开链接。

完整发布/包名/签名/版本及真机边界见[发布记录](../design/report-defaults-20261203/release.md)，分发检查见[apk-download.json](../design/report-defaults-20261203/apk-download.json)。

GitHub Release附件上传实际401，未创建APK附件。尝试的Sites独立下载入口project_id `appgprj_6b115f4145b48191a37bcaa5aef839e3`（本地/workspace/sites/store-ledger-android-download/）已按用户选择设置public并发布，但匿名浏览器实测仍401要求ChatGPT登录，不能将其当成免登录下载链接；不再次创建相同Site。最终交付采用上面的已校验公开文件直链。主记账站点仍ledger-59，不因本次文档提交重发。
