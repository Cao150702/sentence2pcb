# 案例①：555 呼吸灯板（一句话 → 工程 → Gerber/BOM/坐标）

> 需求原句：「做一个 **5V 供电的 555 呼吸灯板**，LED 呼吸渐变。」
> 状态：**2026-12-09 CLI 最小闭环跑通**（原理图 → PCB → Gerber/BOM/贴片坐标，全程无人值守、未登录账号）。

## 电路与选型

经典 NE555 无稳态多谐振荡器驱动 LED：

| 位号 | 器件 | 立创编号 | 封装 | 作用 |
|---|---|---|---|---|
| U1 | NE555DR | C695838 | SOP-8 | 555 定时器 |
| R1 | 1kΩ (0603WAF1001T5E) | C21190 | R0603 | 放电回路限流 |
| R2 | 68kΩ (0603WAF6802T5E) | C23231 | R0603 | 充电电阻 |
| R3 | 470Ω (0603WAF4700T5E) | C23179 | R0603 | LED 限流 |
| C1 | 10µF (CL21A106KAYNNNE) | C15850 | C0805 | 定时电容 |
| C2 | 100nF (CC0603KRX7R9BB104) | C14663 | C0603 | CONT 去耦 |
| D1 | 红色 LED (KT-0603R) | C2286 | LED0603 | 呼吸灯 |

网络（7 个）：`5V / GND / OUT / THRES / DISCH / CONT / LED_A`。

## 结果

| 产物 | 文件 | 说明 |
|---|---|---|
| 工程 | [`project/一句话打样POC · 555呼吸灯.eprj3`](project/) | 嘉立创EDA 专业版 4.1.126，可直接打开 |
| 原理图 | [`screenshots/POC_SCH.png`](screenshots/POC_SCH.png) | 7 器件 + 20 个网络标签 |
| PCB | [`screenshots/POC_PCB.png`](screenshots/POC_PCB.png) | 26.0 × 27.1 mm，2 层，100% 布通（64 段线 + 11 过孔） |
| Gerber | [`output/POC_Gerber.zip`](output/POC_Gerber.zip) | 14 个文件：GTL/GBL/GTO/GBO/GTS/GBS/GTP/GKO/GDL/GDD + 2 钻孔 + 飞针 + 说明 |
| BOM | [`output/POC_BOM.csv`](output/POC_BOM.csv) | UTF-16LE + TAB，7 行，含 C 号 |
| 贴片坐标 | [`output/POC_PnP.csv`](output/POC_PnP.csv) | UTF-16LE + TAB，mm 单位 |
| 网表 | [`output/POC_NET.net`](output/POC_NET.net) | Protel 2.0，7 网络 |

质量检查：原理图 DRC 无 error（1 条 `ATTRMATCHCODE` 警告，见下）；PCB DRC **0 违规**；自动布线飞线剩 0。

## 复现步骤（CLI）

前提：安装嘉立创EDA 专业版 ≥ 4.1.126，CLI 在 app 包内：

```bash
B='/Applications/嘉立创EDA(专业版).app/Contents/MacOS/LCEDA-Pro'
```

1. **开一个干净的 EDA 实例**（只开一个，避免多实例抢桥）：
   ```bash
   pkill -x LCEDA-Pro; sleep 2
   "$B" open --path '<工程目录>/一句话打样POC · 555呼吸灯.eprj3'
   "$B" session list   # 记下 sessionId
   ```
2. **按序执行脚本**（每个脚本是一次 `invoke`，脚本里的绝对路径/工程 UUID 需按本机调整）：
   ```bash
   S=<sessionId>
   "$B" invoke --session "$S" --code-file scripts/poc-555/step1_create_proj.js
   "$B" invoke --session "$S" --code-file scripts/poc-555/step1b_cleanup.js
   "$B" invoke --session "$S" --code-file scripts/poc-555/step1c_cleanup2.js
   "$B" invoke --session "$S" --code-file scripts/poc-555/step2_build_sch.js
   "$B" invoke --session "$S" --code-file scripts/poc-555/step3_pcb_import.js
   "$B" invoke --session "$S" --code-file scripts/poc-555/step4_pcb_outline.js
   "$B" invoke --session "$S" --code-file scripts/poc-555/step5_autoroute_start.js
   "$B" invoke --session "$S" --code-file scripts/poc-555/step6_poll.js --args '{"jobId":"<上一步返回>"}'
   "$B" invoke --session "$S" --code-file scripts/poc-555/step7_drc_export.js
   "$B" invoke --session "$S" --code-file scripts/poc-555/step8_verify_tracks.js
   ```
   说明：`step1*` 是「建工程 + 清理默认板」，仓库里的 `project/` 已是完成态，只想复看结果可直接打开工程。
3. **预期结果**：每一步返回 `{"ok":true,...}`；`step2` 的网表应含 7 个网络；`step7` 的 `drcPass=true`，并在工程目录生成 Gerber/BOM/PnP/截图。

## 已知注意点

- `getGerberFile('POC_Gerber')` 落盘文件**没有 `.zip` 扩展名**，本仓库已重命名。
- BOM 与坐标的 `csv` 实际是 **UTF-16LE + TAB**，用 Excel 直接打开正常，代码解析需按 `b"\xff\xfe"` 解码。
- 原理图 DRC 有 1 条 `ATTRMATCHCODE` 警告（C2 属性与库不完全一致），属警告级、不阻断导出；后续在 Skill 里用属性模板对齐消除。
- 会话可能在空闲 2–4 分钟后失效；脚本按「大步骤一次 invoke」设计，重开工程后从未完成的步骤继续即可。
- 本案例只做到制造文件，**没有**执行任何下单/付款动作。
