# ITER-01 本地验证报告

2026年11月23日。用户明确暂时没有微信/隐私配置，先完成代码和本地验证。[交接](../../../development/iter01-auth.md) · [技术方案](../../modules/auth-registration.md) · [唯一进度](../../../development/task-board.md)。

## 检查结果

| 检查 | 实际结果 | 证据 |
| --- | --- | --- |
| workspace/check | 类型、11项基础/客户端检查、API与微信/H5构建通过 | [完整日志](workspace-check.log) |
| Auth数据库集成 | 10项通过，使用真实临时MySQL库及生成Prisma Client；微信交换用测试DI替身 | [数据库日志](auth-mysql.log) |
| CLI烟测 | 在同一隔离测试库执行实际bootstrap命令通过；邀请码输出未写入日志 | 同上 |
| 浏览器 | 9项通过：4项登录/帮助/输入保留/未登录跳转/布局，5项00基础回归含真实API连接和故障恢复 | [浏览器日志](browser.log) |
| 客户端会话 | 6项已纳入11项基础检查：并发/迟到401、旧刷新不覆盖新账号、旧响应丢弃、刷新失败恢复、退出失败重试和旧退出不清新账号 | workspace日志 |
| UTC | 实际MySQL会话+00:00，NOW与UTC无偏差，Prisma创建时间接近实际UTC；不依赖宿主机-480偏移 | Auth首项集成检查 |
| 租户与权限最小边界 | 复合外键P2003、邀请不扩店、已有成员不通过新邀请升级角色、停用成员立即从上下文排除 | Auth集成 |
| 工具链AR-01 | 精确官方源码构建引擎，validate/generate/真实Client查询/迁移通过 | [来源与步骤](engine-provenance.md)、[结构化记录](engine-provenance.json)、[构建日志](engine-build.log) |
| 安装 | pnpm install --frozen-lockfile通过 | [安装日志](frozen-install.log) |
| 界面 | 已查看真实H5手机/桌面与帮助截图，白底、苹果黑、浅橙卡片、原生可访问按钮/勾选；桌面限制内容宽度 | [手机](login-mobile.png)、[桌面](login-desktop.png)、[帮助](help-mobile.png) |

总计30项自动检查通过：11基础/客户端、10数据库集成、9浏览器；另有CLI烟测、迁移/来源核对。未把DI微信测试、H5预览或编译当真实微信通过。Webpack仍有框架入口体积推荐提示，构建成功；未完成生产性能验收。

## 数据与清理

测试使用随机iter01_test_数据库和一次性专用账号，在开发MySQL容器中独立创建、迁移、执行后删除。开发库不reset；未加入真实组织/门店/用户种子。SQL参数、凭证与微信响应不进入报告。开发阶段曾因命令配置路径错误产生空迁移，被MySQL拒绝后通过migrate resolve --rolled-back修复历史并应用完整SQL；没有重建数据库。新隔离库均直接应用完整迁移成功。

## 未执行和限制

- 微信AppID/AppSecret、完整协议尚未提供，真实jscode2session交换、合法域名/网络和微信工具/真机未验证。
- H5不能直接使用小程序wx.login，明确显示预览提示并禁用正式提交；没有开放假openid或公开开发登录。
- 我的页鉴权接口、真实归属和客户端竞态已验证；没有真人微信会话的已登录真机视觉验收。
- 02完整权限、T01—T40经营业务、生产部署和恢复/性能未验收。
- 私人Sites只有H5静态产物，未连接云端内网API；本地前后端联调与该预览站点分开。

因此01的TECH/CODE/VERIFY-LOCAL完成，完整VERIFY/DONE保持未勾，整轮完成数仍1/15。下一轮可按授权复用01基础，但不得丢弃真实微信后继验收条件。


## 私有前端发布

已复用原Site发布最新01 H5产物，Native状态succeeded；当前仍owner-only。[发布记录](publication.json)保存精确版本和源码commit。用户可查看登录与帮助交互，缺真实配置时登录按钮保持禁用；静态托管不能连接内网后端。
