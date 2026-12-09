// Case3 step6b: poll autoroute job status (args: {jobId})
const jobId = __CLI__.args && __CLI__.args.jobId;
if (!jobId) throw new Error('jobId required');
const status = await eda.pcb_Document.getAutoJobStatus(jobId);
return { jobId, status };
