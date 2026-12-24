const express = require('express');
const router = express.Router();
const shopify = require('../controllers/shopifyController');
const { requireAuth, requireOwnTenant } = require('../middleware/auth');

const ownAccount = [requireAuth, requireOwnTenant('user_uuid')];

// Public: called by Shopify, checked by its signature. Before the routes with :user_uuid.
router.post('/shopify/webhooks', shopify.webhook);

router.get('/shopify/:user_uuid', ownAccount, shopify.getStatus);
router.post('/shopify/:user_uuid/connect', ownAccount, shopify.connect);
router.post('/shopify/:user_uuid/finish', ownAccount, shopify.finish);
router.post('/shopify/:user_uuid/sync', ownAccount, shopify.syncNow);
router.delete('/shopify/:user_uuid', ownAccount, shopify.disconnect);
router.post('/shopify/:user_uuid/orders/:order_id/retry', ownAccount, shopify.retryOrder);

module.exports = router;
