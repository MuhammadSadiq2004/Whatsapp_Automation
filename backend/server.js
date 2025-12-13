require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const registerRoutes = require('./routes/registerRoutes');
const loginRoutes = require('./routes/loginRoutes');
const chatbotRoutes = require('./routes/chatbotRoutes');
const whatsappWebhookRoutes = require('./routes/whatsappWebhookRoutes');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000', // Next.js frontend
  credentials: true
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Routes
app.use('/api', registerRoutes);
app.use('/api', loginRoutes);
app.use('/api', chatbotRoutes);
app.use('/api', whatsappWebhookRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📝 Register endpoint: http://localhost:${PORT}/api/register`);
  console.log(`🔐 Login endpoint: http://localhost:${PORT}/api/login`);
  console.log(`🤖 Chatbot endpoints: http://localhost:${PORT}/api/chatbots`);
  console.log(`📱 WhatsApp webhook: http://localhost:${PORT}/api/webhook/whatsapp`);
});

