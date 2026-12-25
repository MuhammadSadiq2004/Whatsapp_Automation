const express = require('express');
const router = express.Router();
const alerts = require('../controllers/alertController');
const { requireAuth, requireOwnTenant } = require('../middleware/auth');
const { limit } = require('../middleware/security');

// Per-route auth (this router shares /api with the public webhook routes)
const ownAccount = [requireAuth, requireOwnTenant('user_uuid')];

router.get('/alerts/:user_uuid', ownAccount, alerts.getState);
// Limited: each one sends a notification
router.post('/alerts/:user_uuid', ownAccount, limit({ max: 20, windowMs: 10 * 60 * 1000 }), alerts.addDevice);
router.delete('/alerts/:user_uuid', ownAccount, alerts.removeDevice);

module.exports = router;
