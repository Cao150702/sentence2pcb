// Case2 step4a: try auto-layout (job model), dump resulting positions
const out = {};
const PCB_UUID = '471ff08d0e6af543';
const tabId = await eda.dmt_EditorControl.openDocument(PCB_UUID);
out.tabId = tabId;
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(tabId);

function bboxOf(comps) { return null; }
const before = await eda.pcb_PrimitiveComponent.getAll();
out.before = before.map(c => ({ d: c.getState_Designator(), x: c.getState_X(), y: c.getState_Y() }));

const job = await eda.pcb_Document.startAutoLayout();
out.job = job;
out.jobId = job && job.jobId;

let status = null;
for (let i = 0; i < 60; i++) {
  await new Promise(r => setTimeout(r, 2000));
  status = await eda.pcb_Document.getAutoJobStatus(out.jobId);
  if (status && (status.state === 'completed' || status.state === 'failed' || status.state === 'canceled')) break;
}
out.statusFinal = status;
try { out.log = await eda.pcb_Document.getAutoJobLog(out.jobId); } catch (e) { out.logError = String(e && e.message || e); }

await new Promise(r => setTimeout(r, 1000));
const after = await eda.pcb_PrimitiveComponent.getAll();
out.after = after.map(c => ({ d: c.getState_Designator(), x: c.getState_X(), y: c.getState_Y(), rot: c.getState_Rotation() }));

// pad bbox after layout
let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
for (const c of after) {
  const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of pins) {
    try {
      const x = p.getState_X(), y = p.getState_Y();
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    } catch (e) {}
  }
}
out.padBBox = [minX, minY, maxX, maxY];
out.spanMil = [maxX - minX, maxY - minY];
out.saved = await eda.pcb_Document.save();
return out;
