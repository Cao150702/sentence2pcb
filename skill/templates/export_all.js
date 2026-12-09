// sentence2pcb template: export Gerber/BOM/PnP/NET + board screenshot for a routed PCB
// Usage:
//   scripts/eda.sh invoke --session <id> --code-file skill/templates/export_all.js \
//     --args '{"pcbUuid":"<uuid>","outDir":"/abs/exports","prefix":"CASE3"}'
// Produces (never overwrites; reports existing paths instead):
//   <prefix>_Gerber.zip / <prefix>_BOM.csv / <prefix>_PnP.csv / <prefix>_NET.net / <prefix>_PCB.png
const args = (typeof __CLI__ !== 'undefined' && __CLI__.args) || {};
const PCB_UUID = args.pcbUuid;
const OUT = args.outDir;
const P = args.prefix || 'BOARD';
if (!PCB_UUID || !OUT) throw new Error('pcbUuid and outDir required');

const out = {};
out.tabId = await eda.dmt_EditorControl.openDocument(PCB_UUID);
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(out.tabId);

out.saved = await eda.pcb_Document.save();
try { out.drcDetails = await eda.pcb_Drc.check(true, false, true); } catch (e) { out.drcError = String(e && e.message || e); }
try { out.drcPass = await eda.pcb_Drc.check(true, false, false); } catch (e) { out.drcBoolError = String(e && e.message || e); }
try { const r = await eda.pcb_Document.getRatlines(); out.ratlines = { total: r && r.total }; } catch (e) { out.ratlinesError = String(e && e.message || e); }

async function saveExport(label, filePromise, targetPath) {
  const r = { label, target: targetPath };
  try {
    if (await eda.sys_FileSystem.existsPathInFileSystem(targetPath)) { r.error = 'target exists (not overwritten)'; return r; }
    const f = await filePromise;
    if (!f) { r.error = 'empty file'; return r; }
    r.fileName = f.name; r.size = f.size; r.type = f.type;
    r.saved = await eda.sys_FileSystem.saveFileToFileSystem(targetPath, f, undefined);
  } catch (e) { r.error = String(e && e.message || e); }
  return r;
}

out.gerber = await saveExport('Gerber', eda.pcb_ManufactureData.getGerberFile(P + '_Gerber'), OUT + '/' + P + '_Gerber.zip');
out.bom = await saveExport('BOM', eda.pcb_ManufactureData.getBomFile(P + '_BOM', 'csv'), OUT + '/' + P + '_BOM.csv');
out.pnp = await saveExport('PnP', eda.pcb_ManufactureData.getPickAndPlaceFile(P + '_PnP', 'csv'), OUT + '/' + P + '_PnP.csv');
out.net = await saveExport('NET', eda.pcb_ManufactureData.getNetlistFile(P + '_NET', 'Protel2'), OUT + '/' + P + '_NET.net');

try {
  out.zoomed = await eda.pcb_Document.zoomToBoardOutline();
  const target = OUT + '/' + P + '_PCB.png';
  if (await eda.sys_FileSystem.existsPathInFileSystem(target)) out.shot = { target, error: 'target exists (not overwritten)' };
  else {
    const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
    if (img) {
      out.shot = { size: img.size, saved: await eda.sys_FileSystem.saveFileToFileSystem(target, img, undefined) };
    }
  }
} catch (e) { out.shotError = String(e && e.message || e); }

out.saved2 = await eda.pcb_Document.save();
return out;
