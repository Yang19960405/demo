# Web 前端改版：ezBookkeeping 移动端布局

日期：2026-12-02。代码基线：`746cbae2d9079891af3747ab6bce002fe2b2fec5`；开发目录 `/workspace/store-ledger-web`，分支 `codex/web-ezbookkeeping`。后续用户授权发布：当前运行源码8d02e29已推送master，完整CI46843963606通过；ledger-38于17:19:05北京时间healthy，公网前后端版本、实际资源和匿名移动登录已核验。最新证据以[发布记录](../expense-style-20261202/release.md)为准，下方原本地交付记录保留其验证时点。

## 用户当前决定

只参考 ezBookkeeping 的前端 UI，继续使用本项目后端与业务规则；暂时不做微信小程序，允许更换前端框架。此前双端同时构建、必须使用小程序原生组件的要求在当前 Web 阶段暂停。白底、苹果黑正文、橙色主操作和权限边界保留。

## 源码研究与采用范围

参考仓库 [mayswind/ezbookkeeping](https://github.com/mayswind/ezbookkeeping)，固定研究版本 `7e4003b5527e1672cfa9e9299ea57a209856f556`，MIT；不是只看宣传截图。

| 已读源码 | 本项目采用的结构 | 落地位置 |
| --- | --- | --- |
| `src/views/mobile/HomePage.vue` | 紧凑标题、底部五分类、清晰的录入入口 | `pages/store-home/index.tsx`、`navigation.scss` |
| `src/views/mobile/transactions/EditPage.vue` | 金额为主要字段，分类与日期用行式选择，低频字段按需展开 | `components/fields`、费用/营业额编辑页、`styles/web.scss` |
| `src/views/mobile/transactions/ListPage.vue` | 左侧名称/日期，右侧金额；明细以列表代替巨型卡片 | `pages/store-home/overview.tsx`、公共 Card、资料列表 |
| `src/styles/mobile/base/_global.scss` | 输入/触控基础规则与移动端信息密度 | Web 公共样式 |
| `LICENSE` | 保留来源与 MIT 许可 | `apps/miniapp/public/third-party-notices.txt` |

保留当前 React 页面与服务接口，重新实现浏览器渲染和布局；没有引入 Vue、Framework7 或 ezBookkeeping 后端。其个人账户/转账模型不替代本项目的门店、库存、领用、工资与审核模型。

## 工程实现

- React 18 + Vite 7；移除前端 Taro、Webpack、Vant Weapp 依赖和小程序入口。38 个现有页面按路由懒加载。
- 为保持现有发布器、测试路径和静态产物兼容，目录仍叫 `apps/miniapp`，workspace 仍叫 `@store-ledger/miniapp`，生产输出仍是 `dist-h5`。这些名称不代表仍通过 Taro 构建。
- `src/platform/elements.tsx` 输出原生 div/span/img/input；`browser.ts` 仅适配现有页面实际使用的浏览器导航、HTTP、存储、剪贴板与确认框，不提供伪造的微信能力。
- 保留旧 hash 路由 `/pages/.../index`，支持直接打开、刷新和后退；分类选择按用户/组织/门店/权限隔离记忆。
- 会话与草稿继续兼容原 `{data: ...}` 浏览器存储格式；会话轮换、防重复提交、来源门店与服务端动作授权保持原职责。
- 浏览器主题集中在 `src/styles/theme/web.ts`，消费 `packages/theme`；颜色、字体、尺寸通过语义变量使用。Web 尺寸用 rem/flex，细线保留固定宽度。
- 生产 API 默认同源 `/api/v1`；本地 Vite 代理 `http://127.0.0.1:3000`，可用 `WEB_API_PROXY` 修改。可选的跨源编译配置为 `VITE_API_BASE_URL`。

启动：根目录 `pnpm install --frozen-lockfile`、`pnpm dev:web`。构建：`pnpm build:web`。

## 页面行为

- 首页：当前门店 → 本月关键数据与核定状态 → 四个常用登记 → 待审核入口 → 已入账记录。数据来自现有报表/单据接口；未登记不能显示成零；失败提供重试。现有单据接口按 ID 分页，没有按入账时间倒序的保证，因此这里明确叫“已入账记录”，不冒充最新流水。
- 记账：高频登记集中排列，单据、费用、资金、结账按权限分组。不能用隐藏按钮代替服务端授权。
- 货品：原料、商品分别成组；添加按钮直接显示；资料列表的新增按钮放在列表上方，库存也有授权新增原料入口。
- 编辑：紧凑字段、大金额、分类选择、一个主要提交按钮。月份/分摊/票据继续按需展开，失败保留输入，刷新恢复草稿。
- 公共层：统一标题、按钮、输入、分组列表、选择弹层和缺失/失败状态；没有复制第二套业务服务。

减少的操作：查经营数据不必先进入报表；新增货品不必寻找基础资料菜单；选择分类即返回；回到工作台保留原分类；单店费用不重复显示同店分摊。

## 验证与限制

本轮详细结果见 [verification.json](verification.json)，手机/桌面截图位于 [screenshots](screenshots)。官方对照图见 [ezBookkeeping 移动端截图](https://raw.githubusercontent.com/wiki/mayswind/ezbookkeeping/img/mobile/en.png)。截图为合成测试数据，门店名含“示例”，不代表真实营业情况。

- 前端类型检查和 Vite 生产构建通过；原 10 条会话/草稿检查、3 条主题与依赖边界检查通过。
- 30 条浏览器检查通过，涵盖登录、选店、权限拒绝、冲突/失败重试、选择弹层、320/390/1280 宽度、125% 字体、费用录入/恢复/入账、货品入口和报表单选。
- 布局机械检查结果为空；已实际查看手机首页、费用、货品、报表截图。机械检查不代替视觉检查。
- 初次编码交付时没有 Docker/MySQL；随后发布验证已补齐57条真实MySQL浏览器（含38路由三宽度）、35条基础浏览器、旧数据升级与完整CI/成品/恢复演练，结果见发布记录，重复检查不加总。
- 生产匿名登录和公开资源已验证；没有提交真实账号、创建测试账或操作真实财务数据，不包含微信真机验证。

## 发布注意

静态输出目录及 Nginx/API 路径继续兼容。修改前端构建不等于已发布。

本次已按明确授权完成联合更新，包含此前未上线的费用分类API/第13迁移与Web构建变化。后续按真实线上组件基线核对待发布范围；纯样式继续只发frontend，不重复本次联合升级，不跳过门禁。本轮没有改变发布代理、安全门禁或生产配置。
