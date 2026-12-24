const express = require('express');
const router = express.Router();
const whatsappWebhookController = require('../controllers/whatsappWebhookController');

// Public: called by Meta, not by logged-in users. POSTs must carry Meta's signature.

// Webhook verification (GET)
router.get('/webhook/whatsapp', whatsappWebhookController.verifyWebhook);

// Incoming messages and delivery receipts (POST)
router.post('/webhook/whatsapp', whatsappWebhookController.verifySignature, whatsappWebhookController.handleWebhook);

module.exports = router;
