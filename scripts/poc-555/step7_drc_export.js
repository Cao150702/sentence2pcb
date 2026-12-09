// Step 7: save routed PCB, DRC, export Gerber/BOM/PnP/PNG
const ROOT = '/Users/ai-bot/Documents/LCEDA-Pro/projects/一句话打样POC · 555呼吸灯';
const out = {};

out.saved = await eda.pcb_Document.save();

// Count committed copper geometry
try {
  const polys = await eda.pcb_PrimitivePolyline.getAll();
  out.polylines = {
    total: polys.length,
    byLayer: polys.reduce((m, p) => { const k = String(p.getState_Layer()); m[k] = (m[k] || 0) + 1; return m; }, {})
  };
} catch (e) { out.polylinesError = String(e); }
try {
  const vias = await eda.pcb_PrimitiveVia.getAll();
  out.vias = vias.length;
} catch (e) { out.viasError = String(e); }

// DRC
try {
  out.drcDetails = await eda.pcb_Drc.check(true, false, true);
} catch (e) { out.drcError = String(e); }
try {
  out.drcPass = await eda.pcb_Drc.check(true, false, false);
} catch (e) { out.drcBoolError = String(e); }

// Exports
async function saveExport(label, filePromise) {
  const r = { label };
  try {
    const f = await filePromise;
    if (!f) { r.error = 'empty file'; return r; }
    r.fileName = f.name;
    r.size = f.size;
    r.type = f.type;
    const target = ROOT + '/' + (f.name || label);
    r.target = target;
    r.saved = await eda.sys_FileSystem.saveFileToFileSystem(target, f, undefined);
  } catch (e) { r.error = String(e); }
  return r;
}

out.gerber = await saveExport('POC_Gerber.zip', eda.pcb_ManufactureData.getGerberFile('POC_Gerber'));
out.bom = await saveExport('POC_BOM.csv', eda.pcb_ManufactureData.getBomFile('POC_BOM', 'csv'));
out.pnp = await saveExport('POC_PnP.csv', eda.pcb_ManufactureData.getPickAndPlaceFile('POC_PnP', 'csv'));

// Screenshot of the board area
try {
  out.zoomed = await eda.pcb_Document.zoomToBoardOutline();
  const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
  if (img) {
    out.shotSize = img.size;
    out.shotType = img.type;
    out.shotSaved = await eda.sys_FileSystem.saveFileToFileSystem(ROOT + '/POC_PCB.png', img, undefined);
  }
} catch (e) { out.shotError = String(e); }

out.saved2 = await eda.pcb_Document.save();
return out;
