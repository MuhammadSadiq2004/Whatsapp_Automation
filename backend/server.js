require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const registerRoutes = require('./routes/registerRoutes');
const loginRoutes = require('./routes/loginRoutes');
const chatbotRoutes = require('./routes/chatbotRoutes');
const whatsappWebhookRoutes = require('./routes/whatsappWebhookRoutes');
const inboxRoutes = require('./routes/inboxRoutes');
const campaignRoutes = require('./routes/campaignRoutes');
const webhookSettingsRoutes = require('./routes/webhookSettingsRoutes');
const ticketService = require('./services/ticketService');
const campaignService = require('./services/campaignService');
const reminderService = require('./services/reminderService');
const webhookService = require('./services/webhookService');
const whatsappService = require('./services/whatsappService');
const shopifyRoutes = require('./routes/shopifyRoutes');
const shopifySync = require('./services/shopifySyncService');
const shopifyOrders = require('./services/shopifyOrderService');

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
app.use(bodyParser.json({
  limit: '1mb',
  // Keep the exact bytes: the WhatsApp webhook signature is computed over them
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(bodyParser.urlencoded({ extended: true }));

// Routes
app.use('/api', registerRoutes);
app.use('/api', loginRoutes);
app.use('/api', chatbotRoutes);
app.use('/api', inboxRoutes);
app.use('/api', campaignRoutes);
app.use('/api', webhookSettingsRoutes);
app.use('/api', whatsappWebhookRoutes);
app.use('/api', shopifyRoutes);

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
    
    const authStatesDir = process.env.WHATSAPP_AUTH_DIR || path.join(__dirname, 'auth_states');
    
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
          // Set a timeout for connection - if it takes too long, delete auth and require new QR
          const connectionTimeout = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Connection timeout')), 15000)
          );
          
          const initPromise = whatsappService.initializeWhatsAppClient(userUuid, false);
          
          await Promise.race([initPromise, connectionTimeout]);
          
          console.log(`✅ User ${userUuid}: Successfully reconnected!`);
        } catch (error) {
          console.warn(`⚠️ User ${userUuid}: Failed to reconnect - ${error.message}`);
          console.log(`🗑️ User ${userUuid}: Deleting old auth_state, will require new QR code on next connection`);
          
          // Delete the old auth state
          try {
            whatsappService.deleteAuthState(userUuid);
            console.log(`✅ User ${userUuid}: Old auth_state deleted. New QR will be generated on request.`);
          } catch (deleteError) {
            console.error(`❌ User ${userUuid}: Failed to delete auth_state:`, deleteError.message);
          }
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

  // Send queued campaign messages
  await campaignService.startWorker();

  // Deliver outgoing webhooks to brands' systems
  await webhookService.startWorker();

  // Close bot-handled complaints with no customer reply for 24 hours (every 15 minutes)
  setInterval(() => {
    ticketService.autoResolveStale().catch((error) => console.error('❌ Auto-resolve failed:', error.message));
  }, 15 * 60 * 1000).unref();

  // Remind customers of an order they never confirmed (every 5 minutes, one round at a time)
  let remindersBusy = false;
  setInterval(async () => {
    if (remindersBusy) return;
    remindersBusy = true;
    await reminderService.sendDue().catch((error) => console.error('❌ Reminders:', error.message));
    remindersBusy = false;
  }, 5 * 60 * 1000).unref();

  // Shopify: read shops again at intervals, and finish orders that are still waiting (every minute, one round at a time)
  let shopifyBusy = false;
  setInterval(async () => {
    if (shopifyBusy) return;
    shopifyBusy = true;
    await shopifyOrders.processDue().catch((error) => console.error('❌ Shopify orders:', error.message));
    await shopifySync.syncDue().catch((error) => console.error('❌ Shopify sync:', error.message));
    shopifyBusy = false;
  }, 60 * 1000).unref();

  // Auto-initialize WhatsApp connections after server starts
  await autoInitializeWhatsApp();
});

