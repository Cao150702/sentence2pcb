# 案例③ v2：USB-C 供电的 ESP32-C3 + 0.96 寸 I2C OLED + CH340C USB-UART 烧录小板

> 需求原句（v1）：「做一个 **USB-C 供电的 ESP32-C3 + 0.96 寸 I2C OLED 显示小板**。」
> v2 变更（2026-12-09）：**补 USB-UART 烧录口**——板上加 CH340C 桥，USB-C 的 D+/D− 接入桥，桥的 TXD/RXD 接到模组 U0RXD/U0TXD；任意 USB-C 数据线即可烧录，不再需要外接 USB-TTL。
> 状态：**2026-12-09 用 [`skill/templates/`](../../skill/templates/) 四个模板清场复跑闭环**（新建空白工程 → 原理图 → 转 PCB → 自动布局 → 板框 → 自动布线 → PCB DRC 0 违规 → Gerber/BOM/坐标/网表 + 双截图），全程无人值守、未登录账号。

## 设计说明

- **功能**：USB-C 5V 输入，AMS1117-3.3 LDO 稳压到 3.3V 给 ESP32-C3-MINI-1 模组供电；模组通过 I2C（IO4=SDA / IO5=SCL，4.7k 上拉）驱动 0.96 寸 4 线 OLED 模块；EN 复位（RC + 按键）与 BOOT（IO9，10k 上拉 + 按键）两个按键可手动进入下载模式；**新增 CH340C USB-UART 桥**，同一根 USB-C 线完成供电 + 串口烧录/日志。
- **供电链**：`USB-C 5V(VBUS)` → `AMS1117-3.3(VIN)` → `3V3` → 模组 3V3 引脚 + OLED VCC。输入侧 C1=10µF + C2=100nF，输出侧 C3=22µF + C4/C5=100nF 去耦。
- **USB-C 受电（sink）不变**：CC1/CC2 各 5.1kΩ 下拉到 GND——USB-C sink 获取 5V 的**必需**配置，v2 继续保留（C-to-C 线没有它就不给电）。
- **CH340C 选型（v2 核心）**：
  - 系统库里有 **CH340C（C84681，SOP-16，1.27mm 间距）**：内置晶振（无需外接 12MHz）、VCC 直接 5V 供电、V3 脚为内部 3.3V LDO 输出（外接 10µF 去耦），UART 电平 3.3V，与 ESP32-C3 直连匹配，手工焊接友好——**选它**。
  - 对比 **CH343P（C2846043）**：QFN/TQFN-16（3×3mm，0.5mm 间距 + 底部散热焊盘），手焊/返修难度大；更高波特率对本板无收益。
  - 对比 4P 排针方案（3V3/GND/U0TXD/U0RXD）：需要外接 USB-TTL 才能烧录，多一件工具、接线易错；板上已有 EN/BOOT 按键，加桥后一根 C 线即可，故优先桥方案。
- **CH340C 接法**（脚位为 `lib_Symbol.getGeometry` 实读）：U3 脚 16 VCC←VBUS（C8=100nF 去耦）、脚 1 GND、脚 4 V3→C7=10µF→GND、脚 5 D+←USBDP、脚 6 D−←USBDN；脚 2 TXD→U2 脚 30 RXD0（`U0RXD`）、脚 3 RXD→U2 脚 31 TXD0（`U0TXD`）。
- **USB 数据走线**：J1 的 A6/B6（DP1/DP2）并成 `USBDP`，A7/B7（DN1/DN2）并成 `USBDN`，SBU1/SBU2 仍 NC——正反插都能连到桥。
- **下载方式（已知取舍）**：DTR#/RTS# 等调制解调器脚（脚 8–15）全部 NC，**没有做 DTR/RTS 自动复位电路**；烧录时手动「按住 BOOT → 点按 EN → 松开 BOOT」进入下载模式，EN/BOOT 按键 v1 已具备。要全自动下载可下一版加经典双三极管 DTR/RTS 电路。
- **EN/BOOT 电路**：EN 10k 上拉（R3）+ 1µF 下拉（C6）+ 按键 SW1 到 GND；BOOT=IO9 10k 上拉（R6）+ 按键 SW2 到 GND。按键用 TS-1187A 对角接法（1→信号、4→GND），2/3 脚 NC。
- **引脚全部取自系统库真实数据**：ESP32-C3-MINI-1（C5290152）3V3=脚 3、EN=脚 8、IO4=脚 18、IO5=脚 19、IO9=脚 23、RXD0=脚 30、TXD0=脚 31、GND=脚 1/2/11/14/36–53（共 22 个），其余 26 个功能脚 NC。**未编造任何引脚**。
- **板框/层数**：按**器件整体包围盒**（封装 fullBBox，含丝印/焊盘/3D 轮廓）+ 60mil 余量生成，**61.8 × 52.4 mm**，2 层（Top/Bottom）均参与自动布线。

## 器件表（21 器件 / 13 个 BOM 行）

| 位号 | 器件 | 立创编号 | 封装 | 作用 |
|---|---|---|---|---|
| J1 | TYPE-C-31-M-12 | C165948 | USB-C 16P 母座 | 5V 输入 + USB 数据 |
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
| **U3** | **CH340C** | **C84681** | **SOP-16** | **USB↔UART 桥（v2 新增）** |
| **C7** | **10µF (CL21A106KAYNNNE)** | **C2980800\*** | **C0805** | **CH340C V3 引脚去耦（v2）** |
| **C8** | **100nF (CC0603KRX7R9BB104)** | **C14663** | **C0603** | **CH340C VCC 去耦（v2）** |

\* `CL21A106KAYNNNE` 在本库解析到变体 C2980800（制造商/数据手册为空），同案例②④。见「已知注意点」。

网络（14 个）：`GND / VBUS / CC1N / CC2N / USBDP / USBDN / 3V3 / EN / BOOTN / SDA / SCL / U0RXD / U0TXD / V3CH`，共 **90 个引脚归属**。
GND 网络包含 ESP32-C3-MINI-1 全部 22 个 GND 脚（1/2/11/14/36–53），USB-C 屏蔽/外壳脚也接地；NC 共 39 个（J1 的 SBU1/SBU2、模组 24 个、两个按键各 2 个、CH340C 的 9 个控制脚）。

## 结果

| 产物 | 文件 | 说明 |
|---|---|---|
| 工程 | [`project/一句话打样案例3v2 · ESP32-C3 OLED USB-UART小板.eprj3`](project/) | 嘉立创EDA 专业版 4.1.126 文件夹化工程，可直接打开 |
| 原理图 | [`screenshots/CASE3V2_SCH.png`](screenshots/CASE3V2_SCH.png) | 21 器件 + 90 个网络标签 + 39 个 NC 标记 |
| PCB | [`screenshots/CASE3V2_PCB.png`](screenshots/CASE3V2_PCB.png) | **61.8 × 52.4 mm**，2 层，100% 布通（280 段线：顶层 240 + 底层 40；20 过孔） |
| Gerber | [`output/CASE3V2_Gerber.zip`](output/CASE3V2_Gerber.zip) | 15 个文件：GTL/GBL/GTO/GBO/GTS/GBS/GTP/GKO/GDL/GDD + 3 钻孔（PTH/NPTH/Via）+ 飞针 + 说明 |
| BOM | [`output/CASE3V2_BOM.csv`](output/CASE3V2_BOM.csv) | UTF-16LE + TAB，13 行，每行含 C 号 |
| 贴片坐标 | [`output/CASE3V2_PnP.csv`](output/CASE3V2_PnP.csv) | UTF-16LE + TAB，21 行（=21 器件），mm 单位 |
| 网表 | [`output/CASE3V2_NET.net`](output/CASE3V2_NET.net) | Protel 2.0，14 网络 / 90 引脚 |

质量检查：原理图 DRC **无 error**（5 条 `ATTRMATCHCODE` 警告，涉及 C2/C4/C5/U2/C8，均为「属性与库不完全一致」警告级）；PCB DRC **0 违规**；自动布线后飞线剩 **0**。

### v1 → v2 对照

| 项 | v1 | v2 |
|---|---|---|
| 器件 / BOM 行 / 网络 | 18 / 12 / 9 | 21 / 13 / 14 |
| 板框 | 63.3 × 59.9 mm | 61.8 × 52.4 mm（自动布局更紧凑） |
| 布线 | 194 段线 + 2 过孔 | 280 段线 + 20 过孔 |
| 烧录 | 需外接 USB-TTL（U0TXD/U0RXD 未引出） | 板上 CH340C，任意 USB-C 数据线 |

## 复现步骤（纯模板 + eda.sh）

前提与案例②相同（专业版 ≥ 4.1.126，所有调用经 `scripts/eda.sh` 统一 TMPDIR，只开一个实例）。参数 JSON 已放在 [`args/`](args/)：

```bash
S=<sessionId>
scripts/eda.sh invoke --session "$S" --code-file skill/templates/create_project.js \
  --args "$(cat examples/esp32c3-oled/args/1_create.json)"

# 2_schematic.json 里 outDir 是占位符，先改成你的导出目录
scripts/eda.sh invoke --session "$S" --code-file skill/templates/build_schematic.js \
  --args "$(cat examples/esp32c3-oled/args/2_schematic.json)"

# 3_pcb.json / 4_export.json 里的 pcbUuid 用建工程返回的 pcbUuid 替换；21 器件建议分阶段：
scripts/eda.sh invoke --session "$S" --code-file skill/templates/pcb_flow.js \
  --args '{"pcbUuid":"<PCB_UUID>","stage":"prepare","marginMil":60}'
scripts/eda.sh invoke --session "$S" --code-file skill/templates/pcb_flow.js \
  --args '{"pcbUuid":"<PCB_UUID>","stage":"route"}'
# 布线作业可能比一次 invoke 活得久：客户端超时后先等编辑器布完，再跑 finish（不必带 jobId）
scripts/eda.sh invoke --session "$S" --code-file skill/templates/pcb_flow.js \
  --args '{"pcbUuid":"<PCB_UUID>","stage":"finish"}'

scripts/eda.sh invoke --session "$S" --code-file skill/templates/export_all.js \
  --args "$(cat examples/esp32c3-oled/args/4_export.json)"
```

`scripts/case3/*.js` 保留为 v1 的逐步骤脚本（s1_create → s1c_reset → … → s7_drc_export），仅作历史参考；v2 后推荐直接用模板与 `args/`。工程里的 `project/` 已是完成态，只想复看可直接打开。

## 已知注意点

- **CH340C 的脚名容易看错**：脚 8 是 `OUT#`（本设计 NC，不是 TXD）、脚 15 是 `R232`（RS232 模式选择，NC=TTL 电平）；真正串口是脚 2 TXD / 脚 3 RXD。9–14 为 CTS#/DSR#/RI#/DCD#/DTR#/RTS# 调制解调器信号，全部 NC。
- **V3 脚是内部 3.3V LDO 输出，不是输入**：只能外接去耦（C7=10µF），不能给它供电；VCC（脚 16）才接 5V VBUS。UART 电平约 3.3V，与 ESP32-C3 直连无需电平转换。
- **手动下载**：DTR/RTS 未接，烧录需「按住 BOOT → 点按 EN → 松开 BOOT」。若下一版要自动下载，加经典双三极管电路（DTR/RTS → EN/IO9）即可，本次按最小改动保留手动。
- **USB 数据成对并联**：A6/B6（DP1/DP2）并联成 `USBDP`、A7/B7（DN1/DN2）并联成 `USBDN`，目的是正反插都通；SBU1/SBU2 仍 NC。CC 5.1k 受电电阻保留（C-to-C 线取 5V 必需）。
- **自动布局只考虑焊盘，不考虑模组/模块本体**：ESP32-C3-MINI-1（约 14.4×17.3mm）与 OLED 模块（约 30.3×29.2mm）的本体远大于焊盘。板框必须按**逐器件封装 fullBBox**（含丝印与 3D 轮廓），按旋转角变换四角后求并集再 +60mil，否则模块会悬出板外。
- **PCB 里 `getState_Footprint()` 拿到的是工程内副本**：其 `lib_Footprint.getGeometry` 返回 `undefined`。必须 `comp.getState_Component().uuid.name` → `lib_Device.search(name)` → `dev.footprint`（系统库 UUID）→ `lib_Footprint.getGeometry` 才能读到 `fullBBox/bodyBBox/pads`。
- **删器件≠清标签**：`sch_PrimitiveComponent.delete` 不会删除该器件自动生成的网络标签 30 单位 stub 引线；反复重建会让新旧标签合并成 `$1Nxx` 报 `ONENETNAME`。重建原理图前应整工程重置（`create_project.js --args '{"projectUuid":"..."}'`）。
- **A4 图框 1170×825 单位（10mil）**：边缘放置的模组若引脚朝外，标签+30 单位 stub 会越出图框触发 `OBJECTOUTSIDESHEET`。把边缘器件旋转 180°（引脚朝内）即可；本次 OLED1 即旋转 180°。
- **ESP32-C3-MINI-1 引脚多、GND 多**：22 个 GND、26 个 NC，属于正常；90 个标签是本设计引脚归属总数（其中 CH340C 占 7 个已连脚：GND/TXD/RXD/V3/D+/D−/VCC）。
- **一次 invoke 的预算**：21 器件的 `pcb_flow` 一次性跑（prepare+route+finish）超过单次 570s 客户端预算被终止，但编辑器里的布线任务继续跑完（结果 0 飞线），随后单独 `stage:"finish"` 校验并保存即可——模板已按 `prepare/route/finish` 分阶段设计。
- **自动布局尺寸取舍**：v2 布局比 v1 更紧凑（61.8×52.4 vs 63.3×59.9）；自动布局有随机性，每次板框不同。若要更小需人工旋转/贴边放置模块（本案例保持全自动流程）。
- 其余与案例②④相同：`ULTRA_FAST` 布线引擎质量差（模板默认经典 `COMPLETION`）；`getAutoJobStatus` 返回 `state` 字段；Gerber 落盘无 `.zip` 扩展名（`export_all.js` 已处理）；BOM/PnP 为 UTF-16LE + TAB；会话空闲 2–4 分钟失效。
- 本案例只做到制造文件，**没有**执行任何下单/付款动作。
