const out = { removed: [] };
// remove the loose schematic/pcb/panel documents left from the default board
for (const [fn, uuid] of [
  ['sch', 'be7b07536274c191'],
  ['pcb', 'dbcf78a13108a0bf']
]) {
  try {
    const r = fn === 'sch' ? await eda.dmt_Schematic.deleteSchematic(uuid) : await eda.dmt_Pcb.deletePcb(uuid);
    out.removed.push({ fn, uuid, r });
  } catch (e) { out.removed.push({ fn, uuid, error: String(e && e.message || e) }); }
}
try {
  const panels = await eda.dmt_Panel.getAllPanelsInfo();
  out.panels = panels.map(p => ({ name: p.name, uuid: p.uuid }));
  for (const p of panels) {
    try { out.removed.push({ fn: 'panel', uuid: p.uuid, r: await eda.dmt_Panel.deletePanel(p.uuid) }); }
    catch (e) { out.removed.push({ fn: 'panel', uuid: p.uuid, error: String(e && e.message || e) }); }
  }
} catch (e) { out.panelError = String(e && e.message || e); }
await eda.dmt_Project.waitForReady();
const p = await eda.dmt_Project.getCurrentProjectInfo();
out.tree = (p.data || []).map(b => ({ name: b.name, type: b.itemType }));
return out;
