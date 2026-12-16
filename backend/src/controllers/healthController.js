const createHealthController = (checkReadiness) => ({
  health(req, res) {
    res.json({
      success: true,
      traceId: req.traceId,
      data: { status: 'ok', uptimeSeconds: Math.round(process.uptime()) },
    });
  },

  async readiness(req, res) {
    const data = await checkReadiness();
    if (data.ready) return res.json({ success: true, traceId: req.traceId, data });
    return res.status(503).json({
      success: false,
      traceId: req.traceId,
      error: { code: 'NOT_READY', message: 'A required service is unavailable.' },
      data,
    });
  },
});

module.exports = { createHealthController };
