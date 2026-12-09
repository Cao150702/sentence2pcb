// Step 4: compute component pad bbox, draw board outline (layer 11), save
const out = {};
const comps = await eda.pcb_PrimitiveComponent.getAll();
out.count = comps.length;

let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
const per = [];
for (const c of comps) {
  const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  let px = [], py = [];
  for (const p of pins) {
    try { px.push(p.getState_X()); py.push(p.getState_Y()); } catch (e) {}
  }
  const rec = {
    designator: c.getState_Designator(),
    x: c.getState_X(), y: c.getState_Y(), rotation: c.getState_Rotation(),
    pads: pins.length,
    padX: px.length ? [Math.min(...px), Math.max(...px)] : null,
    padY: py.length ? [Math.min(...py), Math.max(...py)] : null
  };
  per.push(rec);
  if (px.length) {
    minX = Math.min(minX, ...px); maxX = Math.max(maxX, ...px);
    minY = Math.min(minY, ...py); maxY = Math.max(maxY, ...py);
  } else {
    minX = Math.min(minX, rec.x); maxX = Math.max(maxX, rec.x);
    minY = Math.min(minY, rec.y); maxY = Math.max(maxY, rec.y);
  }
}
out.perComponent = per;
out.padBBox = [minX, minY, maxX, maxY];

// Board outline: pad bbox + pad half-size allowance (60) + board margin (150)
const M = 60 + 150;
const x0 = Math.round(minX - M), y0 = Math.round(minY - M);
const x1 = Math.round(maxX + M), y1 = Math.round(maxY + M);
out.outline = [x0, y0, x1, y1];
out.boardSizeMil = [x1 - x0, y1 - y0];
out.boardSizeMM = [((x1 - x0) * 0.0254).toFixed(1), ((y1 - y0) * 0.0254).toFixed(1)];

const polygon = eda.pcb_MathPolygon.createPolygon([x0, y0, 'L', x1, y0, x1, y1, x0, y1, x0, y0]);
out.polygonSource = polygon.getSource();
const polyline = await eda.pcb_PrimitivePolyline.create('', 11, polygon, 10, false);
out.polylineId = polyline.getState_PrimitiveId();
out.polylineLayer = polyline.getState_Layer();

out.saved = await eda.pcb_Document.save();
try {
  out.zoomed = await eda.pcb_Document.zoomToBoardOutline();
} catch (e) { out.zoomError = String(e); }
// re-save so the outline persists with viewport
out.saved2 = await eda.pcb_Document.save();
return out;
