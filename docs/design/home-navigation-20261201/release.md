# 发布待服务器确认

2026-12-01，用户明确“发布”。执行`pnpm release:frontend`，准确源码`594e8ef674935519eaa22cf99a15eeb3c50c5895`；仅前端，未扩大到后台或发布代理升级。

[完整源码CI46605117180](https://github.com/Yang19960405/demo/actions/runs/46605117180)成功；[发布46610976361](https://github.com/Yang19960405/demo/actions/runs/46610976361)复用同SHA成功成品，verify跳过，签名包2,070,163字节。`ledger-30-594e8ef67493`、Deployment8190748287于16:53:08北京时间queued；20分钟确认期限结束仍未收到下载/healthy回执，命令退出1。不能把GitHub流程成功当成网站已上线，也不能把客户端超时当成服务器明确失败。

期限结束后，使用带版本查询参数的HTTP探测：网页仍为`0ce6aced0ce9cda4b2a497e760c9c628f126650c`，后端仍为`4207c4cbdaa139a750dec011e231cd3339488996`，ready正常。当前环境直接下载发布清单成功，GitHub latest指向正确；到服务器SSH22端口的连接被拒绝，无法直接读取服务器代理日志。没有创建生产测试账，没有重复发包。

具体原因未确定，已向用户请求只读日志：

```sh
sudo journalctl -u ledger-delivery.service -n 30 --no-pager
```

后续先跟踪原Deployment，读取日志定位并恢复交付；原发布授权继续有效。不要因为本次记录提交改变了HEAD就重新创建发布，不清理或覆盖服务器状态，不在没有证据时归咎网络、密钥或timer。若收到晚到healthy，再核验网页594e8ef/API4207c4c与实际导航JS/CSS后补记成功。

[机器记录](release.json)。尚未完成NAV.PRODUCTION，实际人员试用与微信真机仍按原任务保留。
