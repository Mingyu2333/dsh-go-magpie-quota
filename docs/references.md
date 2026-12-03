# Reference Links and Integration Checks

[简体中文](#zh-cn) · [English](#english)

<a id="zh-cn"></a>

## 中文

本页提供后续开发可复用的公开参考入口与核对方向。链接指向上游官方文档或源码；本仓库不镜像整份上游手册。上游分支内容会更新，实施时应查看目标版本，并记录实际使用的版本或提交。

### Magpie

- [额度查询文档](https://usemagpie.ai/docs/quota)：额度窗口、余额、CLI 与 JSON 查询的产品文档。
- [Magpie 完整参考手册](https://github.com/yetone/magpie/blob/main/docs/reference.md)：CLI、网关、配置和数据格式等参考入口。
- [额度数据结构源码](https://github.com/yetone/magpie/blob/e3a5cc0593c57b647a8a3f4d1e408ee02c43dfe7/internal/provider/quotas.go)：核对额度窗口和返回字段。
- [网关服务记录源码](https://github.com/yetone/magpie/blob/e3a5cc0593c57b647a8a3f4d1e408ee02c43dfe7/internal/provider/served.go)：核对最近通过 Magpie 网关应答的账户信息。

**本项目核对要点：**`magpie quota --json` 与 Magpie 网关额度接口是候选读取入口。需对照当前安装版本确认实际响应、账户稳定标识、额度窗口、余额单位、错误和时间字段。`resetsAt` 表示额度重置，不等同于积分到期；WorkBuddy 积分是否带明确到期时间，必须从真实响应或当前上游实现确认。若 Magpie 与 dsh-go 引擎不在同一主机，先验证网络监听和鉴权；`127.0.0.1` 指运行查询的那台主机。

### DeepSeek Harness / dsh-go

- [Harness 架构文档](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.md)：项目扩展机制、profile 和事件架构。文中的 Cordis bundle 文档不等于 dsh-go 手机原生插件 API。
- [Session 子系统文档](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/docs/subsystems/session.md)：会话事件模型、turn 边界与 assistant 消息记录。
- [LLM 流式与 TokenUsage 文档](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/docs/subsystems/llm-streaming.md)：核对模型用量类型和字段口径。
- [模型选择类型定义](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/agent/src/types.ts)：核对最近实际使用与下一次选择等公开类型。

**本项目核对要点：**公开 Session 文档说明 `assistant/message` 可附带本次模型请求的 token 用量，并含回合／步骤标识；若插件桥接能访问事件，可按回合累计。模型投影和事件订阅仍要在目标 dsh-go 运行时实际验证。手机原生插件清单、视图组件和桥接接口属于目标 App 版本的接口契约，不应以 Cordis 插件教程替代；实现前应检查目标 App 随附的插件开发资料与组件 schema。

### 版本与验证

- Magpie 的 `main` 和 Harness 的 `master` 链接会变化；固定提交链接更适合追溯，但不保证代表未来安装版本。
- 记录测试所用的 Magpie 版本、dsh-go App 版本和相关上游提交。
- 实际查询只读；失败必须显示为错误，不能把缺失数据解释为零余额。
- 不将供应商凭据、真实账户标识或个人额度数据提交到仓库。

---

<a id="english"></a>

## English

This page collects public references and reusable verification points for future development. Links point to upstream documentation or source; this repository does not mirror complete upstream manuals. Upstream branches move, so check the versions used for implementation and record the relevant release or commit.

### Magpie

- [Quota documentation](https://usemagpie.ai/docs/quota): product documentation for quota windows, balances, CLI, and JSON queries.
- [Magpie reference manual](https://github.com/yetone/magpie/blob/main/docs/reference.md): entry point for CLI, gateway, configuration, and data-format references.
- [Quota data source](https://github.com/yetone/magpie/blob/e3a5cc0593c57b647a8a3f4d1e408ee02c43dfe7/internal/provider/quotas.go): inspect quota-window and response fields.
- [Gateway-served account source](https://github.com/yetone/magpie/blob/e3a5cc0593c57b647a8a3f4d1e408ee02c43dfe7/internal/provider/served.go): inspect which account most recently answered through Magpie's gateway.

**Project checks:** `magpie quota --json` and Magpie's gateway quota endpoint are candidate read paths. Verify the actual response, stable account identity, quota windows, balance units, errors, and timestamps against the installed version. `resetsAt` is a quota reset time, not a credit-expiry time. Confirm WorkBuddy expiry data from a real response or current upstream implementation. If Magpie and the dsh-go engine are on different hosts, verify network binding and authentication first; `127.0.0.1` refers to the host running the query.

### DeepSeek Harness / dsh-go

- [Harness architecture](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.md): extension mechanisms, profiles, and event architecture. Its Cordis bundle documentation is not the dsh-go mobile-native plugin API.
- [Session subsystem](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/docs/subsystems/session.md): session events, turn boundaries, and assistant-message records.
- [LLM streaming and TokenUsage](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/docs/subsystems/llm-streaming.md): token usage types and field semantics.
- [Model selection types](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/packages/core/agent/src/types.ts): public types for recent and next model selections.

**Project checks:** the public Session documentation says an `assistant/message` may carry token usage for a model request together with turn/step identifiers. If the plugin bridge exposes these events, usage can be accumulated by turn. Model projections and event subscriptions still require runtime verification on the target dsh-go version. The mobile-native plugin manifest, view components, and bridge are versioned App contracts; do not substitute Cordis tutorials. Check the plugin-development references and component schema shipped with the target App before implementation.

### Versioning and validation

- Magpie `main` and Harness `master` links move; pinned commit links improve traceability but may not match a future installation.
- Record the tested Magpie version, dsh-go app version, and relevant upstream commits.
- Reads are intended to be non-mutating. A failed read must remain an error, never be presented as zero balance.
- Do not commit provider credentials, real account identifiers, or personal quota data.
