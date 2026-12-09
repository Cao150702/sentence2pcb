---
name: sentence2pcb
description: 把一句中文硬件需求变成嘉立创EDA专业版（EasyEDA Pro）工程，并自动导出 Gerber、BOM 与贴片坐标。Use when the user asks to design a PCB board from a sentence (e.g. "做个 555 呼吸灯板"), generate gerber/BOM/pick-and-place from a schematic described in words, or wants a runnable EasyEDA Pro project produced by an agent.
---

# sentence2pcb · 一句话打样

> 状态：**v0.3**（2026-12-09；案例①②③v2④ 均已用同一套 CLI 闭环跑通；四个模板经「全新空白工程清场复跑」补丁：create_project 异步默认文档清场/原地重置、build_schematic 非空页防重入、pcb_flow 分阶段）。
> 目标：一句需求 → `.eprj3` 工程 → 原理图 → PCB（布局/布线/DRC）→ Gerber/BOM/坐标 → 下单前检查。

## 1. 何时用

- 用户用一句话描述要做的板子（功能、供电、关键器件或指标）。
- 需要在**不登录账号**的本地环境产出可打样的制造文件。
- 需要复现/修改一个已有的 555、运放、MCU 小系统等练习板。

不适用：需要在线选型比价、下单付款（这些必须人工，见 §7）。

## 1.5 已有案例（全部为 CLI 闭环产物）

| 案例 | 需求原句 | 规模 | 结果 | 目录 |
|---|---|---|---|---|
| ① 555 呼吸灯 POC | 「做个 555 呼吸灯板」 | 7 器件 / 7 网络 | PCB DRC 0，Gerber+BOM+坐标 | [examples/555-breathing-led](../examples/555-breathing-led/) |
| ② Type-C 锂电 555 呼吸灯 | 「做一个 Type-C 供电、3.7V 锂电池充放电、555 呼吸灯的小板」 | 24 器件 / 20 网络 | PCB DRC 0，0 飞线，284 段线+21 过孔 | [examples/lipo-555-usbc](../examples/lipo-555-usbc/) |
| ③ ESP32-C3 + 0.96" OLED（v2：CH340C 烧录口） | 「做一个 USB-C 供电的 ESP32-C3 + 0.96 寸 I2C OLED 显示小板」（v2 补 USB-UART） | 21 器件 / 14 网络 | PCB DRC 0，0 飞线，280 段线+20 过孔 | [examples/esp32c3-oled](../examples/esp32c3-oled/) |
| ④ NE555 + 电位器 PWM 调光 LED | 「做一个 NE555 + 电位器 PWM 调光的 LED 板」 | 17 器件 / 13 网络 | PCB DRC 0，0 飞线，160 段线+12 过孔 | [examples/555-pwm-dimmer](../examples/555-pwm-dimmer/) |

四份 README 均含设计说明、BOM 表、结果表与 CLI 复现步骤；`project/` 为可直接打开的完成态工程，`args/` 为模板参数 JSON（案例③v2、④）。

## 1.6 模板脚本（v0.2 新增，v0.3 补强）

[`templates/`](templates/) 下四个模板把案例②③验证过的操作固化下来，`--args` 传 JSON：

```bash
scripts/eda.sh invoke --session $S --code-file skill/templates/create_project.js \
  --args '{"name":"一句话打样案例X · 名称","slug":"case-x"}'
scripts/eda.sh invoke --session $S --code-file skill/templates/build_schematic.js \
  --args '{"parts":[...],"nets":{...},"nc":{...},"outDir":"...","netlistName":"X_NET"}'
scripts/eda.sh invoke --session $S --code-file skill/templates/pcb_flow.js \
  --timeout 900000 --args '{"pcbUuid":"...","marginMil":60}'
scripts/eda.sh invoke --session $S --code-file skill/templates/export_all.js \
  --args '{"pcbUuid":"...","outDir":"...","prefix":"CASE3"}'
```

| 模板 | 覆盖 | 内置的踩坑防护 |
|---|---|---|
| `create_project.js` | Phase 1 | **v0.3**：settle 轮询清默认文档（两轮静默）+ 建后清扫 + 断言恰好 1 Board/1 Page；支持 `{"projectUuid":"<uuid>"}` **原地重置**已存在的空白工程 |
| `build_schematic.js` | Phase 3 | 30 单位 stub 几何预检（跨网重叠即抛错）；自动删多余图页；**v0.3**：非空图页守卫（防重入叠加） |
| `pcb_flow.js` | Phase 4 | 自动布局作业模型；板框按封装 fullBBox（含模组本体）；经典 COMPLETION 布线；**v0.3**：`stage:"prepare"/"route"/"finish"` 三段式，单次 invoke 超时后可挂接已完成作业 |
| `export_all.js` | Phase 5+6 | 导出前查重（不覆盖已存在文件）；Gerber 自动补 .zip |

分段调用示例（大板/慢机推荐）：

```bash
scripts/eda.sh invoke --session $S --code-file skill/templates/pcb_flow.js --args '{"pcbUuid":"...","stage":"prepare"}'
scripts/eda.sh invoke --session $S --code-file skill/templates/pcb_flow.js --args '{"pcbUuid":"...","stage":"route"}'   # 返回 routeJobId；可能比 invoke 活得久
scripts/eda.sh invoke --session $S --code-file skill/templates/pcb_flow.js --args '{"pcbUuid":"...","stage":"finish"}'  # 等作业完成 + DRC + 保存
```

## 2. 输入 / 输出契约

**输入**：一句中文需求 +（可选）约束（板框尺寸、层数、指定器件、封装偏好）。

**输出**（写入工作目录）：
```
<workdir>/
├── <项目名>.eprj3            # 工程描述文件
├── sch/Schematic1/P1.esch2   # 原理图
├── pcb/PCBx.epcb2            # PCB
└── exports/
    ├── <name>_Gerber.zip     # 制造文件
    ├── <name>_BOM.csv        # BOM（UTF-16LE TSV，含 C 号）
    ├── <name>_PnP.csv        # 贴片坐标（UTF-16LE TSV）
    └── <name>_NET.net        # 网表（Protel2）
```

## 3. 环境前提

```bash
# 所有 CLI 调用一律走封装脚本（自动修正 TMPDIR，见下）
./scripts/eda.sh doctor          # connected:true 且 versionMatch:true
./scripts/eda.sh mode query      # HALF_OFFLINE 即可（无需登录）
```

- **TMPDIR 必须是短路径（重要坑）**：EDA 的本地桥 socket 固定放 `$TMPDIR/JLCEDAPro279b5217.sock`；macOS AF_UNIX 路径上限 104 字节。自动化环境（Linger 等）的超长 TMPDIR 会让 socket 绑不上，表现为 `SPAWN_OWNER_TIMEOUT`、`doctor` 永远 `connected:false`、GUI 起不来。`scripts/eda.sh` 内部 `export TMPDIR=$(getconf DARWIN_USER_TEMP_DIR)`，GUI 也必须用 `scripts/eda.sh open` 在相同 TMPDIR 下拉起（`open -a` 走 launchd 环境，TMPDIR 不一致时桥接对不上）。
- **只开一个实例**：`pkill -x LCEDA-Pro; sleep 2; ./scripts/eda.sh open --path <工程>`；多实例会抢本地桥导致 `SESSION_NOT_FOUND`。
- 每个动作 = 一次 `invoke --session <id> --code-file <js>`；脚本里 `return` 的对象就是证据。
- `invoke` 的 `ok:true` 只代表 JS 跑完，业务结果要看返回值。

## 4. 工作流

### Phase 0 · 需求解析（LLM）
把一句话拆成结构化 **设计单**：
```json
{
  "function": "555 无稳态呼吸灯",
  "supply": "5V",
  "blocks": [{"type": "timer", "part": "NE555"}],
  "io": ["LED"],
  "constraints": {"board_mm": [26, 27], "layers": 2}
}
```
> TODO：目前由人/脚本给出设计单；下一步做成 LLM 解析 + 方案模板库。

### Phase 1 · 建工程
`dmt_Project.createProject(name, …, EPRJ3)` → `openProject` → `waitForReady()`
→ 自动生成的默认 Board1/Panel1 用 `deleteBoard/deleteSchematic/deletePcb/deletePanel` 清掉
→ `dmt_Schematic.createSchematic()` + `dmt_Pcb.createPcb()` + `dmt_Board.createBoard(sch, pcb)`。

⚠️ **默认文档是异步出现的**（v0.3 新坑）：全新工程 `openProject+waitForReady` 返回时文档树可能还是空的，编辑器随后才补建默认 Board/Schematic/PCB/Panel。删早了会留下 `Board1` + `Board1_1` 两个板、默认图页和新图页叠加。必须「settle 轮询：每秒清一次，连续两轮为空再建」，建完再扫一遍外部残留并断言最终恰好 1 Board / 1 Page。
⚠️ `dmt_Project.deleteProject(uuid)` 在本环境恒返回 `false`（删不掉工程）。要重跑同一块空白板，用 `create_project.js --args '{"projectUuid":"<uuid>"}'` **原地重置**（打开 → 清空 → 重建 Sch/Pcb/Board）。

> 完整实现见 [`templates/create_project.js`](templates/create_project.js)（案例②③④、③v2 均用它跑通）。

### Phase 2 · 选型（系统库，匿名可用）
1. `lib_LibrariesList.getSystemLibraryUuid()` 拿系统库 uuid；
2. `lib_Device.search(关键词)` 拿候选（uuid / supplierId C 号 / 封装 / 符号）；
3. 优先级：**有 C 号 > 有现货常用封装（0603/0805/SOP-8）> 名称匹配**；
4. 记录每个器件的「库 uuid + 器件 uuid + C 号 + 封装」。

> 注意：`batchSearchDevices` 在半离线匿名环境不可用，单条 `search` 即可。

### Phase 3 · 原理图
1. `dmt_EditorControl.openDocument(pageUuid)` + `waitForDocumentReady`；
2. **放器件**：`sch_SourcePrimitiveComponent.add({ projectId, schematicName, pageName, libraryUuid, name, x, y, designator, rotation })`；
3. **连线**：读取 `sch_SourcePin.getGeometry` 得到每个引脚连接点，在引脚点直接 `addNetLabel(net, x, y)` —— **网络标签即连接，无需画线**；
4. **stub 规则（必读）**：`addNetLabel` 会从引脚沿所在边向外自动画 **30 单位**引线。两个不同网络的 stub 若线段相交、或 stub 端点正好落在别的网络引脚上，会报「网络名冲突」。**落标签前先做几何预检**（`templates/build_schematic.js` 已内置：线段两两求交 + stub 端点对引脚）；
5. **A4 图框 1170×825 单位（10mil）**：边缘器件若引脚朝外，标签+stub 会越框触发 `OBJECTOUTSIDESHEET`——把边缘器件旋转 180° 让引脚朝内；
6. 保存：`sch_Document.save()` + `sch_SourceDocument.waitForPersistReady()` + `waitForAllDocsConsistent()`；
7. 质量门：`sch_Drc.check(true,false,true)` 无 error；`getNetlistFile` 校验网络与引脚归属。

> 完整实现见 [`templates/build_schematic.js`](templates/build_schematic.js)（v0.3 起带**非空图页守卫**：打开图页先数器件，>0 直接抛错并提示重置——模板只增不改，失败后重跑会叠出第二套器件）。
> **重建原理图前必须整工程重置**（`templates/create_project.js --args '{"projectUuid":"..."}'` 原地清空重建）：`sch_PrimitiveComponent.delete` 只删器件，不删其网络标签和 30 单位 stub 引线，残留标签会让新图合并出 `$1Nxx` 网络并报 `ONENETNAME`。若必须原地清，用 `sch_SourcePrimitiveAttribute.removeNetLabel({projectId, schematicName, pageName, primitiveId})` 逐个移除。

### Phase 4 · PCB
> 整段已封装为 [`templates/pcb_flow.js`](templates/pcb_flow.js)：小板上一次 invoke 跑 import→布局→板框→布线→DRC；大板（≥20 器件）用 `stage:"prepare"/"route"/"finish"` 分三次（v0.3）。**布线作业在编辑器内运行，可能比一次 invoke 的客户端预算活得久**——客户端被终止不代表失败，等编辑器布完再跑 `finish` 校验+保存即可（案例③ v2 实测：570s 客户端被终止，随后 0 飞线、DRC 0）。

1. `pcb_Document.importChanges(undefined, true)`（`force=true` 免弹窗）导入全部封装；
2. **自动布局**：`pcb_Document.startAutoLayout()`（无参，返回 `{jobId}`）→ 轮询 `getAutoJobStatus(jobId)` 到 `completed`。注意：布局只按**焊盘**紧凑排列，模组/模块类器件的**本体**不参与，可能压在别的器件上或探出板框；
3. **板框**：不能只按焊盘包围盒（案例③的 OLED 模块本体 30×29mm 会悬出板外）。正确做法：逐器件取**封装整体包围盒**——
   `comp.getState_Component().uuid.name` → `lib_Device.search(name)` → `dev.footprint{uuid,libraryUuid}` → `lib_Footprint.getGeometry(...).fullBBox`（含丝印/焊盘/3D 轮廓），按器件旋转角变换四角后求并集 + 边距（案例②③用 60mil）；再用
   `pcb_MathPolygon.createPolygon([x0,y0,'L',x1,y0,x1,y1,x0,y1,x0,y0])` + `pcb_PrimitivePolyline.create('', 11, poly, 10)` 画到 layer 11（板框）。
   ⚠️ PCB 里 `comp.getState_Footprint()` 拿到的是**工程内副本**，其 `lib_Footprint.getGeometry` 返回 `undefined`，必须经 `lib_Device.search` 回系统库查；
4. **布线**：优先经典引擎（作业模型）：
   ```js
   const job = await eda.pcb_Document.startAutoRouting({
     optimization: EPCB_AutoRoutingOptimization.COMPLETION,
     cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45,
     existingPrimitiveMode: EPCB_AutoRoutingExistingPrimitiveMode.REMOVE,
     layers: [1, 2]
   });
   ```
   轮询 `getAutoJobStatus(job.jobId)` 到 `completed`（几何只在正常结束时提交；字段是 **`state`**，不是 `status`）。`ULTRA_FAST` 引擎质量差（案例②首跑留 2 飞线 + 9 DRC 违规），不推荐；
5. 质量门：`pcb_Drc.check(true,false,true)` 0 违规；`getRatlines()` 剩余 0；`pcb_Document.save()` 后核验 `.epcb2`。

### Phase 5 · 导出
```js
const gerber = await eda.pcb_ManufactureData.getGerberFile('POC_Gerber');
await eda.sys_FileSystem.saveFileToFileSystem(path + '/POC_Gerber.zip', gerber);
const bom = await eda.pcb_ManufactureData.getBomFile('POC_BOM', 'csv');
const pnp = await eda.pcb_ManufactureData.getPickAndPlaceFile('POC_PnP', 'csv');
const net = await eda.pcb_ManufactureData.getNetlistFile('POC_NET', 'Protel2');
```
- 一律用 `saveFileToFileSystem`（`saveFile` 会弹对话框）；**目标文件已存在时不会覆盖**，先删或换名（可用 `sys_FileSystem.existsPathInFileSystem(path)` 预检）。
- BOM/坐标是 UTF-16LE + TAB；Gerber 传入名字不带扩展名时落盘也没有扩展名。
- 完整实现见 [`templates/export_all.js`](templates/export_all.js)（导出前自动查重、Gerber 直接落成 `<prefix>_Gerber.zip`）。

### Phase 6 · 截图与报告
`zoomToBoardOutline()` → `dmt_EditorControl.getCurrentRenderedAreaImage()` → 保存 PNG；
生成一份 `REPORT.md`：选型表、网表摘要、DRC 结果、导出清单。

## 5. 失败处理

| 症状 | 处理 |
|---|---|
| `SPAWN_OWNER_TIMEOUT` / `doctor` 永连不上 / GUI 无窗口 | TMPDIR 过长导致 socket 绑不上：改用 `scripts/eda.sh`（自动 `TMPDIR=$(getconf DARWIN_USER_TEMP_DIR)`），并用它 `open` 拉起 GUI |
| `SESSION_NOT_FOUND` | `pkill -x LCEDA-Pro`，重开单实例工程，从未完成 Phase 继续（工程已落盘） |
| `importChanges` 返回 false | 确认 PCB 文档已打开并激活（`openDocument` + `waitForDocumentReady`） |
| 自动布线卡在 fan-out | 确认板框已画、器件全在板内、目标 PCB 为当前激活文档 |
| 导出文件已存在 | `saveFileToFileSystem` 返回 false，换文件名或先删除 |
| `batchSearchDevices` 报结构错误 | 降级为单条 `lib_Device.search` |
| 自动布线后留飞线 / DRC 报 Clearance、Connection | `ULTRA_FAST` 引擎质量差：`clearRouting('all')` 后改用 `optimization: COMPLETION`（45°）重跑，案例②③均 0 违规 0 飞线 |
| `getAutoJobStatus` 读不到状态 | 返回字段是 `{state}`（queued/running/completed/canceled/failed），不是 `status`；progress 0–100 |
| 原理图重建后报 `ONENETNAME`（`$1Nxx` 网络） | 旧网络标签+30 单位 stub 残留，与新标签合并：整工程重跑 `templates/create_project.js`，或用 `sch_SourcePrimitiveAttribute.removeNetLabel` 逐个清理 |
| 原理图 DRC 报 `OBJECTOUTSIDESHEET` | A4=1170×825 单位；边缘器件的标签+stub 越框：旋转 180° 让引脚朝内，或整体内移 |
| 板框画好后模组本体仍悬在板外 | 焊盘包围盒不含本体：改按封装 `fullBBox`（`lib_Device.search → dev.footprint → lib_Footprint.getGeometry`）求并集（见 Phase 4） |
| `lib_Footprint.getGeometry(comp.getState_Footprint())` 返回 undefined | 拿到的 footprint 是工程内副本；必须经 `lib_Device.search(器件名)` 取系统库里的 `dev.footprint` 再查 |
| 全新工程里出现两个 Board（Board1 + Board1_1）/ 两个图页 | 默认文档是 `openProject` 之后**异步**补建的，旧模板删早了：用 v0.3 `create_project.js`（settle 轮询两轮静默 + 最终清扫 + 断言 1 Board/1 Page） |
| `build_schematic.js` 重跑后器件翻倍 / 网络变 `$1Nxx` | 模板只增不改；v0.3 起非空页直接抛错。先 `create_project.js --args '{"projectUuid":"..."}'` 原地重置再 build |
| `dmt_Project.deleteProject(uuid)` 恒返回 `false` | 本环境 CLI 删不掉工程：改为「打开 → 清空 → 重建」（`create_project.js` 的 `projectUuid` 复用路径） |
| `pcb_flow` 一次 invoke 跑到 570s 被客户端终止（exit 137 / 无输出） | 布线作业仍在编辑器内继续并会正常完成：改用 `stage:"prepare"/"route"/"finish"` 分段；客户端死后再跑 `finish` 校验布线结果、DRC 与保存 |
| 会话空闲 2–4 分钟后失效 | 按「大步骤整批 invoke」设计脚本；长作业（布线）先拿 `jobId` 再分次轮询，工程数据已落盘不丢 |

## 6. 质量门（必须全过才算完成）

- [ ] 网表网络数 = 设计单网络数，引脚归属无缺失
- [ ] 原理图 DRC 无 error
- [ ] PCB DRC 0 违规
- [ ] 自动布线飞线剩余 0（或明确记录未布通网络）
- [ ] Gerber zip ≥ 10 层文件 + 2 个钻孔文件
- [ ] BOM 每行有 C 号
- [ ] 坐标文件行数 = BOM 器件数

## 7. 下单前检查（预留，需账号）

- 器件全部有立创编号且在售；
- 板厚/层数/阻焊/表面处理与需求一致；
- 总价核对（项目纪律：**总价 ¥0 才提交**）；
- 任何下单/付款动作必须由本人确认。

## 8. 参考

- 官方 CLI 文档（For AI）：<https://prodocs.lceda.cn/docs/cli-for-ai.md>
- 官方 Skill：<https://github.com/easyeda/easyeda-cli-skill>
- 本仓库能力矩阵：[../docs/capability-matrix.md](../docs/capability-matrix.md)
- 案例① 555 呼吸灯：[../examples/555-breathing-led/](../examples/555-breathing-led/)
- 案例② Type-C 锂电 555 呼吸灯：[../examples/lipo-555-usbc/](../examples/lipo-555-usbc/)
- 案例③ ESP32-C3 + 0.96" OLED（v2 含 CH340C USB-UART）：[../examples/esp32c3-oled/](../examples/esp32c3-oled/)
- 案例④ NE555 + 电位器 PWM 调光 LED：[../examples/555-pwm-dimmer/](../examples/555-pwm-dimmer/)
- 模板脚本：[templates/](templates/)（create_project / build_schematic / pcb_flow / export_all）
