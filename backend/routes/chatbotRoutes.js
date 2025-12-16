const express = require('express');
const router = express.Router();
const fileUpload = require('express-fileupload');
const chatbotController = require('../controllers/chatbotController');

// Configure file upload middleware
router.use(fileUpload({
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  createParentPath: true
}));

// WhatsApp connection routes (UUID-based)
router.post('/whatsapp/:user_uuid/initialize', chatbotController.initializeWhatsApp);
router.get('/whatsapp/:user_uuid/qr-code', chatbotController.getQRCode);
router.get('/whatsapp/:user_uuid/status', chatbotController.getSessionStatus);

// File upload route
router.post('/upload', chatbotController.uploadFile);

// Product routes
router.get('/products/:user_uuid', chatbotController.getProducts);
router.post('/products/:user_uuid', chatbotController.createProduct);

// Order routes
router.get('/orders/:user_uuid', chatbotController.getOrders);
router.patch('/orders/:order_id/status', chatbotController.updateOrderStatus);

// RAG and chat routes
router.post('/chat/:user_uuid', chatbotController.sendMessage);
router.get('/documents/:user_uuid', chatbotController.getDocuments);
router.delete('/embeddings/:user_uuid', chatbotController.deleteAllEmbeddings);

// DSL (Little Language) debug routes
// These are useful for testing and understanding how the DSL parser works
router.post('/dsl/parse', chatbotController.parseDSL);
router.post('/dsl/parse-batch', chatbotController.parseDSLBatch);

module.exports = router;

