# UI组件库选型与星标门槛

## ITER-03实际选型

连续03—06开发授权后已采用官方Vant Weapp1.11.7/MIT，2026-11-23页面内嵌stargazerCount=18483。微信直接按需注册原生button/popup及其7组件依赖闭包，H5由项目自有适配器实现；主题保持独立，没有低星第三方React移植。代码/本地证据见[03交接](../development/iter03-theme-ui.md)。原生依赖文件、相对引用与许可证打包验证通过，实际微信事件/键盘仍待真机。下方是此前候选调研快照，不再作为“尚未选型”的当前状态。

日期：2026年11月23日。用户已明确：**实际采用的UI库/适配库GitHub仓库必须超过3000星；3000及以下不考虑。** 此前taro-shadcn候选撤回，不安装。用户最新允许不使用shadcn/ui，但必须有项目自有主题模块；具体小程序实现库尚未最终选定。

## 选型规则

- 先按实际实现仓库的stars > 3000筛选，再评估平台、维护、许可证、录入交互与真机兼容。
- 不借用品牌主仓库、Vue版、Web版或其他实现的星标给小程序/React移植背书。shadcn/ui原版的星标不使taro-shadcn合格。
- 不以“先验证一下”为理由继续引入未达到门槛的UI实现，也不将其代码复制入库来绕过要求。
- 满足门槛是候选条件，不能代替版本、微信端编译、键盘、弹层、安全区和实际设备检查。没有匹配库时如实说明，不自行更换React技术栈或微信小程序展示端。

## 当前核对结果

星标来自2026年11月23日GitHub仓库页面，以下k值为页面约数；另用GitHub搜索stars:>3000复核门槛。记录见[星标与搜索快照](ui-library-star-observations.json)。

| 实际实现仓库 | 页面星标 | 门槛结果与平台适配 |
| --- | --- | --- |
| [Taro UI](https://github.com/jd-opensource/taro-ui) | 约4.7k | 通过；React/Taro路线候选，README明确仍在推进Taro v4兼容验证，不能声称已完全兼容 |
| [Vant Weapp](https://github.com/youzan/vant-weapp) | 约18.5k | 通过；微信原生自定义组件，现有React/Taro接入需要属性、事件、构建和主题适配 |
| [TDesign小程序](https://github.com/Tencent/tdesign-miniprogram) | 约1.8k | 未通过，排除；不使用TDesign其他仓库星标代替 |
| [NutUI React](https://github.com/jdf2e/nutui-react) | 约1.2k | 未通过，排除；且用户此前已经否定 |
| [taro-shadcn](https://github.com/louisyoungx/taro-shadcn) | 16 | 未通过，撤回此前优先候选 |

本次分别搜索shadcn结合taro、miniprogram、weapp和“小程序”，并加stars:>3000，未找到符合条件的仓库。这是本次检索范围内的结果，不宣称全网绝无此类实现。

## 主题与组件库分开处理

[shadcn/ui官方安装文档](https://ui.shadcn.com/docs/installation)面向Web框架；原版依赖浏览器的组件不能直接用于微信小程序。当前没有核实到同时满足星标门槛和React/Taro小程序要求的现成shadcn移植。

shadcn/ui不再作为必须条件。[独立主题模块](../design/theme-module.md)集中控制整体样式，并负责映射最终组件库。保留既有白底、苹果黑、橙色主操作和浅彩磨砂视觉，不将视觉方向与某个小程序适配项目绑定。满足当前门槛的Taro UI与Vant Weapp可进一步比较；其中Taro UI的开发模型更贴近已有React/Taro计划，但仍需核对Taro4支持和实际表单效果。这是候选比较，不是用户已同意换库。

M00负责项目主题、平台适配，以及统一按钮、输入、选择、弹层、数量单位、货品卡和核对摘要；具体基础组件来源在满足门槛后确定。现阶段不安装其他库，不修改平台或擅自放宽星标要求。

## 后续验证范围

在进入获授权的技术验证/开发阶段后，对合格候选检查微信端构建、按需引入、包体、iPhone与较低配置Android、小屏大字体、小数输入/焦点/键盘避让、弹层滚动与背景穿透、返回后输入保留及弱网防重复。触控区域至少48px、普通正文16—18px；金额与数量不依赖普通浮点数累计。

本次只更新选型约束与官方资料核对，未安装、编译、执行上游CLI或进行真机测试。历史调研见[此前NutUI记录](research/ui-library-evaluation-2026-11-23-nutui.md)和[已撤回的taro-shadcn记录](research/ui-library-evaluation-2026-11-23-taro-shadcn.md)，不作为当前候选依据。
