// Case2 step1b: remove the auto-created default Board1/Panel1, keep our Board1_1 (Schematic1 + PCB2)
const OUR_BOARD = 'Board1_1';
const OUR_SCH = 'a5291a6f17c50307';
const OUR_PCB = '782c9d13cd368af1';

const out = { removed: [] };

for (const b of await eda.dmt_Board.getAllBoardsInfo()) {
  if (b.name === OUR_BOARD) continue;
  try { out.removed.push({ kind: 'board', name: b.name, r: await eda.dmt_Board.deleteBoard(b.name) }); }
  catch (e) { out.removed.push({ kind: 'board', name: b.name, error: String(e && e.message || e) }); }
}
await eda.dmt_Project.waitForReady();

for (const s of await eda.dmt_Schematic.getAllSchematicsInfo()) {
  if (s.uuid === OUR_SCH) continue;
  try { out.removed.push({ kind: 'sch', name: s.name, uuid: s.uuid, r: await eda.dmt_Schematic.deleteSchematic(s.uuid) }); }
  catch (e) { out.removed.push({ kind: 'sch', name: s.name, uuid: s.uuid, error: String(e && e.message || e) }); }
}
for (const s of await eda.dmt_Pcb.getAllPcbsInfo()) {
  if (s.uuid === OUR_PCB) continue;
  try { out.removed.push({ kind: 'pcb', name: s.name, uuid: s.uuid, r: await eda.dmt_Pcb.deletePcb(s.uuid) }); }
  catch (e) { out.removed.push({ kind: 'pcb', name: s.name, uuid: s.uuid, error: String(e && e.message || e) }); }
}
for (const s of await eda.dmt_Panel.getAllPanelsInfo()) {
  try { out.removed.push({ kind: 'panel', name: s.name, uuid: s.uuid, r: await eda.dmt_Panel.deletePanel(s.uuid) }); }
  catch (e) { out.removed.push({ kind: 'panel', name: s.name, uuid: s.uuid, error: String(e && e.message || e) }); }
}
await eda.dmt_Project.waitForReady();

const p = await eda.dmt_Project.getCurrentProjectInfo();
out.tree = (p.data || []).map(b => ({
  type: b.itemType, name: b.name,
  sch: b.schematic && b.schematic.name, schUuid: b.schematic && b.schematic.uuid,
  pages: (b.schematic && b.schematic.page || []).map(x => ({ name: x.name, uuid: x.uuid })),
  pcb: b.pcb && b.pcb.name, pcbUuid: b.pcb && b.pcb.uuid
}));
return out;
