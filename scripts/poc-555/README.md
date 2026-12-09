# poc-555 · 案例①的执行脚本

这些是 2026-12-09 实际跑通案例①（555 呼吸灯）用的 CLI 脚本，按顺序执行即可复现。每个脚本都是一次 `invoke` 的函数体（`return` 的对象会作为 `value` 输出，可存成证据 JSON）。

| 脚本 | 作用 |
|---|---|
| `step1_create_proj.js` | 新建 `.eprj3` 工程 + 原理图/PCB/板子 |
| `step1b_cleanup.js` | 删除自动生成的默认 Board1 |
| `step1c_cleanup2.js` | 删除默认板残留的原理图/PCB/Panel |
| `step2_build_sch.js` | 放 7 个器件 + 20 个网络标签，保存、DRC、导出网表/BOM/PNG |
| `step3_pcb_import.js` | 打开 PCB，`importChanges(force)` 导入封装并保存 |
| `step4_pcb_outline.js` | 按器件焊盘包围盒计算并绘制板框（layer 11） |
| `step5_autoroute_start.js` | 启动极速自动布线作业（ULTRA_FAST） |
| `step6_poll.js` | 轮询作业状态（需 `--args '{"jobId":"..."}'`） |
| `step7_drc_export.js` | PCB DRC + 导出 Gerber/BOM/坐标/截图 |
| `step8_verify_tracks.js` | 核验线/过孔/飞线并保存 |

运行方式：

```bash
B='/Applications/嘉立创EDA(专业版).app/Contents/MacOS/LCEDA-Pro'
"$B" open --path '<工程>.eprj3'
S=$("$B" session list | python3 -c 'import json,sys;print(json.load(sys.stdin)["value"][0]["sessionId"])')
"$B" invoke --session "$S" --code-file scripts/poc-555/step2_build_sch.js
```

注意：
- 脚本里写死了本机的工程目录、工程 UUID 与位号，复现到新机器前先改这些常量；
- `step1` 系列只在第一次建工程时执行，直接用仓库里的 `project/` 可跳过；
- 会话闲太久会失效，重开工程后从未完成的步骤继续即可。
