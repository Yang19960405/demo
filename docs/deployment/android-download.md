# 安卓安装包下载

已按用户要求放到现有服务器，有链接即可匿名下载：

- [下载安卓安装包 v0.1.2](http://123.56.156.229/downloads/store-ledger-0.1.2-internal-20261203.apk)
- [手机下载页面](http://123.56.156.229/downloads/index.html)

版本0.1.2-internal，14,478,735字节；SHA256 `a66ff9ee9cb1bc1394b92c7f30e4860d79eef1138e6838eb33c426304fe76eb2`。服务器与匿名浏览器完整下载核验通过，打开App后仍需原账号登录。微信内下载受限时可用手机浏览器打开。

## 发布与维护

源码01d510614378e974e76605c127aff0801eb2b31c，ledger-66-01d510614378/Deployment8257361760已精确healthy。仅更新前端静态文件，后端保持a183de288c59c8f755b9d9ca0b41c96dd213c5fe。本版新增橘猫图标，同旧版签名且版本递增，可覆盖安装；原件保留output/android/store-ledger-0.1.2-internal-20261203.apk。当前仍为HTTP内部测试包，实体手机覆盖安装与正式签名边界见[原打包记录](../design/report-defaults-20261203/release.md)。

构建由apps/miniapp/android-release.json锁定版本/大小/摘要，保留前一版本APK，优先从用户服务器取已托管副本；首次可回退到构建机可达的原文件源。校验通过才纳入签名前端成品，摘要不符或取包失败阻断发布。访客只访问用户服务器。原生Android构建不走Web下载注入，不把APK递归嵌入APK。主仓库不提交二进制。

[本轮图标与下载验证](android-icon-20261203/README.md)。本次已完成，文档补记不触发再次发布。

旧0.1.1版本直链仍保留；首次服务器托管历史见[记录](server-apk-20261203/README.md)。

## 历史分发

此前Catbox地址已被用户反馈国内无法访问，不再推荐；此前匿名完整校验仅证明当时云端可下载。GitHub附件上传401未创建APK附件，Sites虽public仍匿名401要求ChatGPT登录，未作为可用公开入口。历史证据保留在[apk-download.json](../design/report-defaults-20261203/apk-download.json)，不重复创建Site。
