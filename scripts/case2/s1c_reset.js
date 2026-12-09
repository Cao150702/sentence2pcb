// Case2 step1c: reset the schematic/PCB/board (delete and recreate) to get a clean build
const out = { removed: [] };
for (const b of await eda.dmt_Board.getAllBoardsInfo()) {
  try { out.removed.push({ kind: 'board', name: b.name, r: await eda.dmt_Board.deleteBoard(b.name) }); }
  catch (e) { out.removed.push({ kind: 'board', name: b.name, error: String(e && e.message || e) }); }
}
await eda.dmt_Project.waitForReady();
for (const s of await eda.dmt_Schematic.getAllSchematicsInfo()) {
  try { out.removed.push({ kind: 'sch', name: s.name, uuid: s.uuid, r: await eda.dmt_Schematic.deleteSchematic(s.uuid) }); }
  catch (e) { out.removed.push({ kind: 'sch', name: s.name, uuid: s.uuid, error: String(e && e.message || e) }); }
}
for (const s of await eda.dmt_Pcb.getAllPcbsInfo()) {
  try { out.removed.push({ kind: 'pcb', name: s.name, uuid: s.uuid, r: await eda.dmt_Pcb.deletePcb(s.uuid) }); }
  catch (e) { out.removed.push({ kind: 'pcb', name: s.name, uuid: s.uuid, error: String(e && e.message || e) }); }
}
for (const s of await eda.dmt_Panel.getAllPanelsInfo()) {
  try { out.removed.push({ kind: 'panel', name: s.name, uuid: s.uuid, r: await eda.dmt_Panel.deletePanel(s.uuid) }); }
  catch (e) { out.removed.push({ kind: 'panel', name: s.name, uuid: s.uuid, error: String(e && e.message || e) }); }
}
await eda.dmt_Project.waitForReady();

out.schUuid = await eda.dmt_Schematic.createSchematic();
await eda.dmt_Project.waitForReady();
out.pageUuid = await eda.dmt_Schematic.createSchematicPage(out.schUuid);
await eda.dmt_Project.waitForReady();
out.pcbUuid = await eda.dmt_Pcb.createPcb();
await eda.dmt_Project.waitForReady();
out.boardName = await eda.dmt_Board.createBoard(out.schUuid, out.pcbUuid);
await eda.dmt_Project.waitForReady();

const p = await eda.dmt_Project.getCurrentProjectInfo();
out.tree = (p.data || []).map(b => ({
  type: b.itemType, name: b.name,
  sch: b.schematic && b.schematic.name, schUuid: b.schematic && b.schematic.uuid,
  pages: (b.schematic && b.schematic.page || []).map(x => ({ name: x.name, uuid: x.uuid })),
  pcb: b.pcb && b.pcb.name, pcbUuid: b.pcb && b.pcb.uuid
}));
return out;
