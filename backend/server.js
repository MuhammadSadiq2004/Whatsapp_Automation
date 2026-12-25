require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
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
const photoSearch = require('./services/photoSearchService');
const webhookService = require('./services/webhookService');
const whatsappService = require('./services/whatsappService');
const shopifyRoutes = require('./routes/shopifyRoutes');
const billingRoutes = require('./routes/billingRoutes');
const alertRoutes = require('./routes/alertRoutes');
const supportRoutes = require('./routes/supportRoutes');
const shopifySync = require('./services/shopifySyncService');
const shopifyOrders = require('./services/shopifyOrderService');
const { securityHeaders, notFound, errorHandler } = require('./middleware/security');

const PRODUCTION = process.env.NODE_ENV === 'production';
const PORT = process.env.PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Settings that are fine on your own computer but dangerous on a public server
if (PRODUCTION) {
  const problems = [];
  if (!/^https:\/\//.test(FRONTEND_URL)) problems.push('FRONTEND_URL must be the public https:// address of the website');
  if (process.env.WEBHOOK_ALLOW_PRIVATE_URLS === 'true') problems.push('WEBHOOK_ALLOW_PRIVATE_URLS must not be true');
  if (!process.env.CLIENT_IP_HEADER && !/^\d+$/.test(process.env.TRUST_PROXY || '')) problems.push('TRUST_PROXY must be the number of proxies in front of this server (usually 1, or 0 for none), or CLIENT_IP_HEADER the header your host puts the visitor address in');
  if (problems.length) {
    console.error(`❌ Not started. Fix these settings:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

const app = express();
app.disable('x-powered-by');
// Behind a proxy, req.ip is only the real visitor when Express knows how many proxies there are
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);

app.use(securityHeaders);
app.use(cors({ origin: FRONTEND_URL.replace(/\/+$/, '') }));
app.use(express.json({
  limit: '3mb', // the largest webhook Meta sends
  // Keep the exact bytes: webhook signatures are computed over them
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use((req, res, next) => {
  req.body ??= {}; // Express leaves it out when nothing was sent
  next();
});

// Routes
// Public and without a login, so before the routes that ask for one
app.use('/api', supportRoutes);
app.use('/api', registerRoutes);
app.use('/api', loginRoutes);
app.use('/api', chatbotRoutes);
app.use('/api', inboxRoutes);
app.use('/api', campaignRoutes);
app.use('/api', webhookSettingsRoutes);
app.use('/api', whatsappWebhookRoutes);
app.use('/api', shopifyRoutes);
app.use('/api', billingRoutes);
app.use('/api', alertRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

app.use(notFound);
app.use(errorHandler);

// Start server
const server = app.listen(PORT, async () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);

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

  // Read new and changed product photos, for finding products by picture (every minute, one round at a time)
  let photosBusy = false;
  setInterval(async () => {
    if (photosBusy) return;
    photosBusy = true;
    await photoSearch.indexDue().catch((error) => console.error('❌ Product photos:', error.message));
    photosBusy = false;
  }, 60 * 1000).unref();

  // Shopify: read shops again at intervals, and finish orders that are still waiting (every minute, one round at a time)
  let shopifyBusy = false;
  setInterval(async () => {
    if (shopifyBusy) return;
    shopifyBusy = true;
    await shopifyOrders.processDue().catch((error) => console.error('❌ Shopify orders:', error.message));
    await shopifySync.syncDue().catch((error) => console.error('❌ Shopify sync:', error.message));
    shopifyBusy = false;
  }, 60 * 1000).unref();

  // Connect the WhatsApp numbers that were linked before
  await whatsappService.connectSaved().catch((error) => console.error('❌ WhatsApp:', error.message));
});

/** Finish what is being answered, start nothing new, keep the WhatsApp logins. */
let stopping = false;
const stop = (exitCode) => {
  if (stopping) return;
  stopping = true;
  console.log('👋 Stopping');
  campaignService.stopWorker();
  webhookService.stopWorker();
  whatsappService.closeAll();
  server.close(() => process.exit(exitCode));
  setTimeout(() => process.exit(exitCode), 10000).unref();
};
process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));

// Baileys lets its own timeouts escape; those are harmless
const isWhatsAppTimeout = (error) => error?.message === 'Timed Out' || error?.output?.statusCode === 408;
process.on('unhandledRejection', (reason) => {
  if (isWhatsAppTimeout(reason)) return console.warn('⚠️ WhatsApp did not answer in time');
  console.error('❌ Unhandled rejection:', reason);
});
process.on('uncaughtException', (error) => {
  if (isWhatsAppTimeout(error)) return console.warn('⚠️ WhatsApp did not answer in time');
  console.error('❌ Uncaught exception:', error);
  // The program may now be in a bad state: stop, and let the host start it again
  if (PRODUCTION || error.code === 'EADDRINUSE') stop(1);
});
