const alertService = require('../services/alertService');

const answer = (handler) => async (req, res) => {
  try {
    res.json({ success: true, data: (await handler(req)) ?? null });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error(`❌ Alerts ${req.method}:`, error.message);
    res.status(500).json({ success: false, message: 'Something went wrong. Try again.' });
  }
};

module.exports = {
  getState: answer(() => alertService.getState()),
  addDevice: answer((req) => alertService.addDevice(req.tenant, req.body)),
  removeDevice: answer((req) => alertService.forget(req.tenant, String(req.body.endpoint || '')))
};
