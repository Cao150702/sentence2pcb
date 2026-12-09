# 嘉立创EDA 专业版 CLI 能力面摸底（2026-12-09，v0.2 更新：案例②③实测）

> 环境：macOS 27.2.1（Apple Silicon）/ 嘉立创EDA 专业版 **4.1.126.e878aa07** / 运行模式 **HALF_OFFLINE** / **未登录任何账号**
> 工具：内置 CLI `LCEDA-Pro`（`invoke` 在编辑器里执行 JS，静态 API 命名空间 `eda`）
> 结论先行：**从建工程到 Gerber/BOM/坐标导出的整条链路都能无人值守自动完成**；剩下的人工环节集中在「账号相关」与「下单交易」两类。案例②（24 器件）与案例③（18 器件，含 ESP32-C3 模组）各再验证一遍并补出 4 个新坑。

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
| 15 | 板框 | `pcb_MathPolygon.createPolygon` + `pcb_PrimitivePolyline.create('', 11, poly, 10)`（层 11 = 板框） | ✅ | 案例② 55.6×34.5mm（焊盘 bbox）；案例③ 63.3×59.9mm（**封装 fullBBox** bbox，见 #26） |
| 16 | 自动布局 | `pcb_Document.startAutoLayout()`（无参，返回 `{jobId}`，`getAutoJobStatus` 轮询） | ✅ | 案例② 24 器件压到 47.4×26.4mm 焊盘跨度；案例③ 18 器件压到 56.4×28.7mm。**只按焊盘排，不含器件本体** |
| 17 | 自动布线 | `pcb_Document.startAutoRouting(props)` + `getAutoJobStatus(jobId)` 轮询（字段 `state`） | ✅ | 经典引擎 `optimization: COMPLETION` + `cornerStyle: DEGREE_45` + `layers:[1,2]`：案例② 284 段线+21 过孔、案例③ 194 段线+2 过孔，均 0 飞线 0 违规；`ULTRA_FAST` 质量差（案例②首跑 2 飞线 + 9 违规） |
| 18 | PCB DRC | `pcb_Drc.check(true, false, true/false)` | ✅ | 0 违规，布尔通过 |
| 19 | Gerber 导出 | `pcb_ManufactureData.getGerberFile(name)` → `sys_FileSystem.saveFileToFileSystem(path, file)` | ✅ | 14 个文件（GTL/GBL/GTO/GBO/GTS/GBS/GTP/GKO/GDL/GDD + 钻孔 2 + 飞针 + 说明），17 KB |
| 20 | PCB BOM | `pcb_ManufactureData.getBomFile(name,'csv')` | ✅ | UTF-16LE + TAB，7 行 C 号齐全 |
| 21 | 贴片坐标 | `pcb_ManufactureData.getPickAndPlaceFile(name,'csv')` | ✅ | 7 行 Mid/Ref 坐标（mm） |
| 22 | PCB 截图 | `dmt_EditorControl.getCurrentRenderedAreaImage(tabId)` | ✅ | PNG 已存档 |
| 23 | PCB 保存 | `pcb_Document.save()`（返回 true 不代表已落盘，需核验磁盘） | ✅ | `.epcb2` 内 65 LINE / 11 VIA / 7 COMPONENT 已核对 |
| 24 | 导出 3D / STEP / IPC / ODB++ 等 | `pcb_ManufactureData.get3DFile` 等 | ⬜ | API 存在，未实测 |
| 25 | 登录 / 在线商城 / 下单 | —（需账号） | ❌ | 本阶段按约束不登录、不下单 |
| 26 | 封装几何 / 本体包围盒 | `lib_Footprint.getGeometry(fpUuid, libUuid)` → `fullBBox/bodyBBox/pads` | ✅ | **必须经 `lib_Device.search(人名)` → `dev.footprint{uuid,libraryUuid}` 查系统库**；`comp.getState_Footprint()` 是工程内副本，getGeometry 返回 `undefined` |
| 27 | 原理图重建清理 | `sch_SourcePrimitiveAttribute.removeNetLabel({...ctx, primitiveId})` / 整工程重建 | 🟨 | `sch_PrimitiveComponent.delete` 不删网络标签与 30 单位 stub 引线，残留标签会导致新图 `$1Nxx` 合并 + `ONENETNAME`；推荐整工程重置 |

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
| 原理图 DRC 警告 | `ATTRMATCHCODE` warn（100nF 电容等，案例②涉及 C2/C5/C6，案例③涉及 C2/C4/C5/U2） | 警告级，不阻断导出；后续在 Skill 里用「属性模板对齐」消除 |
| 建工程自带默认板 | `createProject` 自动生成 Board1（Schematic1_1 + PCB1）+ Panel1 | `deleteBoard/deleteSchematic/deletePcb/deletePanel` 清理后重建 |
| 极速布线引擎质量差 | `ULTRA_FAST` 在案例②首跑留 2 飞线 + 9 DRC 违规（Clearance/Connection） | 改用经典引擎 `optimization: COMPLETION`（45°），案例②③均 0 违规 0 飞线 |
| 网络标签 stub 残留 | 删器件不删标签；重建原理图后出现 `$1Nxx` 网络、`ONENETNAME` | 重建前整工程重置（`templates/create_project.js`）；或 `removeNetLabel` 逐个清理 |
| 模组本体悬出板框 | 板框只按焊盘 bbox 时，案例③ OLED 模块 30×29mm 本体探出板外 | 板框按封装 `fullBBox` 并集生成（见 #26 与 `templates/pcb_flow.js`） |
| `OBJECTOUTSIDESHEET` | A4 图框 1170×825 单位，边缘器件标签+30 单位 stub 越框 | 边缘器件旋转 180° 让引脚朝内，或整体内移 |

## 3. 关键经验（给 Skill 实现）

1. **网络标签即连接**：不需要画线，`addNetLabel` 精确贴到引脚连接点就能建立网络；网表导出验证案例① 7/7、案例② 20 网络、案例③ 9 网络全部正确。这让「一句话 → 原理图」的自动生成难度大幅下降。
2. **原理图坐标**：单位 10 mil，原点左下，Y 向上，A4 = 1170×825；旋转 API 为逆时针正方向。
3. **PCB 坐标**：单位 mil，Y 轴方向与原理图相反（导入后坐标为负值域），板框用闭合 polyline 画在 layer 11。
4. **自动布线用经典引擎**：`startAutoRouting({optimization: COMPLETION, cornerStyle: DEGREE_45, existingPrimitiveMode: REMOVE, layers:[1,2]})` 返回 `jobId`，轮询 `getAutoJobStatus`（看 **`state`**）到 `completed` 才提交几何；`ULTRA_FAST` 快但质量差，不推荐。
5. **导入变更必须 `force=true`**，否则弹窗会卡住 CLI。
6. **导出三件套**：Gerber（zip）+ BOM（UTF-16 TSV）+ 坐标（UTF-16 TSV），均可无人值守落盘；另可 `getNetlistFile(name,'Protel2')` 导出网表。
7. **无头模式不可用**，走可见窗口 + 单实例。
8. **stub 预检**：`addNetLabel` 自动画 30 单位引线；落标签前用几何预检（线段求交 + stub 端点对异网引脚），可杜绝「网络名冲突」。
9. **板框要按封装 fullBBox**：焊盘 bbox 对模组类器件严重偏小；`lib_Footprint.getGeometry` 的 fullBBox 覆盖丝印+焊盘+3D 轮廓。
10. **自动布局只是起点**：`startAutoLayout()` 按焊盘紧凑排布，模块本体可能互相重叠或留白大；要更小/更整齐需人工（或规则）微调后再布线。

## 4. 证据文件

| 内容 | 路径（开发任务目录） |
|---|---|
| 能力探针与环境 | `evidence/probe_*.json`、`evidence/api_*.json` |
| 建工程 / 清理 | `evidence/step1_create_proj.json`、`step1b/1c_cleanup*.json` |
| 原理图构建 + 网表/BOM/DRC | `evidence/step2_build_sch.json`、`evidence/POC_NET.net`、`evidence/POC_BOM_sch.csv` |
| PCB 导入 / 板框 / 布线 / DRC / 导出 | `evidence/step3_pcb_import.json` … `step8_verify_tracks.json` |
| Gerber / BOM / 坐标 / 截图 | `evidence/POC_Gerber.zip`、`POC_BOM.csv`、`POC_PnP.csv`、`POC_SCH.png`、`POC_PCB.png` |
