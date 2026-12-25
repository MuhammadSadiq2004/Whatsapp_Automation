const express = require('express');
const router = express.Router();
const chatbotController = require('../controllers/chatbotController');
const whatsappCloudController = require('../controllers/whatsappCloudController');
const websiteImportController = require('../controllers/websiteImportController');
const { requireAuth, requireOwnTenant } = require('../middleware/auth');
const { limit } = require('../middleware/security');
const { parseUpload } = require('../middleware/upload');

// Auth is attached per route, not with router.use(): this router is mounted at
// /api ahead of the public WhatsApp webhook routes, so a router-wide guard
// would also block Meta's webhook calls.
const ownAccount = [requireAuth, requireOwnTenant('user_uuid')];

// These cost AI calls or keep the server busy
const MINUTE = 60 * 1000;
const chatLimit = limit({ max: 30, windowMs: MINUTE });
const heavyLimit = () => limit({ max: 20, windowMs: 10 * MINUTE });

// WhatsApp connection routes
router.post('/whatsapp/:user_uuid/initialize', ownAccount, chatbotController.initializeWhatsApp);
router.get('/whatsapp/:user_uuid/qr-code', ownAccount, chatbotController.getQRCode);
router.get('/whatsapp/:user_uuid/status', ownAccount, chatbotController.getSessionStatus);
router.delete('/whatsapp/:user_uuid', ownAccount, chatbotController.disconnectWhatsApp);

// WhatsApp Cloud API number (Meta's official API)
router.get('/whatsapp/:user_uuid/cloud', ownAccount, whatsappCloudController.getCloudAccount);
router.put('/whatsapp/:user_uuid/cloud', ownAccount, whatsappCloudController.saveCloudAccount);
router.delete('/whatsapp/:user_uuid/cloud', ownAccount, whatsappCloudController.deleteCloudAccount);

// File upload route (the account comes from the token, not the form)
router.post('/upload', requireAuth, heavyLimit(), parseUpload(20), chatbotController.uploadFile);

// Product routes
router.get('/products/:user_uuid', ownAccount, chatbotController.getProducts);
router.get('/products/:user_uuid/photo-search', ownAccount, chatbotController.getPhotoSearch);
router.post('/products/:user_uuid', ownAccount, chatbotController.createProduct);
router.post('/products/:user_uuid/categories/suggest', ownAccount, heavyLimit(), chatbotController.suggestCategories);
router.put('/products/:user_uuid/categories', ownAccount, chatbotController.saveCategories);
router.put('/products/:user_uuid/:product_id', ownAccount, chatbotController.updateProduct);
router.delete('/products/:user_uuid/:product_id', ownAccount, chatbotController.deleteProduct);

// Import products from the shop's own website
router.post('/website-import/:user_uuid', ownAccount, heavyLimit(), websiteImportController.startImport);
router.get('/website-import/:user_uuid', ownAccount, websiteImportController.getImport);
router.post('/website-import/:user_uuid/save', ownAccount, websiteImportController.saveImport);
router.delete('/website-import/:user_uuid', ownAccount, websiteImportController.cancelImport);

// Order routes
router.get('/orders/:user_uuid', ownAccount, chatbotController.getOrders);
router.patch('/orders/:order_id/status', requireAuth, chatbotController.updateOrderStatus);
router.get('/orders/:order_id/payment-proofs', requireAuth, chatbotController.getPaymentProofs);
router.patch('/orders/:order_id/payment', requireAuth, chatbotController.decidePayment);

// Bot style and order settings
router.get('/bot-settings/:user_uuid', ownAccount, chatbotController.getBotSettings);
router.put('/bot-settings/:user_uuid', ownAccount, chatbotController.saveBotSettings);

// RAG and chat routes
router.post('/chat/:user_uuid', ownAccount, chatLimit, chatbotController.sendMessage);
router.get('/documents/:user_uuid', ownAccount, chatbotController.getDocuments);
router.delete('/documents/:user_uuid/:document_id', ownAccount, chatbotController.deleteDocument);

module.exports = router;
