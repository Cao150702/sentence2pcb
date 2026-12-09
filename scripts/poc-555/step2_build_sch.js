const ROOT = '/Users/ai-bot/Documents/LCEDA-Pro/projects/一句话打样POC · 555呼吸灯';
const out = {};
const p = await eda.dmt_Project.getCurrentProjectInfo();
const board = (p.data || []).find(b => b.itemType === 'Board' && b.name === 'Board1_1');
if (!board) throw new Error('board not found: ' + JSON.stringify((p.data||[]).map(b=>b.name)));
const ctx = { projectId: p.uuid, schematicName: board.schematic.name, pageName: board.schematic.page[0].name };
out.ctx = ctx;
const pageUuid = board.schematic.page[0].uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
out.tabId = tabId;
out.docReady = await eda.dmt_EditorControl.waitForDocumentReady(tabId);

const SYS = '0819f05c4eef4c71ace90d822a990e87';
const parts = [
  ['U1', 'NE555DR', 450, 450, 90],
  ['R1', '0603WAF1001T5E', 700, 530, 90],
  ['R2', '0603WAF6802T5E', 700, 430, 90],
  ['R3', '0603WAF4700T5E', 350, 350, 90],
  ['C1', 'CL21A106KAYNNNE_C15850', 700, 350, 90],
  ['C2', 'CC0603KRX7R9BB104', 560, 600, 90],
  ['D1', 'KT-0603R', 350, 280, 0]
];
const placed = [];
for (const [ref, name, x, y, rot] of parts) {
  const r = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, libraryUuid: SYS, name, x, y, designator: ref, rotation: rot, mirror: false });
  if (!r.ok) throw new Error(ref + ' add: ' + JSON.stringify(r.error));
  const g = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: r.value.primitiveId });
  if (!g.ok) throw new Error(ref + ' pins: ' + JSON.stringify(g.error));
  placed.push({ ref, name, id: r.value.primitiveId, addValue: r.value, pins: g.value });
}
out.placed = placed.map(x => ({ ref: x.ref, id: x.id, addValue: x.addValue, pins: x.pins }));

const nets = {
  U1: { '1': 'GND', '2': 'THRES', '3': 'OUT', '4': '5V', '5': 'CONT', '6': 'THRES', '7': 'DISCH', '8': '5V' },
  R1: { '1': 'DISCH', '2': '5V' },
  R2: { '1': 'THRES', '2': 'DISCH' },
  R3: { '1': 'LED_A', '2': 'OUT' },
  C1: { '1': 'GND', '2': 'THRES' },
  C2: { '1': 'CONT', '2': 'GND' },
  D1: { '1': 'LED_A', '2': 'GND' }
};
const labels = [];
for (const comp of placed) {
  const map = nets[comp.ref] || {};
  for (const pin of comp.pins) {
    const net = map[pin.pinNumber];
    if (!net) continue;
    const r = await eda.sch_SourcePrimitiveAttribute.addNetLabel({ ...ctx, net, x: pin.x, y: pin.y, rotation: 0 });
    labels.push({ ref: comp.ref, pin: pin.pinNumber, net, x: pin.x, y: pin.y, ok: r.ok, error: r.ok ? undefined : r.error, value: r.ok ? r.value : undefined });
    if (!r.ok) out.labelError = { ref: comp.ref, pin: pin.pinNumber, error: r.error };
  }
}
out.labels = labels;

out.saved = await eda.sch_Document.save();
let persist = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
out.persist = persist;
out.consistent = await eda.sch_Document.waitForAllDocsConsistent();

try { out.drcVerbose = await eda.sch_Drc.check(true, false, true); } catch (e) { out.drcVerboseError = String(e && e.message || e); }
try { out.drcPassed = await eda.sch_Drc.check(true, false, false); } catch (e) { out.drcPassedError = String(e && e.message || e); }

try {
  const nf = await eda.sch_ManufactureData.getNetlistFile('POC_NET', 'Protel2');
  out.netlist = nf ? { name: nf.name, size: nf.size, text: await nf.text() } : null;
} catch (e) { out.netlistError = String(e && e.message || e); }
try {
  const bom = await eda.sch_ManufactureData.getBomFile('POC_BOM', 'csv');
  out.bom = bom ? { name: bom.name, size: bom.size, text: await bom.text() } : null;
} catch (e) { out.bomError = String(e && e.message || e); }
try {
  const png = await eda.sch_ManufactureData.getPngFile('POC_SCH', { width: 1600 });
  out.png = png ? { name: png.name, size: png.size } : null;
  if (png) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem(ROOT + '/' + png.name, png, undefined);
} catch (e) { out.pngError = String(e && e.message || e); }
return out;
