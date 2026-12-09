// Case2 step6c: clear routing, start classic COMPLETION auto-routing job
const out = {};
const PCB_UUID = '471ff08d0e6af543';
const tabId = await eda.dmt_EditorControl.openDocument(PCB_UUID);
out.tabId = tabId;
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(tabId);

try { out.cleared = await eda.pcb_Document.clearRouting('all'); } catch (e) { out.clearError = String(e && e.message || e); }
out.savedAfterClear = await eda.pcb_Document.save();

const job = await eda.pcb_Document.startAutoRouting({
  optimization: EPCB_AutoRoutingOptimization.COMPLETION,
  cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45,
  existingPrimitiveMode: EPCB_AutoRoutingExistingPrimitiveMode.REMOVE,
  layers: [1, 2]
});
out.job = job;
out.jobId = job && job.jobId;
out.status = await eda.pcb_Document.getAutoJobStatus(out.jobId);
return out;
