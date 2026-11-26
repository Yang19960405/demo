> 已撤回：用户随后规定实际UI实现仓库必须超过3000星，taro-shadcn不合格。当前选型见[组件方案](../ui-library-evaluation.md)。

# shadcn/ui与微信小程序组件方案

日期：2026年11月23日。用户已明确选择shadcn/ui；此前NutUI推荐已被取代。既定React与微信小程序展示端保留，本次只核对选型与更新文档，未安装组件或生成业务代码。

## 查到了现成的社区方案

存在社区项目 **[taro-shadcn](https://github.com/louisyoungx/taro-shadcn)**，面向Taro4、React与Tailwind CSS4，README声明支持微信小程序，并使用Taro组件重写。可以优先评估它作为M00组件基础，不预设所有基础组件必须自行重写。

| 方案 | 定位 | 本项目处理 |
| --- | --- | --- |
| shadcn/ui原版 | 官方源码组件体系，官方安装面向Web框架 | 用户已选的组件体系；原版DOM组件不直接运行在微信小程序 |
| taro-shadcn | 独立社区的小程序适配实现，不是shadcn/ui官方发行版 | 当前优先验证的现成实现候选；选用具体版本前检查编译与关键真机交互 |
| 项目自己的业务组件 | 数量金额、货品卡、费用卡、核对摘要等场景组合 | 在M00统一封装，承接现有设计与记账约束 |

官方入口：[shadcn/ui安装说明](https://ui.shadcn.com/docs/installation)。社区入口：[项目README](https://github.com/louisyoungx/taro-shadcn/blob/main/README.md)、[在线示例](https://taro-shadcn.rocke.top)。本次未发现官方安装文档列出微信小程序/Taro适配，不能把社区实现标为官方支持。

## 本次实际核对

- README列出Button、Card、Input、Checkbox、Select、Calendar、Dialog、Drawer、Sheet、Tabs等组件及按需添加CLI；覆盖本项目不少基础需求，不表示每个组件已通过本项目验收。
- 抽看[Input源码](https://github.com/louisyoungx/taro-shadcn/blob/main/packages/docs/src/components/ui/input.tsx)，确实使用@tarojs/components的Input和View，不是简单包一层HTML输入框。
- 抽看[Drawer源码](https://github.com/louisyoungx/taro-shadcn/blob/main/packages/docs/src/components/ui/drawer.tsx)，使用Taro View和项目Portal。需要继续检查Portal、遮罩、滚动、键盘和关闭行为；名称与shadcn/ui相同不等于实现与API行为完全一致。
- [示例工程依赖](https://github.com/louisyoungx/taro-shadcn/blob/main/packages/docs/package.json)使用Taro4.1.9、React18、Tailwind4与weapp-tailwindcss。上游示例版本是验证起点，不等于本仓库已经兼容或必须照搬其整套工具链。
- npm的taro-shadcn latest观察为0.0.6，发布于2026年3月30日；这是CLI发布信息，不表示GitHub当前main的全部组件都与该发布逐项一致。来源与文件blob观察值见[核对快照](../taro-shadcn-observation.json)。

以上是文档、发布元数据及少量源码检查，没有运行CLI、安装依赖、构建小程序或进行全库审计。不将上游README的“100%兼容”“生产就绪”等宣传语当作本项目实测结论。

## 怎么用于当前项目

M00优先对接按钮、卡片、输入、选择、对话框与底部面板，再组合业务表单。按源码分发模式只引入所需组件；进入编码时记录来源提交、版本和许可证，组件落入本项目后统一维护，不盲目跟随远端latest。

保留已选白色主背景、普通字与金额苹果黑#1D1D1F、辅助中性灰、橙色操作，以及浅橙/浅玫瑰/浅紫卡面。小程序主题通过兼容样式和编译工具映射，不加入蓝绿主题。

上游Input默认含h-10、text-sm等紧凑样式；项目按设计扩大触控区域到至少48px、正文16—18px，金额输入保持字符串与小数临时状态，不直接用浮点数累计账务。默认使用平台数字/小数键盘，商品卡和核对卡承接清晰单位及自动合计。

Tailwind4样式转换、CSS变量、图标、Portal、原生输入层级、安全区和真机性能属于实际适配工作。某个组件不满足要求时修补对应组件，不把改展示端为H5或加入另一整套UI库作为默认处理。

## P0验证任务

后续授权编码后，先验证“买货录两项→核对→提交及失败恢复”的一条链路：

1. Taro微信端编译、按需组件和样式转换，检查包体及不支持的Web依赖。
2. iPhone与实际较低配置Android的小数输入、光标、焦点、键盘遮挡、底部安全区和连续录入。
3. 底部面板开关、内容滚动、背景穿透、遮罩点击、返回和关闭后的输入保留。
4. 小屏/大字体、长货品名、金额和48px热区；白底与苹果黑主题覆盖全部基础状态。
5. 弱网草稿、重复点击、服务端失败与版本冲突；服务端确认前不显示“已记下”。

上述任务尚未执行。用户已选择shadcn/ui方向，社区实现的具体版本与可用范围由真实验证确定，不再把已被否定的NutUI推荐作为默认方案。历史比较和元数据只保留在[此前调研](ui-library-evaluation-2026-11-23-nutui.md)，不覆盖当前决定。
