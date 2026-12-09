// Step 5: start ultra-fast auto-routing job on the active PCB
const out = {};
const layers = await eda.pcb_Layer.getAllLayers();
out.signalLayers = layers.filter(l => l.type === 'SIGNAL' && l.layerStatus !== 0).map(l => ({ id: l.id, name: l.name, status: l.layerStatus }));

const job = await eda.pcb_Document.startAutoRouting({
  optimization: EPCB_AutoRoutingOptimization.ULTRA_FAST,
  existingPrimitiveMode: EPCB_AutoRoutingExistingPrimitiveMode.REMOVE,
  engineConfig: {
    layers: [
      { id: 1, dir: 'V' },
      { id: 2, dir: 'H' }
    ],
    classes: [
      { name: 'PWR', nets: ['5V'], width: 20, priority: 30 },
      { name: 'GND', nets: ['GND'], width: 20, priority: 25 },
      { name: 'SIG', nets: ['*'], width: 10, priority: 10 }
    ]
  }
});
out.job = job;
out.jobId = job && job.jobId;
const status = await eda.pcb_Document.getAutoJobStatus(out.jobId);
out.status = status;
return out;
