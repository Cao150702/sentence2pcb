// Case3 step7: save routed PCB, DRC, export Gerber/BOM/PnP/NET + screenshot
const OUT = '/Users/ai-bot/Library/Application Support/Linger/computer/state/context-views/daf776e597ff1aa9db83f7eb6c0f5dc5/workspace/playground/workitem_4ed87ee55abc11b5a79995ff5fa186d1/case3/exports';
const out = {};
const PCB_UUID = '0f6c2ced660ca706';
const tabId = await eda.dmt_EditorControl.openDocument(PCB_UUID);
out.tabId = tabId;
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(tabId);

out.saved = await eda.pcb_Document.save();

// committed copper geometry
try {
  const polys = await eda.pcb_PrimitivePolyline.getAll();
  out.polylines = {
    total: polys.length,
    byLayer: polys.reduce((m, p) => { const k = String(p.getState_Layer()); m[k] = (m[k] || 0) + 1; return m; }, {})
  };
} catch (e) { out.polylinesError = String(e); }
try {
  const lines = await eda.pcb_PrimitiveLine.getAll();
  out.lines = lines.length;
  out.linesByLayer = lines.reduce((m, l) => { const k = String(l.getState_Layer()); m[k] = (m[k] || 0) + 1; return m; }, {});
} catch (e) { out.linesError = String(e); }
try {
  const vias = await eda.pcb_PrimitiveVia.getAll();
  out.vias = vias.length;
} catch (e) { out.viasError = String(e); }

// DRC
try { out.drcDetails = await eda.pcb_Drc.check(true, false, true); } catch (e) { out.drcError = String(e && e.message || e); }
try { out.drcPass = await eda.pcb_Drc.check(true, false, false); } catch (e) { out.drcBoolError = String(e && e.message || e); }

// ratsnest
try { const r = await eda.pcb_Document.getRatlines(); out.ratlines = r; } catch (e) { out.ratlinesError = String(e && e.message || e); }

// Exports
async function saveExport(label, filePromise) {
  const r = { label };
  try {
    const f = await filePromise;
    if (!f) { r.error = 'empty file'; return r; }
    r.fileName = f.name;
    r.size = f.size;
    r.type = f.type;
    const target = OUT + '/' + (f.name || label);
    r.target = target;
    r.saved = await eda.sys_FileSystem.saveFileToFileSystem(target, f, undefined);
  } catch (e) { r.error = String(e && e.message || e); }
  return r;
}

out.gerber = await saveExport('CASE3_Gerber', eda.pcb_ManufactureData.getGerberFile('CASE3_Gerber'));
out.bom = await saveExport('CASE3_BOM.csv', eda.pcb_ManufactureData.getBomFile('CASE3_BOM', 'csv'));
out.pnp = await saveExport('CASE3_PnP', eda.pcb_ManufactureData.getPickAndPlaceFile('CASE3_PnP', 'csv'));
out.net = await saveExport('CASE3_NET.net', eda.pcb_ManufactureData.getNetlistFile('CASE3_NET', 'Protel2'));

// Screenshot of board area
try {
  out.zoomed = await eda.pcb_Document.zoomToBoardOutline();
  const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
  if (img) {
    out.shotSize = img.size;
    out.shotSaved = await eda.sys_FileSystem.saveFileToFileSystem(OUT + '/CASE3_PCB.png', img, undefined);
  }
} catch (e) { out.shotError = String(e && e.message || e); }

out.saved2 = await eda.pcb_Document.save();
return out;
