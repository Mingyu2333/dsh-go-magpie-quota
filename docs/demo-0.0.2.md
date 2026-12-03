# Demo 0.0.2：手机测试指引与验证记录

本机（开发机）不能运行 dsh-go，所以 0.0.2 的定位是：**把真机核验需要的信息一次性带出来**。做法是加运行日志 + 用 GitHub Actions 打包，手机下载安装后按下面的清单点一遍，把日志贴回来即可。

## 一、这一版改了什么

| 项 | 0.0.1 | 0.0.2 |
|---|---|---|
| 诊断 | 无 | 运行日志面板（环形 120 条）+ 一键复制 |
| 刷新标记 | `Set`，一次性，无过期 | `Map`，带 120 秒 TTL，过期记录 `flag=expired` |
| 失败显示 | 本地化文案 | 文案 + 短错误码（如 `[ECONNREFUSED]`、`[http-500]`） |
| 打包 | 手工 | GitHub Actions：测试 + 检查器 + `tgz`/`zip` 作为构建产物 |

额度读取口径、百分比规则、8 组上限、缓存与错误语义**没有变化**，仍是 0.0.1 的约定。

## 二、安装

1. 打开 [Actions · demo-build](https://github.com/Mingyu2333/dsh-go-magpie-quota/actions/workflows/demo-build.yml)，进最近一次成功运行，在页面底部 **Artifacts** 下载 `local-magpie-quota-package.zip`，解开后取 `local-magpie-quota-0.0.2.tgz`（备用：`local-magpie-quota-0.0.2.zip`；同目录还有 `check.txt` 是检查器原始输出）。
2. App「设置」里打开「访问手机文件」，这样本机环境里能看到 `/sdcard/Download/`。
3. 在 App 的「终端」里：

   ```sh
   dsh plugin --profile web add /sdcard/Download/local-magpie-quota-0.0.2.tgz
   ```

   装过 0.0.1 的话，先 `dsh plugin --profile web remove local-magpie-quota` 再装，避免旧目录链接残留。
4. App「引擎」页 **重启引擎**（`lib/` 是新代码，不重启不会加载）。
5. 打开任意对话 → 详情 → 插件页签，应能看到两个原生面板：**Magpie额度**、**运行日志**。

## 三、测试清单

按顺序点，把「实测」一列的结果（或直接贴日志）发回来。

| # | 步骤 | 期望 |
|---|---|---|
| 1 | 看输入框上方 | 状态条显示「Magpie余额」，点按能打开额度面板 |
| 2 | 首次打开额度面板 | 状态是「尚未读取额度…」，不自动发请求；日志里出现 `panel.open … cache=empty-cache` 与 `refresh.consume flag=none` |
| 3 | 点「手动刷新」 | 先变「正在读取 Magpie…」，随后出现额度分组；或出现明确的失败文案 + 错误码 |
| 4 | 打开运行日志，看刷新链路 | 依次出现 `refresh.request` → `panel.close` → `panel.open` → `refresh.consume flag=fresh` → `fetch.start` → `fetch.ok`（**关键**：有没有 `flag=fresh` 这一条） |
| 5 | 分组默认收起 | 每组折叠，摘要含剩余额度／余额；8 项以内全显示，超过 8 项时最后一组是「部分项目…」 |
| 6 | 展开一组 | 进度条（已用）、剩余百分比、额度重置时间；有 `runsOutAt` 时出现到期 callout |
| 7 | 停掉 Magpie 网关再点刷新 | 显示「读取失败…[ECONNREFUSED]」这类文案，**旧数据仍在**，不变成 0 |
| 8 | 点「复制日志」 | 出现「日志已复制」，粘贴回来的内容就是第 4 步那些行 |

第 4 步是这一版最重要的一条：如果只看到 `refresh.request` 而后面没有 `refresh.consume flag=fresh`，说明目标 App 版本在动作后**没有**重建面板数据订阅——那 0.0.1 的刷新在新版 App 上其实是坏的，后续节流方案也只能改成「动作内直接查询 + 延后效果」。日志会把这个结论钉死，不用猜。

## 四、把日志带回来的两种方式

1. **面板内**：运行日志 → 「复制日志」，粘贴到聊天里。只含代码、计数、状态码与耗时。
2. **引擎日志**：在终端 `export MAGPIE_QUOTA_LOG=1` 后重启引擎，同样内容会镜像到引擎日志（App「设置 › 插件 › 已安装 › 本插件 » 引擎日志」）。适合你看不到面板时的兜底。

日志里**不应**出现账户名、额度金额、响应正文或会话 ID。如果出现了，属于缺陷，请立刻告诉我。

## 五、已知限制（不要当成新问题）

- 检查器会把 `data.sections` / `data.lines` 的动态绑定报成「没有一项能画」，因为 `--load` 不订阅面板数据；CI 里该步骤是 `continue-on-error`，结果写在 job summary 与产物里的 `check.txt`。
- 聊天活动触发刷新 + 5 分钟节流、显示／隐藏偏好、状态条模型名、本轮 token、跨重启缓存都还没做。
- 缓存仍在引擎进程内，重启引擎后回到「尚未读取」。

## 六、本机侧验证记录

- 开发机：Windows 11 + Node v24.22.0；`dsh-go` 与 dsh-go App 均**不可运行**，因此没有本机实机结果。
- 离线测试：`test/normalize.test.mjs` 7 项 + `test/log.test.mjs` 7 项，共 14 项通过（逐个文件直接运行，因为本机沙箱禁止 `node --test` 的 spawn）。
- 原生界面检查：交给 CI（`.github/workflows/demo-build.yml`）跑 dsh-go 的 `sdk/plugin-kit/bin/check.mjs --load`，结果见该次运行的 job summary。
- 真机核验：**未完成**，等第三节清单的结果。

## 七、打包流水线

`.github/workflows/demo-build.yml`：

1. `npm test`（Node 24）
2. 稀疏 checkout `ccch1mneyyy/dsh-go` 的 `sdk/plugin-kit`，跑 `check.mjs --load --lang zh`
3. `npm pack` 生成 `local-magpie-quota-0.0.2.tgz`，另出解压即用的目录 zip
4. 连同 `check.txt` 一起上传为这一轮运行的构建产物（Artifacts），不发布 Release
