# Android 图标与0.1.2测试包

用户原话：“安装包和app能不能加上icon啊”。沿用用户原设计mascot@3x.png，不重画插画；淡暖橙底、橘猫记账形象。

- Android安装确认/桌面入口改为mipmap资源；Android7使用五档PNG，Android8+使用有安全区的自适应图标，Android13+提供单色层；启动图标同步。
- scripts/android/icons.sh为资源适配脚本，使用既有ImageMagick和Node生成各密度/圆形/自适应资源并接线Manifest/启动主题；不新增运行依赖，不拉取网络素材。需在已有Capacitor原生工程运行bash scripts/android/icons.sh。完整原生基础仍是既有未提交适配，本次服务器隔离发布不捎带其依赖/锁文件/工作流。
- 新包0.1.2-internal/code96304006，14,478,735字节；SHA256 a66ff9ee9cb1bc1394b92c7f30e4860d79eef1138e6838eb33c426304fe76eb2。同包名com.storeledger.app.debug、同签名49974984…，版本递增，支持覆盖安装；原包保留。native sourceSha为500d1d3，localChanges=true，不能将后续静态发布SHA冒充其构建源码。
- 7项安卓策略/存储通过，完整Java21 SDK36 Gradle测试/编译/Lint通过；APK实际提取五档PNG与源字节相同、含API33资源、内置页面图标匹配，无递归APK。APK资源截图不等于实体手机或安装器实测。系统文件管理器对裸.apk可能仍显示通用文件图标，由文件管理器自身决定。
- 下载页与网页/主屏幕图标同步。保留0.1.1版本下载文件，latest.json和页面指向0.1.2。首次构建取包有瞬时503，随后匿名完整下载核验通过；访客继续只用用户服务器。
- 当前HTTP内部测试包、实体手机覆盖安装/不同桌面遮罩/相机/键盘/正式签名验收边界保持。

已完成仅frontend上线：ledger-66-01d510614378/Deployment8257361760；源码01d510614378e974e76605c127aff0801eb2b31c，CI47115120676（15客户端、52Web、59真实API浏览器及4下载整包检查）与签名发布47116014555成功，release:frontend返回0。公网Web版本、API保持a183de288c59c8f755b9d9ca0b41c96dd213c5fe、live/ready、新旧APK完整匿名下载/原SHA、Range206、公开图标原字节与320/390浏览器点击下载核验通过。没有API重启、迁移或生产财务写入。

下载：http://123.56.156.229/downloads/store-ledger-0.1.2-internal-20261203.apk；下载页：http://123.56.156.229/downloads/index.html。实际APK源码500d1d3+未提交原生适配，不将静态发布提交当成其编译源码。本次完成，不因文档补记再次发布。
