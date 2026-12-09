// sentence2pcb template: PCB flow — import -> auto-layout -> board outline -> auto-route -> DRC
// Usage (one-shot, small boards):
//   scripts/eda.sh invoke --session <id> --code-file skill/templates/pcb_flow.js \
//     --timeout 900000 --args '{"pcbUuid":"<uuid>","marginMil":60,"layers":[1,2]}'
// Usage (staged, larger boards — the router can outlive one invoke's budget):
//   ... --args '{"pcbUuid":"<uuid>","stage":"prepare","marginMil":60}'   # import+layout+outline
//   ... --args '{"pcbUuid":"<uuid>","stage":"route"}'                    # clear+start -> {routeJobId}
//   ... --args '{"pcbUuid":"<uuid>","stage":"finish","jobId":"<id>"}'    # poll+DRC+save (id optional)
// Stages (each saved; safe to re-run):
//   1. importChanges(force) from schematic
//   2. startAutoLayout() job + poll          (pad-packing; bodies of modules may overhang)
//   3. board outline = union(pads, footprint fullBBox rotated) + margin  (layer 11)
//   4. clearRouting('all') + startAutoRouting({optimization: COMPLETION, cornerStyle: DEGREE_45})
//   5. poll job to completed, then PCB DRC + ratlines + save
// Notes baked in (learned in cases 2/3/4):
//   - ULTRA_FAST engine leaves ratlines/DRC violations on small boards; use classic COMPLETION.
//   - getAutoJobStatus returns {state} (queued/running/completed/canceled/failed), not {status}.
//   - the placed component's getState_Footprint() resolves to a project-local copy whose
//     lib_Footprint.getGeometry is undefined; resolve via lib_Device.search(name) -> dev.footprint.
//   - v0.3 (case3 v2, 21 parts): one-shot "all" exceeded a single 570 s invoke; the route job kept
//     running inside the editor and finished with 0 ratlines after the CLI client died. Use
//     stage=prepare/route/finish so every invoke stays short; "finish" can attach to a finished job.
const args = (typeof __CLI__ !== 'undefined' && __CLI__.args) || {};
const PCB_UUID = args.pcbUuid;
const MARGIN = args.marginMil != null ? args.marginMil : 60;
const LAYERS = args.layers || [1, 2];
const POLL_MS = args.pollMs || 6000;
const TIMEOUT_MS = args.timeoutMs || 480000;
const STAGE = args.stage || 'all';
if (!PCB_UUID) throw new Error('pcbUuid required');

const out = { stage: STAGE };
out.tabId = await eda.dmt_EditorControl.openDocument(PCB_UUID);
if (!out.tabId) throw new Error('openDocument(PCB) returned empty');
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(out.tabId);
if (!out.docReady) throw new Error('PCB document not ready');

async function waitJob(jobId) {
  const t0 = Date.now();
  let st = null;
  while (Date.now() - t0 < TIMEOUT_MS) {
    await new Promise(r => setTimeout(r, POLL_MS));
    st = await eda.pcb_Document.getAutoJobStatus(jobId);
    if (st && (st.state === 'completed' || st.state === 'failed' || st.state === 'canceled')) break;
  }
  return st;
}

async function prepare() {
  // ---- stage 1: import changes ----
  out.imported = await eda.pcb_Document.importChanges(undefined, true);
  await eda.pcb_Document.save();
  const comps0 = await eda.pcb_PrimitiveComponent.getAll();
  out.componentCount = comps0.length;

  // ---- stage 2: auto-layout ----
  try {
    const lay = await eda.pcb_Document.startAutoLayout();
    out.layoutJobId = lay && lay.jobId;
    out.layoutStatus = await waitJob(out.layoutJobId);
  } catch (e) { out.layoutError = String(e && e.message || e); }
  await new Promise(r => setTimeout(r, 1000));
  await eda.pcb_Document.save();

  // ---- stage 3: board outline covering real component bodies ----
  const polys0 = await eda.pcb_PrimitivePolyline.getAll();
  const oldOutline = polys0.filter(pl => pl.getState_Layer() === 11).map(pl => pl.getState_PrimitiveId());
  if (oldOutline.length) out.outlineDeleted = await eda.pcb_PrimitivePolyline.delete(oldOutline);

  const comps = await eda.pcb_PrimitiveComponent.getAll();
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  function grow(x0, y0, x1, y1) {
    if (x0 < minX) minX = x0; if (x1 > maxX) maxX = x1;
    if (y0 < minY) minY = y0; if (y1 > maxY) maxY = y1;
  }
  for (const c of comps) {
    const pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
    for (const pin of pins) {
      try { grow(pin.getState_X(), pin.getState_Y(), pin.getState_X(), pin.getState_Y()); } catch (e) {}
    }
  }
  const fpInfo = [];
  for (const c of comps) {
    const rec = { d: c.getState_Designator() };
    try {
      const x = c.getState_X(), y = c.getState_Y();
      const rot = ((c.getState_Rotation() % 360) + 360) % 360;
      let devName = '';
      try { const ck = c.getState_Component(); devName = ck && ck.uuid && (ck.uuid.name || ''); } catch (e) {}
      if (!devName) throw new Error('no device name');
      const items = await eda.lib_Device.search(devName);
      const dev = (items || []).find(it => it.name === devName);
      if (!dev) throw new Error('device not found: ' + devName);
      const fpRef = dev.footprint || (dev.footprintUuid ? { uuid: dev.footprintUuid, libraryUuid: dev.libraryUuid } : null);
      if (!fpRef) throw new Error('no footprint ref');
      const g = await eda.lib_Footprint.getGeometry(fpRef.uuid, fpRef.libraryUuid);
      if (!g || !g.fullBBox) throw new Error('no fullBBox');
      const b = g.fullBBox;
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
  out.fallbackFootprints = fpInfo.filter(f => f.error).map(f => f.d);
  const x0 = Math.round(minX - MARGIN), y0 = Math.round(minY - MARGIN);
  const x1 = Math.round(maxX + MARGIN), y1 = Math.round(maxY + MARGIN);
  out.outline = [x0, y0, x1, y1];
  out.boardSizeMM = [((x1 - x0) * 0.0254).toFixed(1), ((y1 - y0) * 0.0254).toFixed(1)];
  const polygon = eda.pcb_MathPolygon.createPolygon([x0, y0, 'L', x1, y0, x1, y1, x0, y1, x0, y0]);
  const polyline = await eda.pcb_PrimitivePolyline.create('', 11, polygon, 10, false);
  out.outlineId = polyline.getState_PrimitiveId();
  await eda.pcb_Document.save();
  try { out.zoomed = await eda.pcb_Document.zoomToBoardOutline(); } catch (e) { out.zoomError = String(e); }
}

async function route() {
  try { out.cleared = await eda.pcb_Document.clearRouting('all'); } catch (e) { out.clearError = String(e && e.message || e); }
  await eda.pcb_Document.save();
  const job = await eda.pcb_Document.startAutoRouting({
    optimization: EPCB_AutoRoutingOptimization.COMPLETION,
    cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45,
    existingPrimitiveMode: EPCB_AutoRoutingExistingPrimitiveMode.REMOVE,
    layers: LAYERS
  });
  out.routeJobId = job && job.jobId;
  out.routeStatus = job && job.state ? job : undefined;
  out.savedAfterStart = await eda.pcb_Document.save();
}

async function finish() {
  // Attach to the route job if the caller names it; otherwise assume it already finished
  // (a previous invoke may have died while the editor kept routing).
  if (args.jobId) {
    out.routeJobId = args.jobId;
    out.routeStatus = await waitJob(args.jobId);
  }
  // ---- stage 5: quality gates ----
  await new Promise(r => setTimeout(r, 1000));
  out.saved = await eda.pcb_Document.save();
  try { out.drcDetails = await eda.pcb_Drc.check(true, false, true); } catch (e) { out.drcError = String(e && e.message || e); }
  try { out.drcPass = await eda.pcb_Drc.check(true, false, false); } catch (e) { out.drcBoolError = String(e && e.message || e); }
  try { const r = await eda.pcb_Document.getRatlines(); out.ratlines = { total: r && r.total, hasMore: r && r.hasMore }; } catch (e) { out.ratlinesError = String(e && e.message || e); }
  try {
    const lines = await eda.pcb_PrimitiveLine.getAll();
    out.lines = lines.length;
    out.linesByLayer = lines.reduce((m, l) => { const k = String(l.getState_Layer()); m[k] = (m[k] || 0) + 1; return m; }, {});
  } catch (e) { out.linesError = String(e && e.message || e); }
  try { out.vias = (await eda.pcb_PrimitiveVia.getAll()).length; } catch (e) { out.viasError = String(e && e.message || e); }
  out.saved2 = await eda.pcb_Document.save();
}

if (STAGE === 'prepare') {
  await prepare();
} else if (STAGE === 'route') {
  await route();
} else if (STAGE === 'finish') {
  await finish();
} else {
  await prepare();
  await route();
  await finish();
}
return out;
