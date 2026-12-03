# Demo 0.0.3 验证记录

## 修复内容

0.0.2 的手动刷新依赖动作后的 `{ refresh: true }` 触发面板数据订阅重建。目标设备日志显示动作已请求刷新，但没有消费标记或开始 Magpie GET。0.0.3 改为在用户点击动作后直接发起只读 GET，并将读取中与结果推送给仍打开的面板订阅。并发请求合并；失败时保留旧缓存。

## 验证

- Node v24.22.1：`npm test` 14 项通过，其中包括手动刷新 GET、并发去重、结果推送和失败保留缓存回归。
- `node --check lib/index.js` 与 `node --check test/normalize.test.mjs` 通过。
- 用户已在目标 dsh-go App 上安装并反馈 0.0.3 完全可用。
- 自带检查器可加载插件与宿主处理函数；动态 accordion 的 `data.sections` 仍报告“没有一项能画”，这是检查器不订阅 panel data feed 的既有限制。该命令非全绿，动态视图仍应以目标 App 实测为准。

## 安全与数据边界

插件只对 Magpie 网关执行只读 GET；离线夹具使用虚构 provider/account 值，不保存真实额度或凭据。运行日志不包含账户标识、额度数值或响应正文。
