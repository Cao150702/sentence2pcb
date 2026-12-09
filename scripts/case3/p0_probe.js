// Case3 preflight: resolve all planned devices + pin geometry
const names = [
  'TYPE-C-31-M-12',
  '0603WAF5101T5E',
  'CL21A106KAYNNNE',
  'CC0603KRX7R9BB104',
  'AMS1117-3.3_C6186',
  'CL21A226MAQNNNE',
  'ESP32-C3-MINI-1',
  '0603WAF1002T5E',
  'CL10A105KB8NNNC',
  'TS-1187A-B-A-B',
  '0603WAF4701T5E',
  '0.96OLED_4P_MODULE_JX'
];
const out = {};
for (const n of names) {
  const rec = {};
  try {
    const items = await eda.lib_Device.search(n);
    const exact = (items || []).find(d => d.name === n) || null;
    if (!exact) {
      rec.found = false;
      rec.candidates = (items || []).slice(0, 6).map(d => ({ name: d.name, C: d.supplierId }));
    } else {
      rec.found = true;
      rec.C = exact.supplierId;
      rec.footprintName = exact.footprintName;
      rec.designator = exact.otherProperty && exact.otherProperty.Designator;
      try {
        const g = await eda.lib_Symbol.getGeometry(exact.symbolUuid, exact.libraryUuid);
        rec.pins = (g && g.pins || []).map(p => ({ n: p.pinNumber, name: p.pinName, side: p.side, x: p.x, y: p.y }));
        rec.bodyBBox = g && g.bodyBBox;
      } catch (e) { rec.geoError = String(e && e.message || e); }
    }
  } catch (e) { rec.error = String(e && e.message || e); }
  out[n] = rec;
}
return out;
