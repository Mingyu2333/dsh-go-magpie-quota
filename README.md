# dsh-go Magpie Quota

[中文（默认）](#zh-cn) · [English](#english)

<a id="zh-cn"></a>

## 中文

一个 dsh-go 手机原生插件，用于查看 Magpie 提供的余额、积分和额度使用情况。`demo` 分支上已有可安装的演示版，完整需求仍在推进中。

> **当前状态：** 本次修复候选为 0.0.3 Demo（额度面板 + 运行日志面板 + 修复后的手动刷新）；14 项离线测试通过；Actions 的构建产物里有可直接安装的 `tgz`。检查器的动态数据绑定提示与其缺少面板数据样例有关；真机核验清单见 [0.0.3 测试指引](docs/demo-0.0.3.md)。这不是完整需求版。

### 已实现（0.0.3）

- 只读取 Magpie 数据，不直接调用各家供应商。
- 对话详情插件页签、「全部功能」、状态条三个入口，共用同一份进程内缓存。
- 手动刷新动作直接读取 Magpie，并更新当前打开的面板；打开面板本身不发请求，空闲时不轮询。
- 百分比额度按已用比例显示进度并给出剩余百分比；积分、金额按 Magpie 返回的字段和单位显示。
- 项目默认收起，摘要显示剩余额度或积分；展开可看额度窗口、重置时间与到期提示。
- 查询失败保留旧缓存并显示错误状态（含短错误码），不把错误当成 0。
- **运行日志面板**：进程内环形日志，可一键复制带出；只含代码、计数、状态码与耗时。

### 计划中（尚未实现）

- 有聊天活动时最多每 5 分钟查询一次，空闲不查询。
- 逐项显示／隐藏偏好。
- 状态条显示当前模型名，详情显示完整模型标识与本轮 token。
- 跨引擎重启的持久缓存、远程网关鉴权。

### 文档

- [需求与实现说明（简体中文）](docs/requirements.zh-CN.md) · [English](docs/requirements.md)
- [0.0.3 测试指引与验证记录](docs/demo-0.0.3.md) · [0.0.1 记录](docs/demo-0.0.1.md)
- [插件源码说明（安装与版本）](plugins/local-magpie-quota/README.md)
- [参考资料与接口核对入口](docs/references.md)
- [AI／Agent 开发指南](AGENTS.md)

### 安装（手机）

本修复合并至 `demo` 并完成构建后，打开 [Actions · demo-build](https://github.com/Mingyu2333/dsh-go-magpie-quota/actions/workflows/demo-build.yml) 最近一次运行的 **Artifacts**，下载 `local-magpie-quota-package.zip`，解出 `local-magpie-quota-0.0.3.tgz` 放进手机「下载」目录，然后在 App 的「终端」里：

```sh
dsh plugin --profile web add /sdcard/Download/local-magpie-quota-0.0.3.tgz
```

装完在 App「引擎」页重启引擎。测试清单与本次真机验证结果见 [0.0.3 测试指引](docs/demo-0.0.3.md)。

### 当前待核实

Magpie 的实际响应结构、WorkBuddy 积分到期字段、dsh-go 会话事件和模型选择读取方式仍需进一步验证。目标 App 的面板显示与手动刷新已由用户在设备上确认可用，详见 [0.0.3 验证记录](docs/demo-0.0.3.md)。

尚未选择项目许可证。

---

<a id="english"></a>

## English

A native dsh-go mobile plugin for viewing balances, credits, and quota usage supplied by Magpie. The `demo` branch carries an installable demo; the full feature set is still in progress.

> **Status:** this fix candidate is Demo 0.0.3 (quota panel + run-log panel + fixed manual refresh); 14 offline tests pass; the CI artifact ships an installable `tgz`. The checker’s dynamic-binding warning reflects its missing panel-data sample; the on-device checklist lives in [the 0.0.3 guide](docs/demo-0.0.3.md). This is not the complete planned feature set.

### Implemented (0.0.3)

- Reads Magpie data only; never calls providers directly.
- Three entry points (conversation plugin tab, feature list, chat status strip) sharing one in-process cache.
- Manual refresh starts the Magpie read directly and updates open panels; opening a panel issues no request and nothing polls while idle.
- Percentage quotas render used-progress plus remaining percentage; credits and money use Magpie’s own values and units.
- Entries are collapsed by default with a remaining-quota summary; expansion shows windows, reset time, and expiry notices.
- Failed reads keep the previous cache and show an error state with a short error code, never a zero balance.
- **Run-log panel:** in-process ring buffer, copyable in one tap, limited to codes, counts, status codes, and durations.

### Planned, not implemented

- Query at most once every five minutes on chat activity; no polling while idle.
- Per-entry show/hide preferences.
- Model name in the status strip, full model identifier and current-turn tokens in details.
- Cross-restart persistent cache and authenticated remote gateways.

### Documents

- [Requirements (简体中文)](docs/requirements.zh-CN.md) · [English](docs/requirements.md)
- [0.0.3 test guide and validation record](docs/demo-0.0.3.md) · [0.0.1 record](docs/demo-0.0.1.md)
- [Plugin README (install and versions)](plugins/local-magpie-quota/README.md)
- [Reference links and integration checks](docs/references.md)
- [Development guide for AI agents (中文)](AGENTS.md)

### Install (phone)

After this fix is merged into `demo` and built, open the latest run of [Actions · demo-build](https://github.com/Mingyu2333/dsh-go-magpie-quota/actions/workflows/demo-build.yml), download `local-magpie-quota-package.zip` from **Artifacts**, extract `local-magpie-quota-0.0.3.tgz` into the phone’s Downloads folder, then in the app’s terminal:

```sh
dsh plugin --profile web add /sdcard/Download/local-magpie-quota-0.0.3.tgz
```

Restart the engine from the app’s Engine page afterwards. See [the 0.0.3 guide](docs/demo-0.0.3.md) for the full checklist.

### Open checks

The actual Magpie response details, WorkBuddy credit-expiry fields, dsh-go session events and model-selection access still need further verification. The user has confirmed that the panel and manual refresh work on the target device; see the [0.0.3 validation record](docs/demo-0.0.3.md).

No project license has been selected.
