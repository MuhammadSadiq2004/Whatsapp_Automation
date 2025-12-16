require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const registerRoutes = require('./routes/registerRoutes');
const loginRoutes = require('./routes/loginRoutes');
const chatbotRoutes = require('./routes/chatbotRoutes');
const whatsappWebhookRoutes = require('./routes/whatsappWebhookRoutes');
const schedulerRoutes = require('./routes/schedulerRoutes');
const dslRoutes = require('./routes/dslRoutes');
const whatsappService = require('./services/whatsappService');
const schedulerService = require('./services/schedulerService');

const app = express();
const PORT = process.env.PORT || 3001;

// Global error handlers to prevent crashes
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error.message);
  if (error.message === 'Timed Out' || error.output?.statusCode === 408) {
    console.warn('⚠️ WhatsApp timeout error caught - continuing...');
  } else {
    console.error('Stack:', error.stack);
  }
  // Don't exit process, just log the error
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise);
  console.error('Reason:', reason);
  if (reason?.message === 'Timed Out' || reason?.output?.statusCode === 408) {
    console.warn('⚠️ WhatsApp timeout promise rejection caught - continuing...');
  }
  // Don't exit process, just log the error
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000', // Next.js frontend
  credentials: true
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api', registerRoutes);
app.use('/api', loginRoutes);
app.use('/api', chatbotRoutes);
app.use('/api', whatsappWebhookRoutes);
app.use('/api', schedulerRoutes);
app.use('/api/dsl', dslRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

/**
 * Auto-initialize WhatsApp connections for users with existing auth_states
 */
const autoInitializeWhatsApp = async () => {
  try {
    console.log('\n🔍 Checking for existing WhatsApp connections...');
    
    const authStatesDir = path.join(__dirname, 'auth_states');
    
    if (!fs.existsSync(authStatesDir)) {
      console.log('✅ No auth_states directory found - this is normal on first startup');
      return;
    }

    const userDirs = fs.readdirSync(authStatesDir);
    
    if (userDirs.length === 0) {
      console.log('✅ No existing auth_states found');
      return;
    }

    console.log(`📱 Found ${userDirs.length} existing auth_state(s). Attempting to reconnect...`);

    for (const userUuid of userDirs) {
      try {
        const authDir = path.join(authStatesDir, userUuid);
        const authFiles = fs.readdirSync(authDir);
        
        if (authFiles.length === 0) {
          console.log(`⚠️ User ${userUuid}: Auth directory is empty, skipping...`);
          continue;
        }

        console.log(`🔄 User ${userUuid}: Attempting to reconnect with existing auth...`);
        
        // Try to initialize with existing auth_state
        try {
          const initPromise = whatsappService.initializeWhatsAppClient(userUuid, false);
          await initPromise;
          console.log(`✅ User ${userUuid}: Successfully reconnected!`);
        } catch (error) {
          console.warn(`⚠️ User ${userUuid}: Failed to reconnect with existing auth - ${error.message}. Auth state preserved; user will need to rescan QR if session is invalid.`);
        }
      } catch (error) {
        console.error(`❌ Error processing user ${userUuid}:`, error.message);
      }
    }

    console.log('\n✅ Auto-initialization complete\n');
  } catch (error) {
    console.error('❌ Error during auto-initialization:', error.message);
  }
};

// Start server
app.listen(PORT, async () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📝 Register endpoint: http://localhost:${PORT}/api/register`);
  console.log(`🔐 Login endpoint: http://localhost:${PORT}/api/login`);
  console.log(`🤖 Chatbot endpoints: http://localhost:${PORT}/api/chatbots`);
  console.log(`📱 WhatsApp webhook: http://localhost:${PORT}/api/webhook/whatsapp`);
  console.log(`📅 Scheduler endpoints: http://localhost:${PORT}/api/schedules`);
  console.log(`🔍 DSL debug endpoints: http://localhost:${PORT}/api/dsl/info`);

  // Ensure uploads directory exists
  const uploadsDir = path.join(__dirname, 'uploads', 'attachments');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    console.log(`📁 Created uploads directory: ${uploadsDir}`);
  }

  // Setup message queue processor for quota errors
  whatsappService.setupQueueProcessor();
  console.log(`📋 Message queue processor started`);

  // Start the scheduler job (processes pending messages every minute)
  schedulerService.startSchedulerJob();
  console.log(`⏰ Scheduler job started`);

  // Auto-initialize WhatsApp connections after server starts
  await autoInitializeWhatsApp();
});

