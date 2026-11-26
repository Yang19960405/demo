# Taro H5开发预览验证

日期：2026年11月23日。用户明确要求先Web显示；本次在同一Taro源码接入H5，不增加另一套业务前端。[启动说明](../../../../README.md)和[00交接](../../../development/iter00-foundation.md)记录命令。

## 实际结果

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| pnpm install --frozen-lockfile | 通过，单锁文件；H5插件/components-react4.3.3、热更新插件0.6.3、Playwright1.62.1锁定 | [日志](frozen-install.log) |
| pnpm check | 通过：严格类型检查、4项基础自动测试、API/微信/H5构建 | [日志](workspace-check.log) |
| 浏览器套件 | 5项通过：320/390/1280宽度、真实API连接、失败重试、键盘Enter、加载禁用及恢复 | [日志](browser-tests.log) |
| 截图/尺寸 | 已实际查看390和1280截图；普通字苹果黑、橙色按钮、16字号/54按钮高度，无横向溢出 | [指标](browser-metrics.json)、[手机](mobile.png)、[桌面](desktop.png)、[已连接](mobile-connected.png) |
| 微信回归 | 产物保留rpx；没有H5 :root样式泄漏 | 根check与产物检查 |
| H5产物 | dist-h5含index.html/JS/CSS，主题用rem，没有rpx泄漏 | 根check与产物检查 |
| 开发代理 | 5173的/api/v1/health/live和ready真实返回200；后端3000、MySQL3306仍本机绑定 | 浏览器用例及实际HTTP请求 |

浏览器命令：`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium pnpm test:h5`。当前环境使用已安装的Chromium；普通机器可用Playwright管理的浏览器，安装方式见根README。产物构建中的291KiB入口触发Webpack推荐244KiB体积提示，属于当前框架基线提示，构建成功；后续随真实页面按需优化，不宣称已完成性能验收。

## 关键适配

- apps/miniapp/config/index.js按TARO_ENV分离dist/dist-h5；H5默认5173、0.0.0.0监听和/api开发代理，保留hash路由。虚拟app.boot.js按javascript/auto解析，避免CommonJS工具包影响生成入口的ESM。
- Taro官方H5 useHtmlComponents与components-react已验证；业务页面共用。最小platform-button/index.h5.tsx使用原生HTML button保证角色、键盘、焦点和disabled；微信默认文件继续用Taro Button。避免disabled="false"使属性选择器误判，状态皮肤改为明确类。
- theme生成同一语义的page/rpx与:root/rem；H5使用浏览器默认字阶，覆盖Taro动态根缩放，避免二次缩放。本次已验证主题与最小页面，后续完整组件仍需逐个适配。

## 预览入口和限制

当前云端服务已在0.0.0.0:5173运行，云端Chromium可打开并操作。环境状态的portals为空，没有外部HTTP预览URL；本轮可调用工具没有open_cloud_preview/request_changes或桌面交互能力。`open_in_codex`浏览器打开请求返回queued，不能当用户浏览器已加载。

用户电脑查看时需在当前云环境设置中配置HTTP预览端口5173并使用系统生成的预览地址；不能把云端127.0.0.1或容器IP当外部可用链接。另可在本机源码根运行pnpm dev:api和pnpm dev:h5后打开本机localhost:5173。未做发布、共享权限变更或外部隧道。

页面仍为00工程验证页，登录和账务业务未实现；H5检查不代替微信登录/原生API/键盘或iPhone/Android真机验收。Prisma AR-01保持未解决，未触及业务schema或迁移。


## 后续访问入口已补齐

用户要求处理好可访问地址后，已将当前真实H5编译产物托管为[本人私有站点](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site)。Sites返回succeeded及该URL，访问权限仅owner。前述“无外部入口”保留为原开发环境验证时点；现在无需依赖云端端口转发即可访问静态前端。静态托管没有云端内网API代理，不能将其当作前后端已对外联通；详见[预览交接](../../../deployment/web-preview.md)。
