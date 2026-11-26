# Taro 微信小程序与 H5 预览

从仓库根运行 `pnpm dev:miniapp` 或 `pnpm build`，微信开发者工具导入本目录，产物在 dist。已配置AppID wx7ea90fa74b4b01c8；真机导入流程见[预览说明](../../docs/development/wechat-preview.md)，真实微信登录仍待服务端配置。

当前只有工程验证页，检查真实 API 连接，有加载、失败重试和成功状态，不提供业务记账。构建时通过终端环境变量 TARO_APP_API_BASE_URL 配置 API；默认本机3000，真机必须使用可达地址，正式环境配置合法 HTTPS 域名。参见[根启动说明](../../README.md)。

主题由 packages/design-tokens → packages/theme → scripts/generate-theme.mjs 生成到 src/styles/theme；页面消费语义变量。修改共享主题后重新构建共享包并运行 theme:generate；生成文件禁止手改。Taro config 使用 CommonJS，React/TS 源码使用模块语法。小程序编译通过不代表微信真机交互已验收。


## 同一份源码的 H5 入口

根目录执行 `pnpm dev:h5`，在运行服务的电脑打开 http://localhost:5173/；云端需环境HTTP预览入口转发5173。`pnpm build:h5` 输出 dist-h5，微信继续输出 dist，二者互不覆盖。根 pnpm build/check 已包含两端构建。

H5默认使用同源 `/api`，由开发服务代理到127.0.0.1:3000；后端仍只需监听本机，无需放开全局CORS。`H5_API_PROXY_TARGET` 和 `H5_PORT` 在启动命令的环境中配置。生产H5需要实际HTTPS/API代理部署，不把开发代理当生产配置。

主题生成器分别生成 page/rpx 与 :root/rem 两套平台样式，使用相同语义变量。H5尊重浏览器默认字阶，避免Taro根rem换算叠加。平台按钮的index.h5.tsx使用真正的HTML button以支持键盘、焦点和disabled；默认index.tsx仍使用Taro微信按钮。H5配置useHtmlComponents:true与官方components-react基础适配，不引入新的第三方UI库。

`pnpm test:h5` 检查320/390/1280布局、真实API、失败重试、键盘和加载禁用；Playwright/Chromium准备见根README。页面仍是00工程验证入口，H5通过不表示微信真机或业务页面已通过。


## ITER-01页面

默认入口已变为pages/login/index，新增account与help；foundation基础检查路由保留。使用同一Taro页面、项目主题、语义按钮/复选框的平台适配。H5不伪造微信身份，按钮明确禁用并解释需在小程序操作；缺完整协议不开放正式登录。

services/session-client.ts无Taro依赖，控制single-flight刷新、一次重试及账号世代，避免旧响应/刷新/退出覆盖新账号。api.ts只提供Taro网络和存储。用户协议/隐私从服务器取得确认文本，否则显示开发占位说明，不编造正式法律文本。邀请码失败和帮助跳转保留输入。

相关命令和实际验收见[01交接](../../docs/development/iter01-auth.md)。H5登录/帮助预览不表示真实微信/真机通过。
# ITER-02当前增量

新增pages/stores、store-home、store-manage、store-edit、members、member-edit、invitation，账号页接入管理入口；features/stores复用自有主题与平台按钮，services/access和workspace-storage负责真实API与账号/组织/门店隔离。无公开测试登录。当前交接见[02说明](../../docs/development/iter02-access.md)，旧设计稿仍为V1快照。

