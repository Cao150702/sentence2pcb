// sentence2pcb template: build a schematic page from a parts list + net map (net-label method)
// Usage:
//   scripts/eda.sh invoke --session <id> --code-file skill/templates/build_schematic.js --args '{
//     "parts": [{"ref":"U1","name":"NE555DR","x":300,"y":400,"rot":0}, ...],
//     "nets":  {"U1": {"1":"GND","2":"TRIG"}, ...},        // ref -> pinNumber -> net name
//     "nc":    {"U1": ["5","6"], ...},                      // ref -> pinNumbers to flag NoConnect
//     "outDir": "/abs/path/exports",                        // optional
//     "netlistName": "CASE_NET", "bomName": "CASE_BOM", "pngName": "CASE_SCH", "pngWidth": 1800
//   }'
// Rules baked in:
// - net labels auto-draw a 30-unit stub outward by pin side; the script pre-flights all stubs and
//   throws on cross-net overlap or stub-end landing on another net's pin.
// - extra schematic pages are deleted so the build always targets page 0.
// - A4 sheet is 1170x825 units; keep parts + 30-unit stubs inside the frame.
const args = (typeof __CLI__ !== 'undefined' && __CLI__.args) || {};
const parts = args.parts || [];
const nets = args.nets || {};
const noConnectPins = args.nc || {};
const SYS = args.sysLib || '0819f05c4eef4c71ace90d822a990e87';
const STUB = 30;
const OUT = args.outDir || null;
if (!parts.length) throw new Error('parts required');

const out = {};
let p = await eda.dmt_Project.getCurrentProjectInfo();
let board = (p.data || []).find(b => b.itemType === 'Board');
if (!board) throw new Error('no board in project');

out.removedPages = [];
for (const pg of (board.schematic.page || []).slice(1)) {
  try { out.removedPages.push({ name: pg.name, uuid: pg.uuid, r: await eda.dmt_Schematic.deleteSchematicPage(pg.uuid) }); }
  catch (e) { out.removedPages.push({ name: pg.name, uuid: pg.uuid, error: String(e && e.message || e) }); }
}
await eda.dmt_Project.waitForReady();
p = await eda.dmt_Project.getCurrentProjectInfo();
board = (p.data || []).find(b => b.itemType === 'Board');
const ctx = { projectId: p.uuid, schematicName: board.schematic.name, pageName: board.schematic.page[0].name };
out.ctx = ctx;

const pageUuid = board.schematic.page[0].uuid;
out.tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(out.tabId);

// 0) non-empty page guard: this template APPENDS. A failed/aborted earlier build leaves parts
// (and their net labels) behind; re-running would stack a second copy and merge nets. The only
// clean recovery is a full project reset — create_project.js now accepts {"projectUuid":"..."}.
try {
  const existing = await eda.sch_PrimitiveComponent.getAll(ESCH_PrimitiveComponentType.COMPONENT, false);
  out.existingComponents = (existing || []).length;
} catch (e) { out.existingComponents = -1; out.existingError = String(e && e.message || e); }
if (out.existingComponents > 0) throw new Error('page not empty (' + out.existingComponents + ' components on ' + ctx.pageName + '); reset the project first: create_project.js --args \'{"projectUuid":"' + ctx.projectId + '"}\'');
if (out.existingComponents < 0) throw new Error('cannot verify page is empty: ' + out.existingError);

// 1) place components and read back pin geometry
const placed = [];
for (const t of parts) {
  const r = await eda.sch_SourcePrimitiveComponent.add({
    ...ctx, libraryUuid: SYS, name: t.name, x: t.x, y: t.y,
    designator: t.ref, rotation: t.rot || 0, mirror: false
  });
  if (!r.ok) throw new Error(t.ref + ' add failed: ' + JSON.stringify(r.error));
  const g = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: r.value.primitiveId });
  if (!g.ok) throw new Error(t.ref + ' pin geometry failed: ' + JSON.stringify(g.error));
  placed.push({ ref: t.ref, name: t.name, primitiveId: r.value.primitiveId, pins: g.value });
}
out.placement = placed.map(x => ({
  ref: x.ref, name: x.name, id: x.primitiveId,
  pins: x.pins.map(pin => ({ id: pin.pinId, n: pin.pinNumber, name: pin.pinName, side: pin.side, x: pin.x, y: pin.y }))
}));

// 2) pre-flight: model every auto stub as a 30-unit segment outward by pin side
const dirMap = { left: [-1, 0], right: [1, 0], top: [0, 1], bottom: [0, -1] };
const segs = [];
const pinPts = [];
for (const comp of placed) {
  const map = nets[comp.ref] || {};
  for (const pin of comp.pins) {
    const net = map[pin.pinNumber];
    if (!net) continue;
    const d = dirMap[pin.side] || [0, 0];
    segs.push({ ref: comp.ref, pin: pin.pinNumber, net, x1: pin.x, y1: pin.y, x2: pin.x + d[0] * STUB, y2: pin.y + d[1] * STUB });
    pinPts.push({ ref: comp.ref, pin: pin.pinNumber, net, x: pin.x, y: pin.y });
  }
}
function segOverlap(a, b) {
  const ax = a.y1 === a.y2, bx = b.y1 === b.y2;
  if (ax && bx) {
    if (a.y1 !== b.y1) return null;
    const lo = Math.max(Math.min(a.x1, a.x2), Math.min(b.x1, b.x2));
    const hi = Math.min(Math.max(a.x1, a.x2), Math.max(b.x1, b.x2));
    return hi > lo ? { at: [lo, hi, a.y1] } : null;
  }
  if (!ax && !bx) {
    if (a.x1 !== b.x1) return null;
    const lo = Math.max(Math.min(a.y1, a.y2), Math.min(b.y1, b.y2));
    const hi = Math.min(Math.max(a.y1, a.y2), Math.max(b.y1, b.y2));
    return hi > lo ? { at: [a.x1, lo, hi] } : null;
  }
  const h = ax ? a : b, v = ax ? b : a;
  const hy = h.y1, vx = v.x1;
  const hLo = Math.min(h.x1, h.x2), hHi = Math.max(h.x1, h.x2);
  const vLo = Math.min(v.y1, v.y2), vHi = Math.max(v.y1, v.y2);
  if (vx >= hLo && vx <= hHi && hy >= vLo && hy <= vHi) return { at: [vx, hy] };
  return null;
}
const conflicts = [];
for (let i = 0; i < segs.length; i++) {
  for (let j = i + 1; j < segs.length; j++) {
    const a = segs[i], b = segs[j];
    if (a.net === b.net) continue;
    const hit = segOverlap(a, b);
    if (hit) conflicts.push({ a: a.ref + '.' + a.pin + ':' + a.net, b: b.ref + '.' + b.pin + ':' + b.net, at: hit.at });
  }
}
for (const s of segs) {
  for (const pp of pinPts) {
    if (pp.ref === s.ref && pp.pin === s.pin) continue;
    if (pp.net === s.net) continue;
    if (pp.x === s.x2 && pp.y === s.y2) conflicts.push({ a: s.ref + '.' + s.pin + ':' + s.net + ' stub-end', b: pp.ref + '.' + pp.pin + ':' + pp.net + ' pin', at: [pp.x, pp.y] });
  }
}
out.conflicts = conflicts;
out.labelExpected = segs.length;
if (conflicts.length) throw new Error('stub conflicts: ' + JSON.stringify(conflicts));

// 3) place net labels + NC flags
let labelCount = 0, ncCount = 0;
for (const comp of placed) {
  const map = nets[comp.ref] || {};
  const nc = noConnectPins[comp.ref] || [];
  for (const pin of comp.pins) {
    const net = map[pin.pinNumber];
    if (net) {
      const r = await eda.sch_SourcePrimitiveAttribute.addNetLabel({ ...ctx, net, x: pin.x, y: pin.y, rotation: 0 });
      if (!r.ok) throw new Error(comp.ref + '.' + pin.pinNumber + ' label ' + net + ' failed: ' + JSON.stringify(r.error));
      labelCount++;
    } else if (nc.includes(pin.pinNumber)) {
      const r = await eda.sch_SourcePin.setNoConnect({ ...ctx, primitiveId: comp.primitiveId, pinId: pin.pinId, noConnect: true });
      if (!r.ok) throw new Error(comp.ref + '.' + pin.pinNumber + ' NC failed: ' + JSON.stringify(r.error));
      ncCount++;
    }
  }
}
out.labelCount = labelCount;
out.noConnect = ncCount;

// 4) save + wait + quality gates
out.saved = await eda.sch_Document.save();
out.persist = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
out.consistent = await eda.sch_Document.waitForAllDocsConsistent();
await new Promise(r => setTimeout(r, 1500));
try { out.drcVerbose = await eda.sch_Drc.check(true, false, true); } catch (e) { out.drcVerboseError = String(e && e.message || e); }
try { out.drcPassed = await eda.sch_Drc.check(true, false, false); } catch (e) { out.drcPassedError = String(e && e.message || e); }

// 5) optional exports
if (args.netlistName) {
  try {
    const nf = await eda.sch_ManufactureData.getNetlistFile(args.netlistName, 'Protel2');
    out.netlist = nf ? { name: nf.name, size: nf.size, text: await nf.text() } : null;
  } catch (e) { out.netlistError = String(e && e.message || e); }
}
if (args.bomName) {
  try {
    const bom = await eda.sch_ManufactureData.getBomFile(args.bomName, 'csv');
    out.bom = bom ? { name: bom.name, size: bom.size, text: await bom.text() } : null;
  } catch (e) { out.bomError = String(e && e.message || e); }
}
if (args.pngName && OUT) {
  try {
    const png = await eda.sch_ManufactureData.getPngFile(args.pngName, { width: args.pngWidth || 1800 });
    out.png = png ? { name: png.name, size: png.size } : null;
    if (png) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem(OUT + '/' + png.name, png, undefined);
  } catch (e) { out.pngError = String(e && e.message || e); }
}
return out;
