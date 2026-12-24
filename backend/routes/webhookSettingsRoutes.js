const express = require('express');
const router = express.Router();
const controller = require('../controllers/webhookSettingsController');
const { requireAuth, requireOwnTenant } = require('../middleware/auth');

// Settings for webhooks we send to a brand's own systems.
// (Meta's webhook to us lives at /api/webhook/whatsapp, in whatsappWebhookRoutes.)
// Per-route auth: this router shares /api with that public route.
const ownAccount = [requireAuth, requireOwnTenant('user_uuid')];

router.get('/webhooks/:user_uuid', ownAccount, controller.list);
router.post('/webhooks/:user_uuid', ownAccount, controller.create);
router.post('/webhooks/:user_uuid/deliveries/:delivery_id/retry', ownAccount, controller.retryDelivery);
router.patch('/webhooks/:user_uuid/:endpoint_id', ownAccount, controller.update);
router.delete('/webhooks/:user_uuid/:endpoint_id', ownAccount, controller.remove);
router.post('/webhooks/:user_uuid/:endpoint_id/rotate-secret', ownAccount, controller.rotateSecret);
router.post('/webhooks/:user_uuid/:endpoint_id/test', ownAccount, controller.test);
router.get('/webhooks/:user_uuid/:endpoint_id/deliveries', ownAccount, controller.deliveries);

module.exports = router;
