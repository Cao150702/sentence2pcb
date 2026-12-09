---
name: sentence2pcb
description: 把一句中文硬件需求变成嘉立创EDA专业版（EasyEDA Pro）工程，并自动导出 Gerber、BOM 与贴片坐标。Use when the user asks to design a PCB board from a sentence (e.g. "做个 555 呼吸灯板"), generate gerber/BOM/pick-and-place from a schematic described in words, or wants a runnable EasyEDA Pro project produced by an agent.
---

# sentence2pcb · 一句话打样

> 状态：**v0.1 骨架**（2026-12-09，案例① 555 呼吸灯已用同一套步骤 CLI 跑通）。
> 目标：一句需求 → `.eprj3` 工程 → 原理图 → PCB（布局/布线/DRC）→ Gerber/BOM/坐标 → 下单前检查。

## 1. 何时用

- 用户用一句话描述要做的板子（功能、供电、关键器件或指标）。
- 需要在**不登录账号**的本地环境产出可打样的制造文件。
- 需要复现/修改一个已有的 555、运放、MCU 小系统等练习板。

不适用：需要在线选型比价、下单付款（这些必须人工，见 §7）。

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
4. 保存：`sch_Document.save()` + `sch_SourceDocument.waitForPersistReady()` + `waitForAllDocsConsistent()`；
5. 质量门：`sch_Drc.check(true,false,true)` 无 error；`getNetlistFile` 校验网络与引脚归属。

### Phase 4 · PCB
1. `pcb_Document.importChanges(undefined, true)`（`force=true` 免弹窗）导入全部封装；
2. 布局：按模块就近摆放（`pcb_PrimitiveComponent.modify(id,{x,y,rotation})`）；POC 直接沿用了导入布局；
3. 板框：`pcb_MathPolygon.createPolygon([x0,y0,'L',x1,y0,x1,y1,x0,y1,x0,y0])` + `pcb_PrimitivePolyline.create('', 11, poly, 10)`（layer 11 = 板框），边距 ≥ 150 mil；
4. 布线：`pcb_Document.startAutoRouting({ optimization: ULTRA_FAST, engineConfig: { layers:[{id:1,dir:'V'},{id:2,dir:'H'}], classes:[…] } })`
   → 轮询 `getAutoJobStatus(jobId)` 到 `completed`（几何只在正常结束时提交）；
5. 质量门：`pcb_Drc.check(true,false,true)` 无违规；`getRatlines` 剩余 0；`pcb_Document.save()` 后核验 `.epcb2`。

### Phase 5 · 导出
```js
const gerber = await eda.pcb_ManufactureData.getGerberFile('POC_Gerber');
await eda.sys_FileSystem.saveFileToFileSystem(path + '/POC_Gerber.zip', gerber);
const bom = await eda.pcb_ManufactureData.getBomFile('POC_BOM', 'csv');
const pnp = await eda.pcb_ManufactureData.getPickAndPlaceFile('POC_PnP', 'csv');
```
- 一律用 `saveFileToFileSystem`（`saveFile` 会弹对话框）；**目标文件已存在时不会覆盖**，需先删或换名。
- BOM/坐标是 UTF-16LE + TAB；Gerber 传入名字不带扩展名时落盘也没有扩展名。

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
- 案例①：[../examples/555-breathing-led/](../examples/555-breathing-led/)
