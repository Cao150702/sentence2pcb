// Case2 step2 v2: build schematic (24 parts) with stub-aware layout + geometry pre-check
const OUT = '/Users/ai-bot/Library/Application Support/Linger/computer/state/context-views/daf776e597ff1aa9db83f7eb6c0f5dc5/workspace/playground/workitem_4ed87ee55abc11b5a79995ff5fa186d1/case2/exports';
const SYS = '0819f05c4eef4c71ace90d822a990e87';
const STUB = 30; // EasyEDA net label auto-stub length (10mil units)

const out = {};
let p = await eda.dmt_Project.getCurrentProjectInfo();
let board = (p.data || []).find(b => b.itemType === 'Board');
if (!board) throw new Error('no board in project');

// keep only the first schematic page
const extraPages = (board.schematic.page || []).slice(1);
out.removedPages = [];
for (const pg of extraPages) {
  try { out.removedPages.push({ name: pg.name, uuid: pg.uuid, r: await eda.dmt_Schematic.deleteSchematicPage(pg.uuid) }); }
  catch (e) { out.removedPages.push({ name: pg.name, uuid: pg.uuid, error: String(e && e.message || e) }); }
}
await eda.dmt_Project.waitForReady();
p = await eda.dmt_Project.getCurrentProjectInfo();
board = (p.data || []).find(b => b.itemType === 'Board');
const ctx = { projectId: p.uuid, schematicName: board.schematic.name, pageName: board.schematic.page[0].name };
out.ctx = ctx;

const pageUuid = board.schematic.page[0].uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
out.tabId = tabId;
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(tabId);

// [designator, deviceName, x, y, rotation]
const parts = [
  ['J1',  'TYPE-C-31-M-12',   130, 420, 0],
  ['R2',  '0603WAF5101T5E',   280, 600, 90],
  ['R3',  '0603WAF5101T5E',   280, 470, 90],
  ['U1',  'TP4056-42-ESOP8',  480, 620, 0],
  ['C1',  'CL21A106KAYNNNE',  360, 740, 90],
  ['C2',  'CC0603KRX7R9BB104',480, 750, 90],
  ['R5',  '0603WAF1001T5E',   660, 700, 90],
  ['D1',  'KT-0603R',         660, 620, 0],
  ['R6',  '0603WAF1001T5E',   780, 700, 90],
  ['D2',  'KT-0603G',         780, 620, 0],
  ['C3',  'CL21A106KAYNNNE',  660, 500, 90],
  ['R4',  '0603WAF1201T5E',   380, 480, 90],
  ['R1',  '0603WAF1000T5E',   740, 540, 90],
  ['C5',  'CC0603KRX7R9BB104',850, 540, 90],
  ['U2',  'DW01',             620, 420, 0],
  ['Q1',  '8205A',            780, 420, 0],
  ['CN1', 'XH-2A',            930, 420, 0],
  ['U3',  'NE555DR',          420, 300, 0],
  ['R7',  '0603WAF1001T5E',   600, 430, 90],
  ['R8',  '0603WAF6802T5E',   600, 300, 90],
  ['C4',  'CL21A106KAYNNNE',  720, 300, 90],
  ['C6',  'CC0603KRX7R9BB104',420, 160, 90],
  ['R9',  '0603WAF4700T5E',   280, 300, 90],
  ['D3',  'KT-0603B',         170, 300, 0]
];

const placed = [];
for (const [ref, name, x, y, rot] of parts) {
  const r = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, libraryUuid: SYS, name, x, y, designator: ref, rotation: rot, mirror: false });
  if (!r.ok) throw new Error(ref + ' add failed: ' + JSON.stringify(r.error));
  const g = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: r.value.primitiveId });
  if (!g.ok) throw new Error(ref + ' pin geometry failed: ' + JSON.stringify(g.error));
  placed.push({ ref, name, primitiveId: r.value.primitiveId, pins: g.value });
}
out.placement = placed.map(x => ({
  ref: x.ref, name: x.name, id: x.primitiveId,
  pins: x.pins.map(p => ({ id: p.pinId, n: p.pinNumber, name: p.pinName, side: p.side, x: p.x, y: p.y }))
}));

const nets = {
  J1: { 'A1B12': 'GND', 'A4B9': 'VBUS', 'B4A9': 'VBUS', 'B1A12': 'GND', 'A5': 'CC1N', 'B5': 'CC2N', '1': 'GND', '2': 'GND', '3': 'GND', '4': 'GND' },
  U1: { '5': 'VBAT', '1': 'GND', '2': 'PROG', '3': 'GND', '4': 'VBUS', '8': 'VBUS', '7': 'CHGK', '6': 'LEDSK', '9': 'GND' },
  U2: { '1': 'G1N', '2': 'GND', '3': 'G2N', '4': 'BATN', '5': 'VDDF', '6': 'BATN' },
  Q1: { '1': 'CD', '2': 'BATN', '3': 'BATN', '4': 'G1N', '5': 'G2N', '6': 'GND', '7': 'GND', '8': 'CD' },
  CN1: { '1': 'VBAT', '2': 'BATN' },
  U3: { '1': 'GND', '2': 'TIM', '3': 'OUT555', '4': 'VBAT', '5': 'CONT555', '6': 'TIM', '7': 'DISCH555', '8': 'VBAT' },
  R1: { '1': 'VBAT', '2': 'VDDF' },
  R2: { '1': 'CC1N', '2': 'GND' },
  R3: { '1': 'CC2N', '2': 'GND' },
  R4: { '1': 'PROG', '2': 'GND' },
  R5: { '1': 'VBUS', '2': 'CHGA' },
  R6: { '1': 'VBUS', '2': 'LEDSA' },
  R7: { '1': 'DISCH555', '2': 'VBAT' },
  R8: { '1': 'TIM', '2': 'DISCH555' },
  R9: { '1': 'LED555A', '2': 'OUT555' },
  C1: { '1': 'VBUS', '2': 'GND' },
  C2: { '1': 'VBUS', '2': 'GND' },
  C3: { '1': 'VBAT', '2': 'GND' },
  C4: { '1': 'GND', '2': 'TIM' },
  C5: { '1': 'VDDF', '2': 'BATN' },
  C6: { '1': 'CONT555', '2': 'GND' },
  D1: { '1': 'CHGA', '2': 'CHGK' },
  D2: { '1': 'LEDSA', '2': 'LEDSK' },
  D3: { '1': 'LED555A', '2': 'GND' }
};
const noConnectPins = { J1: ['B8', 'B7', 'A6', 'A7', 'B6', 'A8'] };

// ---- pre-flight: compute each pin's label stub (30 units outward by side) and check for conflicts ----
const dirMap = { left: [-1, 0], right: [1, 0], top: [0, 1], bottom: [0, -1] };
const segs = [];
const pinPts = [];
for (const comp of placed) {
  const map = nets[comp.ref] || {};
  for (const pin of comp.pins) {
    const net = map[pin.pinNumber];
    if (!net) continue;
    const d = dirMap[pin.side] || [0, 0];
    const seg = { ref: comp.ref, pin: pin.pinNumber, net, x1: pin.x, y1: pin.y, x2: pin.x + d[0] * STUB, y2: pin.y + d[1] * STUB };
    segs.push(seg);
    pinPts.push({ ref: comp.ref, pin: pin.pinNumber, net, x: pin.x, y: pin.y });
  }
}
function segOverlap(a, b) {
  // axis-aligned segments only
  const ax = a.y1 === a.y2, bx = b.y1 === b.y2;
  if (ax && bx) {
    if (a.y1 !== b.y1) return null;
    const lo = Math.max(Math.min(a.x1, a.x2), Math.min(b.x1, b.x2));
    const hi = Math.min(Math.max(a.x1, a.x2), Math.max(b.x1, b.x2));
    return hi > lo ? { at: [lo, hi, a.y1] } : null; // overlap length > 0
  }
  if (!ax && !bx) {
    if (a.x1 !== b.x1) return null;
    const lo = Math.max(Math.min(a.y1, a.y2), Math.min(b.y1, b.y2));
    const hi = Math.min(Math.max(a.y1, a.y2), Math.max(b.y1, b.y2));
    return hi > lo ? { at: [a.x1, lo, hi] } : null;
  }
  // perpendicular: check intersection point lies on both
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
// stub endpoints landing on another component's pin of a different net
for (const s of segs) {
  for (const pp of pinPts) {
    if (pp.ref === s.ref && pp.pin === s.pin) continue;
    if (pp.net === s.net) continue;
    if (pp.x === s.x2 && pp.y === s.y2) conflicts.push({ a: s.ref + '.' + s.pin + ':' + s.net + ' stub-end', b: pp.ref + '.' + pp.pin + ':' + pp.net + ' pin', at: [pp.x, pp.y] });
  }
}
out.conflicts = conflicts;
if (conflicts.length) throw new Error('stub conflicts: ' + JSON.stringify(conflicts));

// ---- place net labels ----
const labels = [];
const ncResults = [];
for (const comp of placed) {
  const map = nets[comp.ref] || {};
  const nc = noConnectPins[comp.ref] || [];
  for (const pin of comp.pins) {
    const net = map[pin.pinNumber];
    if (net) {
      const r = await eda.sch_SourcePrimitiveAttribute.addNetLabel({ ...ctx, net, x: pin.x, y: pin.y, rotation: 0 });
      if (!r.ok) throw new Error(comp.ref + '.' + pin.pinNumber + ' label ' + net + ' failed: ' + JSON.stringify(r.error));
      labels.push({ ref: comp.ref, pin: pin.pinNumber, net });
    } else if (nc.includes(pin.pinNumber)) {
      const r = await eda.sch_SourcePin.setNoConnect({ ...ctx, primitiveId: comp.primitiveId, pinId: pin.pinId, noConnect: true });
      if (!r.ok) throw new Error(comp.ref + '.' + pin.pinNumber + ' NC failed: ' + JSON.stringify(r.error));
      ncResults.push({ ref: comp.ref, pin: pin.pinNumber });
    }
  }
}
out.labelCount = labels.length;
out.noConnect = ncResults;

out.saved = await eda.sch_Document.save();
out.persist = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
out.consistent = await eda.sch_Document.waitForAllDocsConsistent();
await new Promise(r => setTimeout(r, 1500));

try { out.drcVerbose = await eda.sch_Drc.check(true, false, true); } catch (e) { out.drcVerboseError = String(e && e.message || e); }
try { out.drcPassed = await eda.sch_Drc.check(true, false, false); } catch (e) { out.drcPassedError = String(e && e.message || e); }

try {
  const nf = await eda.sch_ManufactureData.getNetlistFile('CASE2_NET', 'Protel2');
  out.netlist = nf ? { name: nf.name, size: nf.size, text: await nf.text() } : null;
} catch (e) { out.netlistError = String(e && e.message || e); }
try {
  const bom = await eda.sch_ManufactureData.getBomFile('CASE2_BOM', 'csv');
  out.bom = bom ? { name: bom.name, size: bom.size, text: await bom.text() } : null;
} catch (e) { out.bomError = String(e && e.message || e); }
try {
  const png = await eda.sch_ManufactureData.getPngFile('CASE2_SCH', { width: 1800 });
  out.png = png ? { name: png.name, size: png.size } : null;
  if (png) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem(OUT + '/' + png.name, png, undefined);
} catch (e) { out.pngError = String(e && e.message || e); }
return out;
