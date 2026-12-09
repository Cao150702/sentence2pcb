// Case3 step3: open PCB1, import changes from schematic, save, list components
const out = {};
const PCB_UUID = '0f6c2ced660ca706';

const tabId = await eda.dmt_EditorControl.openDocument(PCB_UUID);
out.tabId = tabId;
if (!tabId) throw new Error('openDocument(PCB) returned empty');
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(tabId);
if (!out.docReady) throw new Error('PCB document not ready');

const imported = await eda.pcb_Document.importChanges(undefined, true);
out.imported = imported;

const saved = await eda.pcb_Document.save();
out.saved = saved;

const comps = await eda.pcb_PrimitiveComponent.getAll();
out.count = comps.length;
out.components = comps.map(c => ({
  id: c.getState_PrimitiveId(),
  designator: c.getState_Designator(),
  name: c.getState_Name(),
  layer: c.getState_Layer(),
  x: c.getState_X(),
  y: c.getState_Y(),
  rotation: c.getState_Rotation()
}));

try {
  const polys = await eda.pcb_PrimitivePolyline.getAll();
  out.polylines = polys.map(p => ({ id: p.getState_PrimitiveId(), layer: p.getState_Layer() }));
} catch (e) {
  out.polylinesError = String(e);
}
return out;
