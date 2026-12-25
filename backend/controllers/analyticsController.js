const analyticsService = require('../services/analyticsService');
const overviewService = require('../services/overviewService');

/**
 * GET /api/analytics/:user_uuid/support?from=YYYY-MM-DD&to=YYYY-MM-DD&tz_offset=-300
 */
const getSupportAnalytics = async (req, res) => {
  try {
    const data = await analyticsService.getSupportAnalytics(req.tenant, req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    if (error.badRequest) return res.status(400).json({ success: false, message: error.message });
    console.error('Error loading support analytics:', error);
    res.status(500).json({ success: false, message: 'Failed to load analytics' });
  }
};

/** GET /api/overview/:user_uuid: dashboard home page */
const getOverview = async (req, res) => {
  try {
    res.status(200).json({ success: true, data: await overviewService.getOverview(req.tenant) });
  } catch (error) {
    console.error('Error loading overview:', error);
    res.status(500).json({ success: false, message: 'Failed to load the overview' });
  }
};

/** GET /api/overview/:user_uuid/badges: counts shown in the menu */
const getBadges = async (req, res) => {
  try {
    res.status(200).json({ success: true, data: await overviewService.getBadges(req.tenant) });
  } catch (error) {
    console.error('Error loading badges:', error);
    res.status(500).json({ success: false, message: 'Failed to load badges' });
  }
};

/** GET /api/overview/:user_uuid/meta: Meta's free messages used this month */
const getMetaUsage = async (req, res) => {
  try {
    res.status(200).json({ success: true, data: await overviewService.metaUsage(req.tenant) });
  } catch (error) {
    console.error('Error loading Meta usage:', error);
    res.status(500).json({ success: false, message: 'Failed to load your Meta messages' });
  }
};

module.exports = { getSupportAnalytics, getOverview, getBadges, getMetaUsage };
