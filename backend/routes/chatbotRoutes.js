const express = require('express');
const router = express.Router();
const fileUpload = require('express-fileupload');
const chatbotController = require('../controllers/chatbotController');

// Configure file upload middleware
router.use(fileUpload({
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  createParentPath: true
}));

// Chatbot CRUD routes
router.post('/chatbots', chatbotController.createChatbot);
router.get('/chatbots', chatbotController.getChatbots);
router.get('/chatbots/:id', chatbotController.getChatbot);
router.put('/chatbots/:id', chatbotController.updateChatbot);
router.delete('/chatbots/:id', chatbotController.deleteChatbot);

// File upload route
router.post('/chatbots/:id/upload', chatbotController.uploadFile);

// WhatsApp routes
router.get('/chatbots/:id/qr-code', chatbotController.getQRCode);
router.post('/chatbots/:id/whatsapp/initialize', chatbotController.initializeWhatsApp);
router.get('/chatbots/:id/whatsapp/status', chatbotController.getConnectionStatus);
router.post('/chatbots/:id/whatsapp/reconnect', chatbotController.forceReconnect);

// Product routes
router.get('/chatbots/:chatbot_id/products', chatbotController.getProducts);
router.post('/chatbots/:chatbot_id/products', chatbotController.createProduct);

// Order routes
router.get('/chatbots/:chatbot_id/orders', chatbotController.getOrders);

// RAG and chat routes
router.post('/chatbots/:chatbot_id/query', chatbotController.queryChatbot);
router.post('/chatbots/:chatbot_id/chat', chatbotController.sendMessage);
router.get('/chatbots/:chatbot_id/documents', chatbotController.getDocuments);

module.exports = router;
