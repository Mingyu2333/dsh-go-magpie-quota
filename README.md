# dsh-go Magpie Quota

[中文（默认）](#zh-cn) · [English](#english)

<a id="zh-cn"></a>

## 中文

一个 dsh-go 手机原生插件，用于查看 Magpie 提供的余额、积分和额度使用情况。`demo` 分支上已有可安装的演示版，完整需求仍在推进中。

> **当前状态：** `demo` 提供 0.0.4 手机测试版，新增项目显示管理和进度条的「已用 / 总额」。安装包由 Actions 构建，不单独发布 Release。新交互待手机实测；已确认的 0.0.3 记录见 [验证记录](docs/demo-0.0.3.md)。

### 已实现（0.0.4）

- 只读取 Magpie 数据，不直接调用各家供应商。
- 对话详情插件页签、「全部功能」、状态条三个入口，共用同一份进程内缓存。
- 手动刷新动作直接读取 Magpie，并更新当前打开的面板；打开面板本身不发请求，空闲时不轮询。
- 百分比额度显示进度、剩余百分比和「已用 / 总额」；有实际数量时保留 Magpie 的数值和单位。
- 「管理显示」可逐项隐藏或恢复项目；显示偏好在刷新及重启后保留。
- 项目默认收起，摘要显示剩余额度或积分；展开可看额度窗口、重置时间与到期提示。
- 查询失败保留旧缓存并显示错误状态（含短错误码），不把错误当成 0。
- **运行日志面板**：进程内环形日志，可一键复制带出；只含代码、计数、状态码与耗时。

### 计划中（尚未实现）

- 有聊天活动时最多每 5 分钟查询一次，空闲不查询。
- 状态条显示当前模型名，详情显示完整模型标识与本轮 token。
- 跨引擎重启的持久缓存、远程网关鉴权。

### 文档

- [需求与实现说明（简体中文）](docs/requirements.zh-CN.md) · [English](docs/requirements.md)
- [0.0.3 测试指引与验证记录](docs/demo-0.0.3.md) · [0.0.1 记录](docs/demo-0.0.1.md)
- [插件源码说明（安装与版本）](plugins/local-magpie-quota/README.md)
- [参考资料与接口核对入口](docs/references.md)
- [AI／Agent 开发指南](AGENTS.md)

### 安装（手机）

`demo` 的 0.0.4 构建成功后，打开 [Actions · demo-build](https://github.com/Mingyu2333/dsh-go-magpie-quota/actions/workflows/demo-build.yml) 对应运行的 **Artifacts**，下载 `local-magpie-quota-package.zip`，解出 `local-magpie-quota-0.0.4.tgz` 放进手机「下载」目录，然后在 App 的「终端」里：

```sh
dsh plugin --profile web add /sdcard/Download/local-magpie-quota-0.0.4.tgz
```

装完在 App「引擎」页重启引擎。测试「管理显示」的隐藏、恢复和重启保留，以及进度条下的用量。

### 当前待核实

Magpie 的实际响应结构、WorkBuddy 积分到期字段、dsh-go 会话事件和模型选择读取方式仍需进一步验证。目标 App 的面板显示与手动刷新已由用户在设备上确认可用，详见 [0.0.3 验证记录](docs/demo-0.0.3.md)。

尚未选择项目许可证。

---

<a id="english"></a>

## English

A native dsh-go mobile plugin for viewing balances, credits, and quota usage supplied by Magpie. The `demo` branch carries an installable demo; the full feature set is still in progress.

> **Status:** `demo` carries the 0.0.4 mobile test build, with per-entry visibility and used / total quota captions. The installer is provided as an Actions artifact, not a Release. The new interactions still need device testing; see the [0.0.3 record](docs/demo-0.0.3.md) for earlier results.

### Implemented (0.0.4)

- Reads Magpie data only; never calls providers directly.
- Three entry points (conversation plugin tab, feature list, chat status strip) sharing one in-process cache.
- Manual refresh starts the Magpie read directly and updates open panels; opening a panel issues no request and nothing polls while idle.
- Percentage quotas show a progress bar, remaining percentage and used / total; absolute counts use the values and units from Magpie.
- Manage visibility hides or restores individual entries, with preferences retained across refreshes and engine restarts.
- Entries are collapsed by default with a remaining-quota summary; expansion shows windows, reset time, and expiry notices.
- Failed reads keep the previous cache and show an error state with a short error code, never a zero balance.
- **Run-log panel:** in-process ring buffer, copyable in one tap, limited to codes, counts, status codes, and durations.

### Planned, not implemented

- Query at most once every five minutes on chat activity; no polling while idle.
- Model name in the status strip, full model identifier and current-turn tokens in details.
- Cross-restart persistent cache and authenticated remote gateways.

### Documents

- [Requirements (简体中文)](docs/requirements.zh-CN.md) · [English](docs/requirements.md)
- [0.0.3 test guide and validation record](docs/demo-0.0.3.md) · [0.0.1 record](docs/demo-0.0.1.md)
- [Plugin README (install and versions)](plugins/local-magpie-quota/README.md)
- [Reference links and integration checks](docs/references.md)
- [Development guide for AI agents (中文)](AGENTS.md)

### Install (phone)

After the 0.0.4 build on `demo` succeeds, open the matching run of [Actions · demo-build](https://github.com/Mingyu2333/dsh-go-magpie-quota/actions/workflows/demo-build.yml), download `local-magpie-quota-package.zip` from **Artifacts**, extract `local-magpie-quota-0.0.4.tgz` into the phone’s Downloads folder, then in the app’s terminal:

```sh
dsh plugin --profile web add /sdcard/Download/local-magpie-quota-0.0.4.tgz
```

Restart the engine from the app’s Engine page. Check the hide, restore and restart behavior in Manage visibility, and the quantity shown below each progress bar.

### Open checks

The actual Magpie response details, WorkBuddy credit-expiry fields, dsh-go session events and model-selection access still need further verification. The user has confirmed that the panel and manual refresh work on the target device; see the [0.0.3 validation record](docs/demo-0.0.3.md).

No project license has been selected.
