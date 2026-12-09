const out = {};
out.boardsBefore = (await eda.dmt_Board.getAllBoardsInfo()).map(b => b.name);
try { out.deleted = await eda.dmt_Board.deleteBoard('Board1'); } catch (e) { out.deleteError = String(e && e.message || e); }
out.waitReady = await eda.dmt_Project.waitForReady();
out.boardsAfter = (await eda.dmt_Board.getAllBoardsInfo()).map(b => b.name);
const p = await eda.dmt_Project.getCurrentProjectInfo();
out.tree = (p.data || []).map(b => ({ board: b.name, sch: b.schematic && b.schematic.name, schUuid: b.schematic && b.schematic.uuid, pages: (b.schematic && b.schematic.page || []).map(x => x.name + ':' + x.uuid), pcb: b.pcb && b.pcb.name, pcbUuid: b.pcb && b.pcb.uuid }));
return out;
