# 案例②：Type-C 锂电 555 呼吸灯（USB-C 5V → TP4056 充电 → DW01 保护 → 555 呼吸灯）

> 需求原句：「做一个 **Type-C 供电、3.7V 锂电池充放电、555 呼吸灯的小板**。」
> 状态：**2026-12-09 CLI 闭环跑通**（新建空白工程 → 原理图+网络标签 → 原理图 DRC → 转 PCB → 自动布局 → 板框 → 自动布线 → PCB DRC 0 违规 → Gerber/BOM/坐标/网表导出，全程无人值守、未登录账号）。

## 设计说明

- **功能**：USB-C 输入 5V 给 3.7V 单节锂电池恒流充电（约 1A）+ DW01 过充/过放/过流保护；电池直接给 NE555 无稳态振荡器供电，驱动蓝色 LED 约 1Hz 呼吸闪烁；两颗 LED 分别指示「充电中」「已充满」。
- **供电链**：`USB-C 5V(CC 5.1k×2 下拉)` → `TP4056 线性充电(TEMP 接地禁用温检, CE 常使能)` → `DW01 + 8205A 双 NMOS 保护(电池负 BATN → 系统 GND)` → `XH-2A 锂电接口`；`VBAT` 同时供 555。
- **555 呼吸参数**：R7=1kΩ（放电）、R8=68kΩ（充电）、C4=10µF →
  f ≈ 1.44 / ((R7 + 2·R8)·C4) ≈ **1.05 Hz**，占空比 ≈ (R7+R8)/(R7+2·R8) ≈ **50.4%**；
  OUT 经 R9=470Ω 限流驱动 D3（蓝），CONT 用 C6=100nF 去耦，RESET 接 VBAT。
- **板框/层数**：自动布局后按焊盘包围盒 + 余量生成，**55.6 × 34.5 mm**，2 层（Top/Bottom），2 层均参与自动布线。

## 器件表（24 器件 / 17 个 BOM 行）

| 位号 | 器件 | 立创编号 | 封装 | 作用 |
|---|---|---|---|---|
| J1 | TYPE-C-31-M-12 | C165948 | USB-C 16P 母座 | 5V 输入 |
| R2,R3 | 5.1kΩ (0603WAF5101T5E) | C23186 | R0603 | CC1/CC2 下拉，Sink 识别 5V |
| U1 | TP4056-42-ESOP8 | C16581 | ESOP-8 | 线性锂电充电（1A） |
| R4 | 1.2kΩ (0603WAF1201T5E) | C22765 | R0603 | PROG：充电电流 ≈ 1200/1.2k = 1A |
| C1 | 10µF (CL21A106KAYNNNE) | C2980800* | C0805 | 充电输入电容 |
| C2 | 100nF (CC0603KRX7R9BB104) | C14663 | C0603 | 输入去耦 |
| R5 | 1kΩ (0603WAF1001T5E) | C21190 | R0603 | 充电指示限流 |
| D1 | 红色 LED (KT-0603R) | C2286 | LED0603 | 充电中（CHRG# 低有效） |
| R6 | 1kΩ (0603WAF1001T5E) | C21190 | R0603 | 充满指示限流 |
| D2 | 绿色 LED (KT-0603G) | C12624 | LED0603 | 已充满（STDBY# 低有效） |
| U2 | DW01 | C359989 | SOT-23-6 | 单节锂电保护 |
| Q1 | 8205A | C181100 | TSSOP-8 | 双 NMOS 保护开关 |
| R1 | 100Ω (0603WAF1000T5E) | C22775 | R0603 | DW01 VDD RC 滤波 |
| C5 | 100nF (CC0603KRX7R9BB104) | C14663 | C0603 | DW01 VDD 滤波 |
| C3 | 10µF (CL21A106KAYNNNE) | C2980800* | C0805 | 电池侧去耦 |
| CN1 | XH-2A | C2908600 | XH-2.5-2P 卧贴 | 3.7V 锂电接口 |
| U3 | NE555DR | C695838 | SOP-8 | 555 定时器（VBAT 供电） |
| R7 | 1kΩ (0603WAF1001T5E) | C21190 | R0603 | 放电电阻 |
| R8 | 68kΩ (0603WAF6802T5E) | C23231 | R0603 | 充电电阻 |
| C4 | 10µF (CL21A106KAYNNNE) | C2980800* | C0805 | 定时电容 |
| C6 | 100nF (CC0603KRX7R9BB104) | C14663 | C0603 | CONT 去耦 |
| R9 | 470Ω (0603WAF4700T5E) | C23179 | R0603 | 呼吸灯限流 |
| D3 | 蓝色 LED (KT-0603B) | C2288 | LED0603 | 呼吸灯 |

\* `CL21A106KAYNNNE` 在本库解析到变体 C2980800（制造商/数据手册为空）；C15850 为同规格另一变体。见「已知注意点」。

网络（20 个）：`GND / VBUS / CC1N / CC2N / VBAT / PROG / CHGK / LEDSK / CHGA / LEDSA / VDDF / BATN / G1N / G2N / CD / TIM / OUT555 / CONT555 / DISCH555 / LED555A`。
保护链：`BATN`=电池负（B-），`CD`=8205A 共漏，`GND`=系统负（P-）；DW01 VDD 经 R1/C5 取自 VBAT。

## 结果

| 产物 | 文件 | 说明 |
|---|---|---|
| 工程 | [`project/一句话打样案例2 · Type-C锂电555呼吸灯.eprj3`](project/) | 嘉立创EDA 专业版 4.1.126 文件夹化工程，可直接打开 |
| 原理图 | [`screenshots/CASE2_SCH.png`](screenshots/CASE2_SCH.png) | 24 器件 + 79 个网络标签 + 6 个 NC 标记 |
| PCB | [`screenshots/CASE2_PCB.png`](screenshots/CASE2_PCB.png) | 55.6 × 34.5 mm，2 层，100% 布通（284 段线 + 21 过孔） |
| Gerber | [`output/CASE2_Gerber.zip`](output/CASE2_Gerber.zip) | 15 个文件：GTL/GBL/GTO/GBO/GTS/GBS/GTP/GKO/GDL/GDD + 3 钻孔（PTH/NPTH/Via）+ 飞针 + 说明 |
| BOM | [`output/CASE2_BOM.csv`](output/CASE2_BOM.csv) | UTF-16LE + TAB，17 行，每行含 C 号 |
| 贴片坐标 | [`output/CASE2_PnP.csv`](output/CASE2_PnP.csv) | UTF-16LE + TAB，24 行（=24 器件），mm 单位 |
| 网表 | [`output/CASE2_NET.net`](output/CASE2_NET.net) | Protel 2.0，20 网络 |

质量检查：原理图 DRC 无 error（1 条 `ATTRMATCHCODE` 警告，涉及 C2/C5/C6）；PCB DRC **0 违规**；自动布线后飞线剩 **0**。

## 复现步骤（CLI）

前提与案例①相同（专业版 ≥ 4.1.126，CLI 在 app 包内，所有调用需经 `scripts/eda.sh` 统一 TMPDIR）。

```bash
S=<sessionId>
scripts/eda.sh invoke --session "$S" --code-file scripts/case2/s1_create.js      # 新建空白工程
scripts/eda.sh invoke --session "$S" --code-file scripts/case2/s1c_reset.js      # 清默认板并重建 Sch/Pcb/Board
scripts/eda.sh invoke --session "$S" --code-file scripts/case2/s2_build_sch_v2.js # 24 器件 + 79 网络标签（含防冲突预检）
scripts/eda.sh invoke --session "$S" --code-file scripts/case2/s3_pcb_import.js  # 原理图转 PCB
scripts/eda.sh invoke --session "$S" --code-file scripts/case2/s4_autolayout.js  # 自动布局（作业模型）
scripts/eda.sh invoke --session "$S" --code-file scripts/case2/s5_outline.js     # 按焊盘包围盒画板框
scripts/eda.sh invoke --session "$S" --code-file scripts/case2/s6c_reroute_completion.js  # 清线 + 经典引擎自动布线
scripts/eda.sh invoke --session "$S" --code-file scripts/case2/s6b_poll.js --args '{"jobId":"<上一步返回>"}'
scripts/eda.sh invoke --session "$S" --code-file scripts/case2/s7_drc_export.js  # DRC 0 违规 + 导出
```

脚本内绝对路径/工程 UUID 需按本机调整；仓库里的 `project/` 已是完成态，可直接打开复看。

## 已知注意点（本案例新增）

- **极速布线引擎不保证质量**：`EPCB_AutoRoutingOptimization.ULTRA_FAST` 首跑留下 2 条飞线 + 9 个 DRC 违规（Clearance/Connection，集中在 Type-C 焊盘与槽孔附近）。改用经典引擎 `optimization: COMPLETION`（作业模型，45°）后 0 违规、0 飞线。
- **网络标签自动生成 30 单位短线（stub）**：`addNetLabel` 从引脚沿方向自动画 30 单位引线，若与其他网络的引线/引脚重叠会报「网络名冲突」。案例脚本内置几何预检（stub 线段两两求交）后再落标签。
- `getAutoJobStatus` 返回 `{state}`（queued/running/completed/failed/canceled），不是 `status`。
- 原理图 DRC 的 `ATTRMATCHCODE` 警告（C2/C5/C6）属警告级，不阻断导出。
- `getGerberFile()` 落盘文件**没有 `.zip` 扩展名**（本仓库已重命名）；BOM/PnP 的 `csv` 实为 **UTF-16LE + TAB**。
- `CL21A106KAYNNNE` 解析到 C2980800 变体，BOM 中制造商/数据手册为空，不影响下单（同型号可购）；如需完整字段可换 C15850 变体。
- 会话空闲 2–4 分钟会失效；脚本按「大步骤一次 invoke」设计。
- 本案例只做到制造文件，**没有**执行任何下单/付款动作。
