# 案例④：NE555 + 电位器 PWM 调光 LED 板（模板清场复跑）

> 需求原句：「做一个 **NE555 + 电位器 PWM 调光的 LED 板**，USB-C 5V 供电。」
> 状态：**2026-12-09 用 [`skill/templates/`](../../skill/templates/) 四个模板从全新空白工程一次闭环**（建工程 → 原理图 → 转 PCB → 自动布局 → 板框 → 自动布线 → PCB DRC 0 违规 → Gerber/BOM/坐标/网表 + 双截图），全程无人值守、未登录账号。
> 本案例是「模板清场复跑」验证板：除四个模板与 `scripts/eda.sh` 外，**没有复用任何旧案例脚本**；跑通过程中修掉的模板缺陷见 [SKILL.md 失败处理表](../../skill/SKILL.md#5-失败处理)。

## 设计单（Phase 0）

```json
{
  "function": "NE555 无稳态振荡 + 电位器调 CONT 电压的 PWM 调光 LED",
  "supply": "USB-C 5V 受电（sink，CC1/CC2 各 5.1kΩ 下拉）",
  "blocks": [
    {"type": "input", "part": "TYPE-C-31-M-12 + 5.1k×2 + 10µF/100nF"},
    {"type": "timer", "part": "NE555DR 无稳态（R_A=R_B=1kΩ，C=100nF）"},
    {"type": "duty-control", "part": "10kΩ 3314G 微调电位器分压 → CONT 脚 5"},
    {"type": "switch", "part": "AO3400A N-MOSFET 低边开关"},
    {"type": "load", "part": "KT-0603W 白色 LED + 120Ω 限流"}
  ],
  "io": ["LED（PWM 调光）"],
  "constraints": {"layers": 2, "board_mm": "自动（封装整体包围盒 + 60mil）"}
}
```

## 电路与选型

- **供电**：USB-C 5V 受电。CC1/CC2 各 5.1kΩ 下拉（R1/R2）是 USB-C sink 取 5V 的必需配置；D+/D−/SBU 全 NC。输入 C1=10µF + C2=100nF。
- **555 无稳态**：R3=1kΩ（VCC→DIS 脚 7）、R4=1kΩ（DIS→THRES 脚 6 + TRIG 脚 2 短接）、C3=100nF（TIM→GND）；RESET 脚 4 接 VBUS。
- **PWM 调光方法（核心）**：电位器**不串在 LED 回路**，而是接在 CONT 脚 5 上做分压——`VBUS —R5 470Ω— RV1 10kΩ —R6 470Ω— GND`，滑臂接 CONT，C4=100nF 去耦。555 的两个比较阈值变成 `V_CONT` 与 `V_CONT/2`，于是充电时间随 CONT 变化、放电时间不变，占空比被连续调节：
  - `t_low = ln2 · R4 · C3 ≈ 69.3 µs`（固定）
  - `t_high = (R3+R4) · C3 · ln((VCC − V_CONT/2) / (VCC − V_CONT))`
  - CONT 可调范围 ≈ **0.21–4.79 V**（470Ω 两端限位防止拧到头）→ 占空比 ≈ **6%–88%**，频率 ≈ **1.8–13.6 kHz**（555 PWM 调 CONT 的占空比与频率天然联动，属正常特性）。
- **输出级**：OUT 脚 3 → R7=1kΩ 栅极串联电阻 → Q1 AO3400A 低边开关；D1 白色 0603 LED 阳极经 R8=120Ω 到 VBUS，阴极接 Q1 漏极。5V 下 LED 峰值电流 ≈ (5−3.0)/120 ≈ **16 mA**，平均电流随占空比 1–15 mA。
- **引脚全部取自系统库真实数据**（`probe_pins` 实读）：NE555DR SOP-8、3314G 三脚微调、AO3400A SOT-23、KT-0603W 0603 LED、TYPE-C-31-M-12 16P 母座，**未编造任何引脚**。

## 器件表（17 器件 / 11 个 BOM 行）

| 位号 | 器件 | 立创编号 | 封装 | 作用 |
|---|---|---|---|---|
| J1 | TYPE-C-31-M-12 | C165948 | USB-C 16P 母座 | 5V 输入 |
| R1,R2 | 5.1kΩ (0603WAF5101T5E) | C23186 | R0603 | CC1/CC2 下拉，Sink 取 5V（必需） |
| C1 | 10µF (CL21A106KAYNNNE) | C2980800* | C0805 | 输入电容 |
| C2 | 100nF (CC0603KRX7R9BB104) | C14663 | C0603 | 输入去耦 |
| U1 | NE555DR | C695838 | SOP-8 | 555 定时器 |
| R3,R4,R7 | 1kΩ (0603WAF1001T5E) | C21190 | R0603 | 充/放电电阻、栅极串联 |
| C3,C4 | 100nF (CC0603KRX7R9BB104) | C14663 | C0603 | 定时电容、CONT 去耦 |
| R5,R6 | 470Ω (0603WAF4700T5E) | C23179 | R0603 | 分压两端限位 |
| RV1 | 3314G-1-103E（10kΩ 微调） | C780220 | RES-ADJ-SMD_3314G | 占空比调节 |
| Q1 | AO3400A | C700953 | SOT-23-3 | N-MOSFET 低边开关 |
| R8 | 120Ω (0603WAF1200T5E) | C22787 | R0603 | LED 限流 |
| D1 | KT-0603W | C2290 | LED0603（白） | PWM 调光 LED |

\* `CL21A106KAYNNNE` 在本库解析到变体 C2980800（制造商/数据手册为空），同案例②③。

网络（13 个）：`GND / VBUS / CC1N / CC2N / TIM / OUT / CONT / DIS / CTA / CTB / GATE / LEDK / LEDA`，共 **50 个引脚归属**；J1 的 SBU1/SBU2/DP1/DP2/DN1/DN2 共 6 脚 NC。

## 结果

| 产物 | 文件 | 说明 |
|---|---|---|
| 工程 | [`project/一句话打样案例4 · NE555 PWM调光LED板.eprj3`](project/) | 嘉立创EDA 专业版 4.1.126 文件夹化工程，可直接打开 |
| 原理图 | [`screenshots/CASE4_SCH.png`](screenshots/CASE4_SCH.png) | 17 器件 + 50 个网络标签 + 6 个 NC 标记 |
| PCB | [`screenshots/CASE4_PCB.png`](screenshots/CASE4_PCB.png) | **35.4 × 18.3 mm**，2 层，100% 布通（160 段线：顶层 135 + 底层 25；12 过孔） |
| Gerber | [`output/CASE4_Gerber.zip`](output/CASE4_Gerber.zip) | 15 个文件：GTL/GBL/GTO/GBO/GTS/GBS/GTP/GKO/GDL/GDD + 3 钻孔（PTH/NPTH/Via）+ 飞针 + 说明 |
| BOM | [`output/CASE4_BOM.csv`](output/CASE4_BOM.csv) | UTF-16LE + TAB，11 行，每行含 C 号 |
| 贴片坐标 | [`output/CASE4_PnP.csv`](output/CASE4_PnP.csv) | UTF-16LE + TAB，17 行（=17 器件），mm 单位 |
| 网表 | [`output/CASE4_NET.net`](output/CASE4_NET.net) | Protel 2.0，13 网络 / 50 引脚 |

质量检查：原理图 DRC **无 error**（1 条 `ATTRMATCHCODE` 警告，涉及 C2/C3/C4）；PCB DRC **0 违规**；自动布线后飞线剩 **0**。

## 复现步骤（纯模板 + eda.sh）

前提与案例①②相同（专业版 ≥ 4.1.126，所有调用经 `scripts/eda.sh` 统一 TMPDIR，只开一个实例）。参数 JSON 已放在 [`args/`](args/)：

```bash
S=<sessionId>
scripts/eda.sh invoke --session "$S" --code-file skill/templates/create_project.js \
  --args "$(cat examples/555-pwm-dimmer/args/1_create.json)"

# 2_schematic.json 里 outDir 是占位符，先改成你的导出目录
scripts/eda.sh invoke --session "$S" --code-file skill/templates/build_schematic.js \
  --args "$(cat examples/555-pwm-dimmer/args/2_schematic.json)"

# 3_pcb.json / 4_export.json 里的 pcbUuid 用建工程返回的 pcbUuid 替换
scripts/eda.sh invoke --session "$S" --timeout 900000 --code-file skill/templates/pcb_flow.js \
  --args "$(cat examples/555-pwm-dimmer/args/3_pcb.json)"

scripts/eda.sh invoke --session "$S" --code-file skill/templates/export_all.js \
  --args "$(cat examples/555-pwm-dimmer/args/4_export.json)"
```

大板/慢机建议把 `pcb_flow.js` 拆成 `stage:"prepare"` → `stage:"route"` → `stage:"finish"` 三次 invoke（21 器件的案例③ v2 一次性 invoke 超过客户端预算，就是靠 `finish` 阶段挂接收尾的；本案例 17 器件一次跑完约 49s）。工程里的 `project/` 已是完成态，只想复看可直接打开。

## 已知注意点（本案例新增）

- **`create_project.js` 的默认文档是异步出现的**：全新 EPRJ3 工程 open 后，编辑器会延迟创建默认 Board1/Schematic1/PCB1/Panel1；旧的「一次性删除」会扑空，最终树里出现两个 Board、两个图页。v0.3 模板改为「settle 轮询 + 两轮静默 + 最终清扫 + 断言恰好 1 Board/1 Page」。
- **`build_schematic.js` 只增不改**：本案例第一次 build 在预检阶段因 C2 的 VBUS label stub 正好压到 Q1 的 GND 引脚而中止，此时 17 个器件已全部放下；直接重跑会叠加第二套器件并把网络并成 `$1Nxx`。v0.3 模板加了「非空图页即抛错」守卫，恢复办法是 `create_project.js --args '{"projectUuid":"<uuid>"}'` 原地重置工程（CLI 的 `dmt_Project.deleteProject` 恒返回 false，删不掉工程，只能复用+清空）。
- **电位器调光接法**：CONT 调制法占空比与频率联动（6%–88% ↔ 1.8–13.6 kHz），若需要恒频 PWM 应换用 CMOS 555（如 TLC555）或改用比较器+固定频率方案，本案例按「一句需求」保持最简 555 方案。
- 其余与案例②③相同：`ULTRA_FAST` 布线引擎质量差（模板默认经典 `COMPLETION`）；`getAutoJobStatus` 返回 `state` 字段；BOM/PnP 为 UTF-16LE + TAB；Gerber 落盘需自行补 `.zip` 扩展名（`export_all.js` 已处理）；会话空闲 2–4 分钟失效。
- 本案例只做到制造文件，**没有**执行任何下单/付款动作。
