// Case2 step5: draw board outline around laid-out component pads, save, zoom
const out = {};
const PCB_UUID = '471ff08d0e6af543';
const tabId = await eda.dmt_EditorControl.openDocument(PCB_UUID);
out.tabId = tabId;
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(tabId);

const comps = await eda.pcb_PrimitiveComponent.getAll();
out.count = comps.length;

let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
for (const c of comps) {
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

// margin: half-pad allowance 60 + 100 board margin (mil)
const M = 60 + 100;
const x0 = Math.round(minX - M), y0 = Math.round(minY - M);
const x1 = Math.round(maxX + M), y1 = Math.round(maxY + M);
out.outline = [x0, y0, x1, y1];
out.boardSizeMil = [x1 - x0, y1 - y0];
out.boardSizeMM = [((x1 - x0) * 0.0254).toFixed(1), ((y1 - y0) * 0.0254).toFixed(1)];

const polygon = eda.pcb_MathPolygon.createPolygon([x0, y0, 'L', x1, y0, x1, y1, x0, y1, x0, y0]);
const polyline = await eda.pcb_PrimitivePolyline.create('', 11, polygon, 10, false);
out.polylineId = polyline.getState_PrimitiveId();
out.polylineLayer = polyline.getState_Layer();

out.saved = await eda.pcb_Document.save();
try { out.zoomed = await eda.pcb_Document.zoomToBoardOutline(); } catch (e) { out.zoomError = String(e); }
out.saved2 = await eda.pcb_Document.save();
return out;
