// Step 3: open PCB2, import changes from schematic, save, list components
const out = {};
const PCB_UUID = '8a0aab89fdfd689a';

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
  rotation: c.getState_Rotation(),
  padCount: (c.getState_Pads() || []).length
}));

// Board outline primitives (to verify layer id space)
try {
  const polys = await eda.pcb_PrimitivePolyline.getAll();
  out.polylines = polys.map(p => ({
    id: p.getState_PrimitiveId(),
    layer: p.getState_Layer(),
    net: p.getState_Net(),
    width: p.getState_LineWidth()
  }));
} catch (e) {
  out.polylinesError = String(e);
}
return out;
