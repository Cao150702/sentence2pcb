// Case3 step5c: rebuild board outline covering full component bodies (3D/fullBBox via device search)
const out = {};
const PCB_UUID = '0f6c2ced660ca706';
const tabId = await eda.dmt_EditorControl.openDocument(PCB_UUID);
out.tabId = tabId;
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(tabId);

// 1) remove existing outline polylines (layer 11)
const polys = await eda.pcb_PrimitivePolyline.getAll();
const outlineIds = polys.filter(p => p.getState_Layer() === 11).map(p => p.getState_PrimitiveId());
out.removedPolylineIds = outlineIds;
if (outlineIds.length) out.deleted = await eda.pcb_PrimitivePolyline.delete(outlineIds);

const comps = await eda.pcb_PrimitiveComponent.getAll();
out.count = comps.length;

let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
function grow(x0, y0, x1, y1) {
  if (x0 < minX) minX = x0; if (x1 > maxX) maxX = x1;
  if (y0 < minY) minY = y0; if (y1 > maxY) maxY = y1;
}

// 2) pad centers (lower bound)
for (const c of comps) {
  const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of pins) {
    try { grow(p.getState_X(), p.getState_Y(), p.getState_X(), p.getState_Y()); } catch (e) {}
  }
}

// 3) footprint fullBBox from system library (device search -> lib_Footprint.getGeometry)
const fpInfo = [];
for (const c of comps) {
  const d = c.getState_Designator();
  const x = c.getState_X(), y = c.getState_Y();
  const rot = ((c.getState_Rotation() % 360) + 360) % 360;
  const rec = { d, x, y, rot };
  try {
    let devName = '';
    try { const ck = c.getState_Component(); devName = ck && ck.uuid && (ck.uuid.name || ''); } catch (e) {}
    rec.devName = devName;
    if (!devName) throw new Error('no device name');
    const items = await eda.lib_Device.search(devName);
    const dev = (items || []).find(it => it.name === devName);
    if (!dev) throw new Error('device not found: ' + devName);
    const fpRef = dev.footprint || (dev.footprintUuid ? { uuid: dev.footprintUuid, libraryUuid: dev.libraryUuid } : null);
    if (!fpRef) throw new Error('no footprint ref');
    const g = await eda.lib_Footprint.getGeometry(fpRef.uuid, fpRef.libraryUuid);
    if (!g || !g.fullBBox) throw new Error('no fullBBox');
    const b = g.fullBBox;
    rec.local = [b.minX, b.minY, b.maxX, b.maxY];
    // rotate the 4 corners around the component anchor
    const th = rot * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
    let gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
    for (const [u, v] of [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]]) {
      const gx = x + u * cs - v * sn;
      const gy = y + u * sn + v * cs;
      if (gx < gx0) gx0 = gx; if (gx > gx1) gx1 = gx;
      if (gy < gy0) gy0 = gy; if (gy > gy1) gy1 = gy;
    }
    rec.global = [gx0, gy0, gx1, gy1];
    grow(gx0, gy0, gx1, gy1);
  } catch (e) { rec.error = String(e && e.message || e); }
  fpInfo.push(rec);
}
out.footprints = fpInfo;
out.unionBBox = [minX, minY, maxX, maxY];

// 4) outline with 60 mil margin
const M = 60;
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
