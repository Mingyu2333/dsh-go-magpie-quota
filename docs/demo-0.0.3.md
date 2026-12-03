# Demo 0.0.3：验证记录

## 变更摘要

0.0.3 修复手动刷新：面板动作直接发起只读 Magpie GET，并把读取中状态与最终缓存状态推送给仍打开的面板订阅；不再依赖 App 在动作后重新创建 data feed。并发刷新复用同一个进行中的 GET；请求失败时保留旧缓存并显示错误状态。

## 离线验证

- 环境：Node v24.22.1。
- `npm test`：14 项通过，0 项失败。其中刷新回归测试验证动作发起一次 GET、并发点击合并、成功后更新活动面板，以及失败时保留原缓存。远端修复分支已在独立工作副本重跑，结果一致。
- `node --check lib/index.js` 与 `node --check test/normalize.test.mjs`：通过。
- dsh-go 自带检查器 `check.mjs --load --lang zh`：插件入口与宿主半侧可加载；命令退出码 1，因为检查器在没有订阅 panel data feed 的 view 探测中，将动态绑定到 `data.sections` / `data.lines` 的 accordion 报为“没有一项能画”，并提示强调色对比度。该动态数据提示是已知覆盖限制，不能写成检查器全绿。

## 目标设备验证

- dsh-go App 1.6.1、本机 Node 24.22.1。
- 用户反馈：0.0.3 已在设备上测试并确认“完全可用”。未记录真实账户额度或响应正文。
- 0.0.2 的现场日志显示 `refresh.request` 后没有 `refresh.consume` / `fetch.start`；0.0.3 改为动作内直接读取，避免依赖刷新效果重启数据订阅。

## 仍未实现或待核实

- 仅手动刷新，不在聊天活动中自动刷新，也不会空闲轮询。
- 逐项显示／隐藏偏好、当前模型读取、本轮 token 统计、模型与共享额度关联及跨引擎持久缓存。
- 远程网关鉴权尚未实现。
- Magpie 上游字段语义仍按实际返回内容显示；未从缺失字段推断额度或到期。

## 对应事项

- 问题跟踪：[Issue #1：手动刷新未触发 Magpie 请求](https://github.com/Mingyu2333/dsh-go-magpie-quota/issues/1)。
- 本地设备备份不随本仓库提交；发布包由合并后的 GitHub Actions 构建产物提供。
