// Step 8: verify routed geometry (lines/arcs/vias), save, and confirm DRC
const out = {};
try {
  const lines = await eda.pcb_PrimitiveLine.getAll();
  out.lines = lines.length;
  out.linesByLayer = lines.reduce((m, l) => { const k = String(l.getState_Layer()); m[k] = (m[k] || 0) + 1; return m; }, {});
  out.sampleTrack = lines.slice(0, 2).map(l => ({ layer: l.getState_Layer(), net: l.getState_Net(), width: l.getState_LineWidth ? l.getState_LineWidth() : null }));
} catch (e) { out.linesError = String(e); }
try {
  const arcs = await eda.pcb_PrimitiveArc.getAll();
  out.arcs = arcs.length;
} catch (e) { out.arcsError = String(e); }
try {
  const vias = await eda.pcb_PrimitiveVia.getAll();
  out.vias = vias.length;
  out.sampleVia = vias.slice(0, 2).map(v => ({ x: v.getState_X(), y: v.getState_Y(), net: v.getState_Net ? v.getState_Net() : null }));
} catch (e) { out.viasError = String(e); }

// ratsnest: count remaining unrouted connections
try {
  const r = await eda.pcb_Document.getRatlines();
  out.ratlines = r;
} catch (e) { out.ratlinesError = String(e); }

out.saved = await eda.pcb_Document.save();
return out;
