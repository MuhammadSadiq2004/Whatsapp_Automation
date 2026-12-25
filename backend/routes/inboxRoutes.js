const express = require('express');
const router = express.Router();
const inboxController = require('../controllers/inboxController');
const analyticsController = require('../controllers/analyticsController');
const { requireAuth, requireOwnTenant } = require('../middleware/auth');

// Per-route auth (this router shares /api with the public webhook routes)
const ownAccount = [requireAuth, requireOwnTenant('user_uuid')];

router.get('/inbox/:user_uuid', ownAccount, inboxController.listConversations);
router.get('/inbox/:user_uuid/conversations/:conversation_id', ownAccount, inboxController.getConversation);
router.post('/inbox/:user_uuid/conversations/:conversation_id/reply', ownAccount, inboxController.reply);
router.post('/inbox/:user_uuid/conversations/:conversation_id/bot', ownAccount, inboxController.setBotPaused);
router.post('/inbox/:user_uuid/tickets/:ticket_id/resolve', ownAccount, inboxController.resolveTicket);
router.get('/tickets/:user_uuid', ownAccount, inboxController.listTickets);
router.get('/analytics/:user_uuid/support', ownAccount, analyticsController.getSupportAnalytics);
router.get('/overview/:user_uuid', ownAccount, analyticsController.getOverview);
router.get('/overview/:user_uuid/badges', ownAccount, analyticsController.getBadges);
router.get('/overview/:user_uuid/meta', ownAccount, analyticsController.getMetaUsage);

module.exports = router;
