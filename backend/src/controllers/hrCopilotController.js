const { runWorkflow } = require('../services/workflowRun');

const createHrCopilotController = (assist) => ({
  async chat(req, res) {
    const { traceId } = req;
    const { result, executionTrace, metrics, status } = await runWorkflow({ workflow: 'HR_COPILOT', traceId }, (run) =>
      assist(run, req.valid.body),
    );
    res.json({ success: true, traceId, status, ...result, executionTrace, metrics });
  },
});

module.exports = { createHrCopilotController };
