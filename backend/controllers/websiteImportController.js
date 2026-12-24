const websiteImportService = require('../services/websiteImportService');

const handle = (fn) => async (req, res) => {
  try {
    res.status(200).json({ success: true, data: await fn(req) });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error('Website import error:', error);
    res.status(500).json({ success: false, message: 'Something went wrong. Try again.' });
  }
};

module.exports = {
  startImport: handle((req) => websiteImportService.start(req.tenant, req.body?.url)),
  getImport: handle((req) => websiteImportService.status(req.tenant)),
  saveImport: handle((req) => websiteImportService.save(req.tenant, req.body || {})),
  cancelImport: handle((req) => websiteImportService.cancel(req.tenant))
};
