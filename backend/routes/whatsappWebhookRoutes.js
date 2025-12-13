const express = require('express');
const router = express.Router();
const whatsappWebhookController = require('../controllers/whatsappWebhookController');

// Webhook verification (GET)
router.get('/webhook/whatsapp', whatsappWebhookController.verifyWebhook);

// Webhook handler (POST)
router.post('/webhook/whatsapp', whatsappWebhookController.handleWebhook);

module.exports = router;
