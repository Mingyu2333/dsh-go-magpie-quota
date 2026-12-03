# Magpie Quota · Demo 0.0.1

这是 dsh-go 手机原生插件的首个演示版，用于检查 Magpie 网关读取与原生面板展示。

## 当前包含

- 输入框上方的 `Magpie余额` 状态条，点击打开插件面板。
- 对话详情插件页签和“全部功能”两个入口。
- 首次打开只显示缓存状态，不自动查询；用户点击“手动刷新”后才请求 Magpie。
- 按 Magpie 返回项目动态生成默认收起的分组；遵守 App 最多 8 组的 accordion 限制，更多项目会显示省略数量。
- 百分比额度显示已用进度及剩余比例；积分／余额使用返回的原值和单位。
- 支持 Magpie 返回的 `runsOut` / `runsOutAt` 到期提示；不把 `resetsAt` 当作到期时间。
- 失败时保留已有缓存并标注错误，不把错误显示成零余额；缓存超过 5 分钟后标为旧数据，但不会自动发起新查询。
- 对网关响应和面板内容设置大小上限；代码中的关键流程有中文备注，没有内置账户数据或凭据。

## 暂未包含

0.0.1 是界面与真实 Magpie 读取的 Demo，不是完整需求版：

- 还没有按聊天活动自动查询及 5 分钟节流；本版只在用户手动刷新时发起请求，以避免空闲时查询。
- 还没有隐藏／恢复项目的设置。
- 状态条尚未接入当前模型选择；本版明确显示 Magpie 入口，不伪装成模型名。
- 当前轮 token 用量、模型与额度关联尚未接入。
- 缓存只在引擎进程内，不跨引擎重启保存。

## 数据源

默认只读 `http://127.0.0.1:3425/v1/magpie/quotas`。如 Magpie 网关使用其他本机端口，可在引擎环境中设置 `MAGPIE_GATEWAY_URL` 为网关根地址（不带 `/v1/magpie/quotas`）。本版不配置远程网关凭据；非本机网关的访问方式需另行核实。

插件只处理 Magpie 的返回数据，不直接请求任何供应商。额度数据按手动刷新获取，不写入仓库或日志。

## 安装到 dsh-go 手机引擎

先将本目录复制到 `$DSH_HOME/dsh-go/plugins/local-magpie-quota/`，再执行：

```sh
dsh plugin --profile web add "${DSH_HOME:-$HOME/.dsh}/dsh-go/plugins/local-magpie-quota"
```

安装目录需保留；首次添加后如 App 未显示入口，在“引擎”页重启引擎再检查。

## 校验

```sh
npm test
node "${DSH_HOME:-$HOME/.dsh}/skills/dsh-go-plugin/kit/bin/check.mjs" . --load --lang zh
```

检查器的 `--load` 只调用面板 view，不提供 panel data feed，因此会把 `accordion.items` 的动态绑定当作无样例数据；这是检查器的覆盖限制，不能据此判定 App 不支持动态项目。视图遵守 App 最多 8 组的限制，超过时保留 7 项并显示省略数量。插件自带的检查器需要 Node 22.19+；插件运行时本身声明 Node 18+。

## 版本

- `0.0.1`：首个面板 Demo，供本机检查入口、额度列表、进度显示、到期提示与手动刷新。
