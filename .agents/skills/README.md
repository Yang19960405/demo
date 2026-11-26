# 项目级 UI 设计 Skills

本目录安装了三个上游开源 skill，供本仓库的设计工作使用，不属于应用依赖，不参与 pnpm 构建。

| Skill | 用途 | 上游 |
| --- | --- | --- |
| [UI UX Pro Max](ui-ux-pro-max/SKILL.md) | 检索产品模式、配色、字体、可访问性和组件建议 | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |
| [Impeccable](impeccable/SKILL.md) | 信息层级、版式、字体、视觉打磨和设计审查 | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) |
| [Find Animation Opportunities](find-animation-opportunities/SKILL.md) | 只读判断哪些操作需要动效反馈，给出节制的参数建议 | [emilkowalski/skills](https://github.com/emilkowalski/skills) |

安装方式为项目级手动复制，源于锁定提交的 GitHub archive。每个文件与 GitHub Git blob 对照校验；提交、观察到的热度、许可证和文件 SHA-256 记录在 [upstream-lock.json](upstream-lock.json)。Impeccable 的 Windows launcher 在 archive 中为 CRLF，安装时恢复为与 Git blob 一致的 LF，已记录该转换。

上游文件保留原文与许可证，不在其 SKILL.md 中混入本项目规则。项目适配与使用边界见 [设计 skill 选型记录](../../docs/design/skill-selection.md) 和根 AGENTS.md。

不使用安装器注册自动 hooks、代理配置或自动编辑器；不改 package.json。当前对话可直接读取这些 SKILL.md 使用；后续助手先读取根 AGENTS.md 及所需 skill。引擎缓存位于用户缓存，不提交到仓库。

升级时先检查来源和变更，再在独立目录获取新提交并校验，更新锁记录；不得直接覆盖用户修改或只替换版本号。
