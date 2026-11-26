> 历史调研：用户随后明确选择shadcn/ui，此处NutUI推荐已被取代。当前方案见[组件库选型](../ui-library-evaluation.md)。

# 手机与微信小程序 UI 组件库选型

核对日期：2026年11月23日。状态：技术推荐，未安装依赖、未开始业务编码；不将推荐写成用户已确认的技术决定。沿用现有React、Taro和99张设计稿。

## 推荐

首选 **NutUI React 的 Taro 专用包 `@nutui/nutui-react-taro`**，搭配Taro基础组件，封装本项目M00公共组件。理由是目标为微信小程序，同时保留React开发方式；它提供小程序适配、表单和弹层，并支持主题覆盖。

官方[项目说明](https://github.com/jdf2e/nutui-react)明确提供移动H5与小程序开发及Taro微信预览；[主题文档](https://github.com/jdf2e/nutui-react/blob/feat_v4.x/src/packages/configprovider/doc.taro.md)给出ConfigProvider与CSS变量配置方式。该结论是结合项目需求作出的选型判断，不是所有手机均已实测通过的证明。

## 候选比较

| 候选 | 平台与接入 | 对本项目的判断 |
| --- | --- | --- |
| NutUI React Taro版 | React组件，提供Taro小程序适配与自定义主题 | 首选；重点验证录入、底部弹层、滚动与键盘 |
| Ant Design Mobile | 面向移动Web的React组件库，依赖React DOM | 若以后做独立手机网页可优先考虑；当前不直接把H5组件当小程序组件 |
| Vant Weapp | 微信原生自定义组件，使用usingComponents/WXML接入 | 小程序候选，但当前React/Taro路线需要额外原生组件接入与事件适配，优先级低于直接匹配的React方案 |
| Taro UI | React/Taro多端组件；当前README说明正在恢复维护并推进Taro v4兼容验证 | 可作备选，不以“早已停止维护”作淘汰理由；具体工具链仍需验证 |
| shadcn/ui | Web组件与可定制源码体系，官方安装面向Web框架 | 延续此前的视觉与组件组织参考；其DOM组件不直接用于微信小程序 |

来源：[Ant Design Mobile](https://github.com/ant-design/ant-design-mobile)、[Vant Weapp接入说明](https://github.com/youzan/vant-weapp)、[Taro UI当前说明](https://github.com/jd-opensource/taro-ui)、[shadcn/ui安装文档](https://ui.shadcn.com/docs/installation)。移动网页兼容和微信小程序兼容是两套不同约束，不能只看“支持手机”标签。

## 怎么承接现有设计

保留白色主背景、普通字和金额苹果黑#1D1D1F、辅助中性灰、橙色主操作以及浅橙/浅玫瑰/浅紫卡面。组件库的默认配色不覆盖当前设计，不加入蓝色或绿色主题。

NutUI负责通用交互基础，项目自行组合货品卡、费用卡、核对摘要、门店日期栏和数据完整度提示。磨砂采用静态浅卡面、边缘与轻阴影；低端设备不强制实时背景模糊。

| 现有设计需求 | 实现方向 |
| --- | --- |
| 按钮、表单、输入、复选、反馈 | 优先评估NutUI对应Taro组件，统一封装尺寸、文案与状态 |
| 商品/原料/日期选择、底部面板 | NutUI选择器与Popup作为候选；保持明确关闭、滚动与选中反馈 |
| 金额和数量输入 | 基于适配小程序的Input封装MoneyInput、QuantityInput；保留输入字符串与单位，支持小数输入中的临时状态 |
| 买货/卖货/花销卡片与核对页 | 项目业务组件，组合基础组件，不套用电商商品卡结构 |
| 相机、选图、凭证上传与预览 | 通过Taro/微信能力与M10服务接入，UI组件只承接进度和错误表现 |
| 长明细列表 | 分页或滚动加载，测量后决定是否虚拟化；不因库存在某组件便全量引入 |

金额不直接依赖普通Number步进器做账务累计。前端保留输入精度并展示，服务端按统一十进制规则计算与确认。默认使用系统数字/小数键盘；除非真机验证有明确必要，不为了数字输入额外实现自定义键盘。

官方组件资料：[Form](https://github.com/jdf2e/nutui-react/blob/feat_v4.x/src/packages/form/doc.taro.md)、[Input](https://github.com/jdf2e/nutui-react/blob/feat_v4.x/src/packages/input/doc.taro.md)、[Popup](https://github.com/jdf2e/nutui-react/blob/feat_v4.x/src/packages/popup/doc.taro.md)。Popup文档特别说明了微信小程序的滚动穿透与ScrollView处理，不能只在浏览器看效果就认为通过。

## 版本核对与落地方式

本次直接读取npm发布元数据；完整观察记录见[包版本快照](ui-library-package-observations.json)。这是发布时间与依赖声明核对，不是已安装、已编译或已真机验证。

| 项目 | 本次观察 | 对落地的影响 |
| --- | --- | --- |
| @nutui/nutui-react-taro | latest为4.0.0，2026年11月20日发布 | 刚发布的新主版本，不能只凭latest就宣称稳定兼容 |
| NutUI Taro的React声明 | ^16.8.0 / ^17.0.0 / ^18.0.0 | 本项目先以React18系列作为验证候选，不强行忽略peer依赖装React19 |
| @tarojs/taro | latest为4.3.3，2026年11月13日发布 | 所有相关@tarojs包需同版本配套，实际组合经编译和真机后锁定 |
| React | latest为19.3.1 | 最新React不在上述NutUI声明范围内，不能把“全装最新”当方案 |
| NutUI上一主版本 | 3.x最近稳定发布为3.0.20，2026年5月20日 | 仅是历史稳定版候选，不据发布时间推断无缺陷、安全性或维护承诺 |

建议先评估Taro4 + React18 + NutUI React Taro的组合，在P0技术验证中决定具体补丁版本；若4.x核心录入存在阻断问题，再结合修复状态与3.x支持情况选组合。不要以忽略peer依赖、跨主版本复制主题变量或混用文档掩盖不兼容。最终锁定以pnpm-lock.yaml和真实验证结果为准，当前没有修改任何依赖声明或锁文件。

使用的是React的Taro包；不要混装Vue版`@nutui/nutui-taro`、React H5版`@nutui/nutui-react`来替代它，也不同时引入多套完整UI库。

## 手机兼容性如何验收

在后续技术/开发阶段先做一条“买货两项→核对→提交与失败恢复”的最小真实链路，再铺开各模块。相关T35/T37仍待执行，本次不生成测试代码。

- iPhone与至少一台实际使用的较低配置Android，在微信小程序真机运行；记录微信版本、系统版本、基础库版本及设备信息。
- 小屏与系统大字体：普通字段和卡片不挤压，触控热区至少48px，长名称/大金额可读，日期和店名始终明确。
- 小数键盘：数量、金额可连续输入修改，光标和小数点不跳动；焦点与底部主按钮不被键盘遮住，不能重复弹键盘。
- 弹层：开关正常、选择内容可滚动、背景不穿透；关闭后保留原位置和已填内容。
- 数据与网络：多项自动合计、错误定位、草稿恢复、弱网重试、连续点击与版本冲突；服务端确认前不显示“已记下”。
- 主题与性能：按钮、输入边界、普通文字、警示对比清楚；按需引入后测量真实包体与长列表性能，不把示例站性能当项目结果。

本次已完成官方资料与发布声明核对，尚未安装组件库、构建小程序或实测上述设备，因此推荐与真机验收结论分别记录。
