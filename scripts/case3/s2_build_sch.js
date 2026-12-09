// Case3 step2: build schematic (18 parts: USB-C + AMS1117-3.3 + ESP32-C3-MINI-1 + I2C OLED)
const OUT = '/Users/ai-bot/Library/Application Support/Linger/computer/state/context-views/daf776e597ff1aa9db83f7eb6c0f5dc5/workspace/playground/workitem_4ed87ee55abc11b5a79995ff5fa186d1/case3/exports';
const SYS = '0819f05c4eef4c71ace90d822a990e87';
const STUB = 30; // net-label auto-stub length (10mil units)

const out = {};
let p = await eda.dmt_Project.getCurrentProjectInfo();
let board = (p.data || []).find(b => b.itemType === 'Board');
if (!board) throw new Error('no board in project');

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
  ['J1',   'TYPE-C-31-M-12',        120, 400, 0],
  ['R1',   '0603WAF5101T5E',        210, 500, 90],
  ['R2',   '0603WAF5101T5E',        210, 300, 90],
  ['C1',   'CL21A106KAYNNNE',       320, 500, 90],
  ['C2',   'CC0603KRX7R9BB104',     320, 380, 90],
  ['U1',   'AMS1117-3.3_C6186',     460, 430, 0],
  ['C3',   'CL21A226MAQNNNE',       540, 520, 90],
  ['C4',   'CC0603KRX7R9BB104',     640, 520, 90],
  ['C5',   'CC0603KRX7R9BB104',     740, 520, 90],
  ['U2',   'ESP32-C3-MINI-1',       760, 350, 0],
  ['R3',   '0603WAF1002T5E',        620, 340, 90],
  ['C6',   'CL10A105KB8NNNC',       650, 180, 90],
  ['SW1',  'TS-1187A-B-A-B',        620, 250, 0],
  ['SW2',  'TS-1187A-B-A-B',        880, 250, 0],
  ['R6',   '0603WAF1002T5E',        880, 340, 90],
  ['R4',   '0603WAF4701T5E',        900, 520, 90],
  ['R5',   '0603WAF4701T5E',        960, 470, 90],
  ['OLED1','0.96OLED_4P_MODULE_JX', 1040, 400, 180]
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
  R1: { '1': 'CC1N', '2': 'GND' },
  R2: { '1': 'CC2N', '2': 'GND' },
  C1: { '1': 'VBUS', '2': 'GND' },
  C2: { '1': 'VBUS', '2': 'GND' },
  U1: { '1': 'GND', '2': '3V3', '3': 'VBUS', '4': '3V3' },
  C3: { '1': '3V3', '2': 'GND' },
  C4: { '1': '3V3', '2': 'GND' },
  C5: { '1': '3V3', '2': 'GND' },
  U2: { '1': 'GND', '2': 'GND', '3': '3V3', '8': 'EN', '11': 'GND', '14': 'GND', '18': 'SDA', '19': 'SCL', '23': 'BOOTN',
        '36': 'GND', '37': 'GND', '38': 'GND', '39': 'GND', '40': 'GND', '41': 'GND', '42': 'GND', '43': 'GND', '44': 'GND',
        '45': 'GND', '46': 'GND', '47': 'GND', '48': 'GND', '49': 'GND', '50': 'GND', '51': 'GND', '52': 'GND', '53': 'GND' },
  R3: { '1': '3V3', '2': 'EN' },
  C6: { '1': 'EN', '2': 'GND' },
  SW1: { '1': 'EN', '4': 'GND' },
  SW2: { '1': 'BOOTN', '4': 'GND' },
  R6: { '1': '3V3', '2': 'BOOTN' },
  R4: { '1': '3V3', '2': 'SDA' },
  R5: { '1': '3V3', '2': 'SCL' },
  OLED1: { '1': 'GND', '2': '3V3', '3': 'SCL', '4': 'SDA' }
};
const noConnectPins = {
  J1: ['B8', 'B7', 'A6', 'A7', 'B6', 'A8'],
  U2: ['4', '5', '6', '7', '9', '10', '12', '13', '15', '16', '17', '20', '21', '22', '24', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '35'],
  SW1: ['2', '3'],
  SW2: ['2', '3']
};

// ---- pre-flight: each label stub is a 30-unit segment outward by pin side ----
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

// ---- place net labels + NC flags ----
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
out.noConnect = ncResults.length;

out.saved = await eda.sch_Document.save();
out.persist = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
out.consistent = await eda.sch_Document.waitForAllDocsConsistent();
await new Promise(r => setTimeout(r, 1500));

try { out.drcVerbose = await eda.sch_Drc.check(true, false, true); } catch (e) { out.drcVerboseError = String(e && e.message || e); }
try { out.drcPassed = await eda.sch_Drc.check(true, false, false); } catch (e) { out.drcPassedError = String(e && e.message || e); }

try {
  const nf = await eda.sch_ManufactureData.getNetlistFile('CASE3_NET', 'Protel2');
  out.netlist = nf ? { name: nf.name, size: nf.size, text: await nf.text() } : null;
} catch (e) { out.netlistError = String(e && e.message || e); }
try {
  const bom = await eda.sch_ManufactureData.getBomFile('CASE3_BOM', 'csv');
  out.bom = bom ? { name: bom.name, size: bom.size, text: await bom.text() } : null;
} catch (e) { out.bomError = String(e && e.message || e); }
try {
  const png = await eda.sch_ManufactureData.getPngFile('CASE3_SCH', { width: 1800 });
  out.png = png ? { name: png.name, size: png.size } : null;
  if (png) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem(OUT + '/' + png.name, png, undefined);
} catch (e) { out.pngError = String(e && e.message || e); }
return out;
