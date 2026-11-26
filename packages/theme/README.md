# 项目自有主题

已实现 `src/index.ts`：defaultTheme 统一页面白底、苹果黑文字、橙色操作、浅橙/玫瑰/紫卡面及尺寸。仅依赖 design-tokens，无 Taro、React、DOM 或第三方库依赖。

修改基础量尺在 design-tokens，修改语义组合在本包；执行 `pnpm build:packages` 后重新生成小程序主题。平台映射位于 apps/miniapp/scripts/generate-theme.mjs，生成 CSS 变量、导航和 Taro 尺寸配置。

当前是最小主题基础。完整组件状态、最终 UI 库映射、输入/弹层和真机大字/键盘体验在 ITER-03 完成；保留 presets/semantic/components 目录供其按实际规模拆分，00 不制造空服务或假导出。详见[主题方案](../../docs/design/theme-module.md)。
