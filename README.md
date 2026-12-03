# dsh-go Magpie Quota

[中文（默认）](#zh-cn) · [English](#english)

<a id="zh-cn"></a>

## 中文

一个计划中的 dsh-go 手机原生插件，用于查看 Magpie 提供的余额、积分和额度使用情况。

> **当前状态：** `demo` 分支包含 0.0.1 Demo 源码；7 项离线测试通过。检查器的动态数据绑定提示与其缺少面板数据样例有关，手机端核验尚未完成；这不是完整需求版。

### 计划功能

- 只读取 Magpie 数据，不直接调用各家供应商。
- 自动发现 Magpie 返回的账户和供应商，并允许自由显示或隐藏项目。
- 百分比额度按已用比例显示进度；积分、金额等按 Magpie 返回的字段和单位显示。
- 项目默认收起，摘要显示剩余额度或积分；可展开查看详细窗口。
- 从对话详情页插件页签、“全部功能”和聊天状态条进入；入口共用缓存。
- 状态条默认显示模型名，详情中显示完整模型标识和当前轮 token（以 dsh-go 实际提供的数据为准）。
- 有聊天活动时最多每 5 分钟查询一次；空闲时不自动查询；插件页提供手动刷新。
- 仅在 Magpie 明确返回时展示积分到期信息，不从额度重置时间推测积分过期。

### 文档

- [需求与实现说明（简体中文）](docs/requirements.zh-CN.md) · [English](docs/requirements.md)
- [参考资料与接口核对入口](docs/references.md)
- [0.0.1 Demo 插件源码](plugins/local-magpie-quota/README.md)
- [0.0.1 测试与验证记录](docs/demo-0.0.1.md)
- [AI／Agent 开发指南](AGENTS.md)

参考页以官方文档和源码链接为主，附有本项目的核对要点；不复制上游手册。实现前需按 Magpie 与目标 dsh-go 版本重新核实接口。

### 当前待核实

Magpie 的实际响应结构、WorkBuddy 积分到期字段、dsh-go 会话事件和模型选择读取方式，以及目标 App 版本对所需原生组件的支持情况仍需验证；0.0.1 的已实现范围和安装步骤见 Demo 插件说明。

尚未选择项目许可证。

---

<a id="english"></a>

## English

A planned native dsh-go mobile plugin for viewing balances, credits, and quota usage supplied by Magpie.

> **Status:** the `demo` branch contains the 0.0.1 demo source; all 7 offline tests pass. The checker’s dynamic-binding warning reflects its missing panel-data sample, and on-device visual verification is still pending. This is not the complete planned feature set.

### Planned features

- Read Magpie data only; do not call providers directly.
- Discover accounts and providers returned by Magpie, with controls to show or hide entries.
- Show percentage quotas as used-progress; display credits and money using the values and units returned by Magpie.
- Keep entries collapsed by default, showing remaining quota or credits; allow expansion for details.
- Provide entry points in the conversation plugin tab, the app's feature list, and the chat status strip, sharing a cache.
- Show the model name in the status strip and the full model identifier plus current-turn tokens in details, subject to verified dsh-go APIs.
- Query at most once every five minutes when chat activity occurs; do not poll while idle; provide manual refresh in the plugin view.
- Show credit expiry only when Magpie explicitly returns it; never infer expiry from a quota reset time.

### Documents

- [Requirements (简体中文)](docs/requirements.zh-CN.md) · [English](docs/requirements.md)
- [Reference links and integration checks](docs/references.md)
- [0.0.1 demo plugin source](plugins/local-magpie-quota/README.md)
- [0.0.1 test and validation record](docs/demo-0.0.1.md)
- [Development guide for AI agents (中文)](AGENTS.md)

The reference page links to upstream documentation and source and records project-specific checks; it does not copy upstream manuals. Recheck interfaces against the Magpie and dsh-go versions used during implementation.

### Open checks

The actual Magpie response, WorkBuddy credit-expiry fields, dsh-go session events and model-selection access, and native component support in the target app version remain to be verified. See the demo plugin README for the implemented scope and installation instructions.

No project license has been selected.
