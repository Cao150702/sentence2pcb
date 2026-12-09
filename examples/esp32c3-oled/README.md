# 案例③：USB-C 供电的 ESP32-C3 + 0.96 寸 I2C OLED 显示小板

> 需求原句：「做一个 **USB-C 供电的 ESP32-C3 + 0.96 寸 I2C OLED 显示小板**。」
> 状态：**2026-12-09 CLI 闭环跑通**（新建空白工程 → 原理图+网络标签 → 原理图 DRC → 转 PCB → 自动布局 → 板框 → 自动布线 → PCB DRC 0 违规 → Gerber/BOM/坐标/网表导出，全程无人值守、未登录账号）。

## 设计说明

- **功能**：USB-C 5V 输入，AMS1117-3.3 LDO 稳压到 3.3V 给 ESP32-C3-MINI-1 模组供电；模组通过 I2C（IO4=SDA / IO5=SCL，4.7k 上拉）驱动 0.96 寸 4 线 OLED 模块；EN 复位（RC + 按键）与 BOOT（IO9，10k 上拉 + 按键）两个按键可手动进入下载模式。
- **供电链**：`USB-C 5V(VBUS)` → `AMS1117-3.3(VIN)` → `3V3` → 模组 3V3 引脚 + OLED VCC。输入侧 C1=10µF + C2=100nF，输出侧 C3=22µF + C4/C5=100nF 去耦。
- **USB-C 只做供电（sink）**：CC1/CC2 各 5.1kΩ 下拉到 GND——这是 USB-C sink 获取 5V 的**必需**配置，无法省略（省掉后 CC 源型充电器/PD 电源不会给电）。本板不含 USB 数据（D+/D- NC），也未放 USB-UART 桥；烧录需外接 USB-TTL 到模组 U0TXD/U0RXD（当前版本未引出，见「已知注意点」）。
- **引脚全部取自系统库真实数据**：ESP32-C3-MINI-1（C5290152）脚位经 `lib_Symbol.getGeometry` 实读：3V3=脚3、EN=脚8、IO4=脚18、IO5=脚19、IO9=脚23、GND=脚1/2/11/14/36–53（共 22 个），其余 26 个功能脚 NC。**未编造任何引脚**。
- **EN/BOOT 电路**：EN 10k 上拉（R3）+ 1µF 下拉（C6）+ 按键 SW1 到 GND；BOOT=IO9 10k 上拉（R6）+ 按键 SW2 到 GND。按键用 TS-1187A 对角接法（1→信号、4→GND），2/3 脚 NC。
- **I2C**：SDA=IO4、SCL=IO5，R4/R5=4.7kΩ 上拉到 3V3；IO18/IO19（USB D-/D+）留空未用。
- **板框/层数**：按**器件整体包围盒**（封装 fullBBox，含丝印/焊盘/3D 轮廓）+ 60mil 余量生成，**63.3 × 59.9 mm**，2 层（Top/Bottom），2 层均参与自动布线。

## 器件表（18 器件 / 12 个 BOM 行）

| 位号 | 器件 | 立创编号 | 封装 | 作用 |
|---|---|---|---|---|
| J1 | TYPE-C-31-M-12 | C165948 | USB-C 16P 母座 | 5V 输入 |
| R1,R2 | 5.1kΩ (0603WAF5101T5E) | C23186 | R0603 | CC1/CC2 下拉，Sink 取 5V（必需） |
| C1 | 10µF (CL21A106KAYNNNE) | C2980800* | C0805 | LDO 输入电容 |
| C2 | 100nF (CC0603KRX7R9BB104) | C14663 | C0603 | 输入去耦 |
| U1 | AMS1117-3.3 | C6186 | SOT-223-3 | 5V→3.3V LDO |
| C3 | 22µF (CL21A226MAQNNNE) | C45783 | C0805 | LDO 输出电容 |
| C4,C5 | 100nF (CC0603KRX7R9BB104) | C14663 | C0603 | 3V3 去耦 |
| U2 | ESP32-C3-MINI-1 | C5290152 | WIFIM-SMD_ESP32-C3-MINI-1 | WiFi/BLE 模组 |
| R3 | 10kΩ (0603WAF1002T5E) | C25804 | R0603 | EN 上拉 |
| C6 | 1µF (CL10A105KB8NNNC) | C15849 | C0603 | EN 复位延时 |
| SW1 | TS-1187A-B-A-B | C318884 | SW-SMD_4P | EN 复位按键 |
| SW2 | TS-1187A-B-A-B | C318884 | SW-SMD_4P | BOOT(IO9) 按键 |
| R6 | 10kΩ (0603WAF1002T5E) | C25804 | R0603 | BOOT 上拉 |
| R4,R5 | 4.7kΩ (0603WAF4701T5E) | C23162 | R0603 | I2C 上拉（SDA/SCL） |
| OLED1 | 0.96OLED_4P_MODULE_JX | C9900004566 | 0.96OLED_4P | 0.96 寸 I2C OLED |

\* `CL21A106KAYNNNE` 在本库解析到变体 C2980800（制造商/数据手册为空），同案例②。见「已知注意点」。

网络（9 个）：`GND / VBUS / CC1N / CC2N / 3V3 / EN / BOOTN / SDA / SCL`，共 73 个引脚归属。
GND 网络包含 ESP32-C3-MINI-1 全部 22 个 GND 脚（1/2/11/14/36–53），USB-C 屏蔽/外壳脚也接地。

## 结果

| 产物 | 文件 | 说明 |
|---|---|---|
| 工程 | [`project/一句话打样案例3 · ESP32-C3 OLED小板.eprj3`](project/) | 嘉立创EDA 专业版 4.1.126 文件夹化工程，可直接打开 |
| 原理图 | [`screenshots/CASE3_SCH.png`](screenshots/CASE3_SCH.png) | 18 器件 + 73 个网络标签 + 36 个 NC 标记 |
| PCB | [`screenshots/CASE3_PCB.png`](screenshots/CASE3_PCB.png) | 63.3 × 59.9 mm，2 层，100% 布通（194 段线 + 2 过孔） |
| Gerber | [`output/CASE3_Gerber.zip`](output/CASE3_Gerber.zip) | 15 个文件：GTL/GBL/GTO/GBO/GTS/GBS/GTP/GKO/GDL/GDD + 3 钻孔（PTH/NPTH/Via）+ 飞针 + 说明 |
| BOM | [`output/CASE3_BOM.csv`](output/CASE3_BOM.csv) | UTF-16LE + TAB，12 行，每行含 C 号 |
| 贴片坐标 | [`output/CASE3_PnP.csv`](output/CASE3_PnP.csv) | UTF-16LE + TAB，18 行（=18 器件），mm 单位 |
| 网表 | [`output/CASE3_NET.net`](output/CASE3_NET.net) | Protel 2.0，9 网络 |

质量检查：原理图 DRC 无 error（1 条 `ATTRMATCHCODE` 警告，涉及 C2/C4/C5/U2）；PCB DRC **0 违规**；自动布线后飞线剩 **0**。

## 复现步骤（CLI）

前提与案例①②相同（专业版 ≥ 4.1.126，CLI 在 app 包内，所有调用需经 `scripts/eda.sh` 统一 TMPDIR）。

```bash
S=<sessionId>
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/p0_probe.js          # 预检：12 种器件解析 + 引脚几何
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s1_create.js         # 新建空白工程
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s1c_reset.js         # 清默认板并重建 Sch/Pcb/Board
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s2_build_sch.js      # 18 器件 + 73 网络标签（含防冲突预检）
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s3_pcb_import.js     # 原理图转 PCB
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s4_autolayout.js     # 自动布局（作业模型）
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s5_outline.js        # 初版板框（仅焊盘包围盒，会偏小）
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s5c_outline3.js      # 终版板框（封装整体包围盒，推荐）
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s6_autoroute_start.js # 清线 + 经典引擎自动布线
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s6b_poll.js --args '{"jobId":"<上一步返回>"}'
scripts/eda.sh invoke --session "$S" --code-file scripts/case3/s7_drc_export.js     # DRC 0 违规 + 导出
```

脚本内绝对路径/工程 UUID 需按本机调整；仓库里的 `project/` 已是完成态，可直接打开复看。

## 已知注意点（本案例新增）

- **自动布局只考虑焊盘，不考虑模组/模块本体**：ESP32-C3-MINI-1（约 14.4×17.3mm）和 OLED 模块（约 30.3×29.2mm）的本体远大于焊盘。按「焊盘包围盒 + 余量」生成的板框会让 OLED1 本体悬出板外。终版 `s5c_outline3.js` 改为**逐器件取封装 fullBBox**（含丝印与 3D 轮廓），按旋转角变换四角后求并集再 +60mil。
- **PCB 里 `getState_Footprint()` 拿到的是工程内副本**：其 `lib_Footprint.getGeometry` 返回 `undefined`。必须 `comp.getState_Component().uuid.name` → `lib_Device.search(name)` → `dev.footprint`（系统库 UUID）→ `lib_Footprint.getGeometry` 才能读到 `fullBBox/bodyBBox/pads`。
- **删器件≠清标签**：`sch_PrimitiveComponent.delete` 不会删除该器件自动生成的网络标签 30 单位 stub 引线；反复重建会让新旧标签合并成 `$1Nxx` 报 `ONENETNAME`。重建原理图前应整工程重置（`s1c_reset.js`），或先逐个 `sch_SourcePrimitiveAttribute.removeNetLabel`。
- **A4 图框 1170×825 单位（10mil）**：边缘放置的模组若引脚朝外，标签+30 单位 stub 会越出图框触发 `OBJECTOUTSIDESHEET`。把边缘器件旋转 180°（引脚朝内）即可；本次 OLED1 即旋转 180°。
- **ESP32-C3-MINI-1 引脚多、GND 多**：22 个 GND、26 个 NC，属于正常；标签 73 个是本设计引脚归属总数，DRC 只报 1 条 ATTRMATCHCODE 警告。
- **自动布局与板框的尺寸取舍**：布局紧凑（56.4×28.7mm 焊盘跨度），但模组本体使实际板框增大到 63.3×59.9mm；若要更小，需人工旋转/贴边放置模块（本案例未做人工微调，保持全自动流程）。
- **烧录通道**：板上无 USB-UART 桥，U0TXD/U0RXD 未引出；实际量产板建议加 6P 烧录排针或 CH340（下一版改进项）。
- 其余与案例②相同：`ULTRA_FAST` 布线引擎质量差（本案例直接使用经典 `COMPLETION`）；`getAutoJobStatus` 返回 `state` 字段；Gerber 落盘无 `.zip` 扩展名；BOM/PnP 为 UTF-16LE + TAB；会话空闲 2–4 分钟失效。
- 本案例只做到制造文件，**没有**执行任何下单/付款动作。
