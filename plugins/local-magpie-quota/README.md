# Magpie Quota · Demo 0.0.4

这是 dsh-go 手机原生插件的测试版：在 0.0.3 的基础上加入逐项显示管理，以及进度条下的「已用 / 总额」。

## 已有基础功能

- **运行日志面板**（`magpie-quota-log`）：进程内环形缓冲（120 条），记录插件加载、面板打开／关闭、刷新请求、网关读取的状态码／字节数／耗时、错误短代码、日志面板自身操作。只含代码与计数，**不含账户、余额、响应正文或会话标识**。
- **「复制日志」按钮**：把最近日志（≤7000 字）写进剪贴板，可直接贴出来做汇报；另有「清空」「刷新」。
- **手动刷新直接读取**：点击动作立即发起 Magpie GET，并向当前已打开的面板订阅推送读取中和最终结果；不再依赖 App 在动作后重建 data feed。进行中的读取会合并处理，避免重复请求。
- **失败状态带短错误码**：例如 `[ECONNREFUSED]`、`[http-500]`，帮助区分「网关没起」和「网关返回错误」。
- **GitHub Actions 打包**：`.github/workflows/demo-build.yml` 跑离线测试、用 dsh-go 自带检查器核对原生界面，并把 `tgz` / `zip` 作为这一轮运行的构建产物（Artifacts）附上。

## 面板与入口

| 入口 | 说明 |
|---|---|
| 输入框上方「余额」胶囊 | 点按在胶囊上方展开原「Magpie余额」长条，再点胶囊收起；点长条打开额度面板 |
| 对话详情插件页签 | `magpie-quota-panel`（额度）、`magpie-quota-log`（运行日志） |
| 全部功能 | 额度、运行日志、管理显示 |
| 额度面板内的「运行日志」按钮 | 直接跳到日志面板 |
| 额度面板内的「管理显示」按钮 | 逐项隐藏或恢复额度项目 |

胶囊和长条是独立的原生槽位。长条默认收起，展开状态按会话保留至引擎重启，不触发额度查询。生成回复时按 App 原有规则让位，同区的多个插件状态条由 App 轮流显示。

## 安装（手机本机引擎）

从 [Actions · demo-build](https://github.com/Mingyu2333/dsh-go-magpie-quota/actions/workflows/demo-build.yml) 0.0.4 对应运行的 Artifacts 里下载 `local-magpie-quota-package.zip`，解出 `local-magpie-quota-0.0.4.tgz` 放到手机「下载」目录后：

```sh
# 1. 在 App「终端」里执行：
dsh plugin --profile web add /sdcard/Download/local-magpie-quota-0.0.4.tgz
# 2. 改动的是 lib/ 代码，装完要在 App「引擎」页重启引擎才会加载
```

`zip` 是备用形态（解压后按目录安装）：

```sh
cd /sdcard/Download && unzip local-magpie-quota-0.0.4.zip
dsh plugin --profile web add /sdcard/Download/local-magpie-quota-0.0.4
```

## 数据源与日志开关

- 默认只读 `http://127.0.0.1:3425/v1/magpie/quotas`；`MAGPIE_GATEWAY_URL` 是不带 `/v1/magpie/quotas` 的网关根地址。
- 运行日志默认只在进程内保留；想在**引擎日志**里同时看到同样的行，设置 `MAGPIE_QUOTA_LOG=1`（也接受 `console` / `debug` / `on`）后重启引擎。

## 0.0.4 的显示改动

- 额度面板或「全部功能」→「管理显示」：逐项隐藏／恢复项目，可翻页查看主面板放不下的条目；「显示全部」也会清除当前未出现项目的隐藏设置。设置保存在引擎主目录的 `dsh-go/plugin-state/local-magpie-quota/visibility.json`，只存哈希键；刷新、重排和引擎重启不重置。设置操作不查询 Magpie。完全同标识的记录共享一个开关，没提供可区分标识的记录继续显示。
- 原进度条下显示「已用 / 总额」。有 `amount/limit` 时保留实际数量和单位；仅有百分比时用 `已用% / 100%` 表示。纯余额、文本和不限量窗口用文字展示，不推算具体总量。重置与到期提示不变。

0.0.4 的新交互待手机实测，已确认的 0.0.3 真机记录保留不变。

## 校验

```sh
npm test        # 本地离线测试（Node 22.19+ 更稳妥；本仓库在 Node 24 上验证）
```

原生界面用 dsh-go 自带检查器核对（CI 里会跑，本地需要 dsh-go 源码里的 `sdk/plugin-kit`）：

```sh
node <dsh-go>/sdk/plugin-kit/bin/check.mjs . --load --lang zh
```

检查器仍会把绑定到 `data.sections` / `data.lines` 的动态 accordion 报成「没有一项能画」，因为 `--load` 调用面板 view 时不订阅 panel data feed；这是检查器的覆盖限制，不能据此判定 App 不支持动态项目。CI 里该步骤因此标为 `continue-on-error`，结果写进 job summary 与产物里的 `check.txt`，不改写成「检查器全绿」。

## 暂未包含（与 0.0.1 相同）

- 聊天活动触发刷新与 5 分钟节流（现在只有手动刷新）。
- 状态条接入当前模型名、本轮 token 统计、模型与额度关联。
- 跨引擎重启的持久缓存、远程网关鉴权。

## 版本

- `0.0.1`：首个面板 Demo——入口、额度列表、进度显示、到期提示、手动刷新。
- `0.0.2`：新增运行日志面板与复制；刷新状态带短错误码；CI 打包。
- `0.0.3`：修复手动刷新；动作直接发起 GET，并推送结果到打开的面板订阅。
- `0.0.4`：增加持久化的项目显示管理和进度条用量分子／分母。
