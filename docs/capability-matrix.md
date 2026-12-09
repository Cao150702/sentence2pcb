# 嘉立创EDA 专业版 CLI 能力面摸底（2026-12-09）

> 环境：macOS 27.2.1（Apple Silicon）/ 嘉立创EDA 专业版 **4.1.126.e878aa07** / 运行模式 **HALF_OFFLINE** / **未登录任何账号**
> 工具：内置 CLI `LCEDA-Pro`（`invoke` 在编辑器里执行 JS，静态 API 命名空间 `eda`）
> 结论先行：**从建工程到 Gerber/BOM/坐标导出的整条链路都能无人值守自动完成**；剩下的人工环节集中在「账号相关」与「下单交易」两类。

## 1. 能力矩阵

图例：✅ 全自动（已实测跑通）｜🟨 半自动（API 存在或可绕过，但需配置/兜底）｜⬜ 未实测

| # | 环节 | 主要 API / 命令 | 自动化 | 实测结果 |
|---|---|---|---|---|
| 0 | 启动与连接 | `LCEDA-Pro open` / `doctor` / `session list` | ✅ | 桥接 `connected:true`，版本匹配 |
| 1 | 新建工程 | `dmt_Project.createProject(name, …, EPRJ3)` | ✅ | 生成 `.eprj3` 文件夹工程 |
| 2 | 打开工程 | `dmt_Project.openProject(uuid)` + `waitForReady()` | ✅ | 打开后工程树可读 |
| 3 | 新建原理图/PCB/板子 | `dmt_Schematic.createSchematic` / `dmt_Pcb.createPcb` / `dmt_Board.createBoard` | ✅ | 板子关联原理图与 PCB |
| 4 | 器件搜索（系统库） | `lib_LibrariesList.getSystemLibraryUuid()` + `lib_Device.search(name)` | ✅ | 匿名可用，返回 uuid/封装/供应商编号 |
| 5 | 器件批量查询 | `lib_Device.batchSearchDevices` | ❌ | `unexpected batch-search response shape: result.lists is not an array`（半离线匿名下不可用，改用单个 search） |
| 6 | 符号引脚几何 | `lib_Symbol.getGeometry(symbolUuid, libUuid)` | ✅ | 返回引脚坐标/方向，可算连接点 |
| 7 | 放置器件（原理图） | `sch_SourcePrimitiveComponent.add({name, x, y, designator, rotation})` | ✅ | 7/7 成功，位号可控 |
| 8 | 连线 / 网络 | `sch_SourcePrimitiveWire.add`；**实测用 `sch_SourcePrimitiveAttribute.addNetLabel` 贴引脚即可建立网络** | ✅ | 20 个网络标签，网表 7 个网络全部正确 |
| 9 | 原理图 DRC | `sch_Drc.check(strict, false, verbose)` | ✅ | 无 error；1 个 warn（`ATTRMATCHCODE`，见阻塞点） |
| 10 | 网表导出 | `sch_ManufactureData.getNetlistFile(name,'Protel2')` | ✅ | 7 网络 / 全部引脚归属正确 |
| 11 | 原理图 BOM | `sch_ManufactureData.getBomFile(name,'csv')` | ✅ | 7 行，含立创编号 C 号 |
| 12 | 原理图截图 | `sch_ManufactureData.getPngFile(name,{width})` | ✅ | PNG 已存档 |
| 13 | 保存 / 落盘 | `sch_Document.save()` + `sch_SourceDocument.waitForPersistReady()` | ✅ | 磁盘文件时间戳/内容核验 |
| 14 | 原理图 → PCB | `pcb_Document.importChanges(undefined, true)`（`force=true` 免弹窗） | ✅ | 7 个封装全部导入，位号保持 |
| 15 | 板框 | `pcb_MathPolygon.createPolygon` + `pcb_PrimitivePolyline.create('', 11, poly, 10)`（层 11 = 板框） | ✅ | 26.0 × 27.1 mm 板框，`zoomToBoardOutline()` 通过 |
| 16 | 自动布局 | `pcb_Document.startAutoLayout` | ⬜ | 未使用；导入变更自带布局，POC 直接沿用 |
| 17 | 自动布线 | `pcb_Document.startAutoRouting({optimization: ULTRA_FAST})` + `getAutoJobStatus(jobId)` 轮询 | ✅ | 2 层板 100% 布通：64 段线 + 11 过孔，飞线剩 0 |
| 18 | PCB DRC | `pcb_Drc.check(true, false, true/false)` | ✅ | 0 违规，布尔通过 |
| 19 | Gerber 导出 | `pcb_ManufactureData.getGerberFile(name)` → `sys_FileSystem.saveFileToFileSystem(path, file)` | ✅ | 14 个文件（GTL/GBL/GTO/GBO/GTS/GBS/GTP/GKO/GDL/GDD + 钻孔 2 + 飞针 + 说明），17 KB |
| 20 | PCB BOM | `pcb_ManufactureData.getBomFile(name,'csv')` | ✅ | UTF-16LE + TAB，7 行 C 号齐全 |
| 21 | 贴片坐标 | `pcb_ManufactureData.getPickAndPlaceFile(name,'csv')` | ✅ | 7 行 Mid/Ref 坐标（mm） |
| 22 | PCB 截图 | `dmt_EditorControl.getCurrentRenderedAreaImage(tabId)` | ✅ | PNG 已存档 |
| 23 | PCB 保存 | `pcb_Document.save()`（返回 true 不代表已落盘，需核验磁盘） | ✅ | `.epcb2` 内 65 LINE / 11 VIA / 7 COMPONENT 已核对 |
| 24 | 导出 3D / STEP / IPC / ODB++ 等 | `pcb_ManufactureData.get3DFile` 等 | ⬜ | API 存在，未实测 |
| 25 | 登录 / 在线商城 / 下单 | —（需账号） | ❌ | 本阶段按约束不登录、不下单 |

## 2. 阻塞点清单

### 2.1 硬阻塞（当前做不了，需账号/人工）
1. **在线器件价格、库存核对**：`lib_Device.search` 匿名可用，但价格/库存属于在线数据；HALF_OFFLINE 下以本地系统库信息为准。
2. **下单前总价校验与提交订单**：需要登录嘉立创账号，且属于交易动作；按项目纪律「总价 ¥0 才提交」只能由本人操作。
3. **在线工程云同步**：离线工程不走云端；提交评审需本地 `.eprj3` 或公开仓库。

### 2.2 软阻塞（可绕过，已记录方案）
| 问题 | 现象 | 绕过方案 |
|---|---|---|
| `batchSearchDevices` 不可用 | 半离线匿名下返回结构异常 | 用 `lib_Device.search(name)` 逐条查，字段已含 `supplierId`/封装/符号 |
| 会话不稳定 | 多个 `LCEDA-Pro` 实例抢本地桥，单会话 2–4 分钟后 `SESSION_NOT_FOUND` | `pkill -x LCEDA-Pro` 后**只开一个** `open --path <工程>`；脚本按「大步骤整批 invoke」执行，工程数据已落盘不丢 |
| `open --headless true` 挂起 | 命令超时（exit 137） | 用可见窗口会话 |
| `ui.app('cn.lceda.pro')` 无法启动/定位 EDA 窗口 | GUI 自动化兜底未验证可用 | 本 POC 全部环节 CLI 可完成，未依赖 GUI |
| `saveFile` 会弹保存对话框 | CLI 无法交互 | 用 `sys_FileSystem.saveFileToFileSystem(绝对路径, file)`；注意**不覆盖已存在文件** |
| 导出文件名 | Gerber 传 `POC_Gerber` 则落盘无 `.zip` 扩展名；坐标/ BOM 的 `csv` 实为 UTF-16LE + TAB | 落盘后按内容重命名；解析时按 `b"\xff\xfe"` 魔数解码 |
| 原理图 DRC 警告 | `ATTRMATCHCODE` warn（仅 C2，100nF/0603） | 警告级，不阻断导出；后续在 Skill 里用「属性模板对齐」消除 |
| 建工程自带默认板 | `createProject` 自动生成 Board1（Schematic1_1 + PCB1）+ Panel1 | `deleteBoard/deleteSchematic/deletePcb/deletePanel` 清理后重建 |

## 3. 关键经验（给 Skill 实现）

1. **网络标签即连接**：不需要画线，`addNetLabel` 精确贴到引脚连接点就能建立网络；网表导出验证 7/7 网络正确。这让「一句话 → 原理图」的自动生成难度大幅下降。
2. **原理图坐标**：单位 10 mil，原点左下，Y 向上，A4 = 1170×825；旋转 API 为逆时针正方向。
3. **PCB 坐标**：单位 mil，Y 轴方向与原理图相反（导入后坐标为负值域），板框用闭合 polyline 画在 layer 11。
4. **自动布线优先极速引擎**：`startAutoRouting({optimization: ULTRA_FAST})` 立即返回 `jobId`，轮询 `getAutoJobStatus` 到 `completed` 才提交几何；本板 100% 布通、DRC 0 违规。
5. **导入变更必须 `force=true`**，否则弹窗会卡住 CLI。
6. **导出三件套**：Gerber（zip）+ BOM（UTF-16 TSV）+ 坐标（UTF-16 TSV），均可无人值守落盘。
7. **无头模式不可用**，走可见窗口 + 单实例。

## 4. 证据文件

| 内容 | 路径（开发任务目录） |
|---|---|
| 能力探针与环境 | `evidence/probe_*.json`、`evidence/api_*.json` |
| 建工程 / 清理 | `evidence/step1_create_proj.json`、`step1b/1c_cleanup*.json` |
| 原理图构建 + 网表/BOM/DRC | `evidence/step2_build_sch.json`、`evidence/POC_NET.net`、`evidence/POC_BOM_sch.csv` |
| PCB 导入 / 板框 / 布线 / DRC / 导出 | `evidence/step3_pcb_import.json` … `step8_verify_tracks.json` |
| Gerber / BOM / 坐标 / 截图 | `evidence/POC_Gerber.zip`、`POC_BOM.csv`、`POC_PnP.csv`、`POC_SCH.png`、`POC_PCB.png` |
