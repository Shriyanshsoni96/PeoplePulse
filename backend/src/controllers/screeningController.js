const { runWorkflow } = require('../services/workflowRun');

const createScreeningController = (screenCandidate) => ({
  async screen(req, res) {
    const { traceId } = req;
    const { result, executionTrace, metrics } = await runWorkflow({ workflow: 'ATS_SCREENING', traceId }, (run) =>
      screenCandidate(run, req.valid.body),
    );
    res.json({ success: true, traceId, ...result, executionTrace, metrics });
  },
});

module.exports = { createScreeningController };
