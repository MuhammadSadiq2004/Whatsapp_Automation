const documentService = require('../services/documentService');
const fileProcessingService = require('../services/fileProcessingService');
const embeddingService = require('../services/embeddingService');
const whatsappService = require('../services/whatsappService');
const orderService = require('../services/orderService');
const paymentService = require('../services/paymentService');
const photoSearch = require('../services/photoSearchService');
const { asLine } = require('../services/promptSafety');
const categoryService = require('../services/categoryService');
const botService = require('../services/botService');
const botSettings = require('../services/botSettingsService');
const messagingService = require('../services/messagingService');
const catalogImportService = require('../services/catalogImportService');
const billing = require('../services/billingService');
const { createLimiter } = require('../middleware/security');

// The test chat isn't counted in the plan, and a picture costs us more than words
const { testPictures: TEST_PICTURES } = require('../config/plans.json');
const testPictures = createLimiter({ max: TEST_PICTURES, windowMs: 24 * 60 * 60 * 1000 });

// Every route below runs behind requireAuth. req.tenant is the logged-in
// owner's email; routes with :user_uuid have already been checked against it.

/**
 * Upload and process a knowledge-base file for the logged-in account
 */
const uploadFile = async (req, res) => {
  try {
    const user_uuid = req.tenant;
    const file = req.files?.file;

    if (!file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const fileName = file.name.slice(0, 255);
    const fileType = fileName.split('.').pop().toLowerCase();
    const { chunks } = await fileProcessingService.processFile(file.data, fileName, fileType);

    const document = await fileProcessingService.saveDocument(user_uuid, fileName, fileType, file.data.length);
    try {
      await embeddingService.saveEmbeddings(user_uuid, document.id, chunks, await embeddingService.generateEmbeddings(chunks));
      await fileProcessingService.updateDocumentStatus(document.id, 'completed');
    } catch (error) {
      // Not left behind half learned
      await documentService.deleteDocument(user_uuid, document.id).catch(() => {});
      throw error;
    }

    // JSON/CSV catalogs also fill the products table, which prices orders
    let products = { imported: 0, updated: 0, skipped: 0 };
    try {
      products = await catalogImportService.importFromFile(user_uuid, fileType, file.data, fileName);
    } catch (error) {
      console.error('Catalog import failed:', error.message);
    }

    res.status(200).json({
      success: true,
      message: 'File processed and embeddings generated successfully',
      data: {
        document_id: document.id,
        chunks_count: chunks.length,
        embeddings_count: chunks.length,
        products_imported: products.imported,
        products_updated: products.updated
      }
    });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ success: false, message: error.message });
    console.error('Error uploading file:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process file'
    });
  }
};

/**
 * Get WhatsApp QR code for user
 */
const getQRCode = async (req, res) => {
  try {
    const { user_uuid } = req.params;

    const result = await whatsappService.getQRCode(user_uuid);

    // Check if already connected
    if (result.alreadyConnected) {
      return res.status(200).json({
        success: true,
        alreadyConnected: true,
        data: {
          whatsapp_number: result.whatsappNumber,
          message: 'WhatsApp already connected'
        }
      });
    }

    res.status(200).json({
      success: true,
      data: {
        qr_code: result
      }
    });
  } catch (error) {
    console.error('Error getting QR code:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get QR code'
    });
  }
};

/**
 * Initialize WhatsApp connection
 */
const initializeWhatsApp = async (req, res) => {
  try {
    const { user_uuid } = req.params;

    await whatsappService.initializeWhatsAppClient(user_uuid);

    res.status(200).json({
      success: true,
      message: 'WhatsApp client initialized. Please scan the QR code.'
    });
  } catch (error) {
    console.error('Error initializing WhatsApp:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to initialize WhatsApp'
    });
  }
};

/**
 * Get WhatsApp session status
 */
const getSessionStatus = async (req, res) => {
  try {
    const { user_uuid } = req.params;

    const connectionStatus = whatsappService.getConnectionStatus(user_uuid);

    res.status(200).json({
      success: true,
      data: {
        user_uuid: user_uuid,
        whatsapp_number: connectionStatus.whatsappNumber,
        status: connectionStatus.isConnected ? 'connected' : 'disconnected',
        isConnected: connectionStatus.isConnected,
        connectionStatus: connectionStatus.status,
        hasAuthState: connectionStatus.hasAuthState
      }
    });
  } catch (error) {
    console.error('Error getting session status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get session status'
    });
  }
};

/** Unlink the personal WhatsApp. The bot stops answering on that number. */
const disconnectWhatsApp = async (req, res) => {
  try {
    const result = await whatsappService.disconnectWhatsApp(req.tenant);
    if (!result) return res.status(404).json({ success: false, message: 'No WhatsApp is linked' });
    res.status(200).json({ success: true, data: { removed_from_phone: result.removedFromPhone } });
  } catch (error) {
    console.error('Error disconnecting WhatsApp:', error);
    res.status(500).json({ success: false, message: 'Couldn’t disconnect. Try again.' });
  }
};

/**
 * Get products for user
 */
const getProducts = async (req, res) => {
  try {
    const { user_uuid } = req.params;
    const products = await orderService.getProductsByUserUuid(user_uuid);

    res.status(200).json({
      success: true,
      count: products.length,
      data: products
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch products'
    });
  }
};

/**
 * Create product
 */
const createProduct = async (req, res) => {
  try {
    const product = await orderService.createProduct(req.tenant, req.body || {});
    res.status(201).json({ success: true, message: 'Product created', data: product });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ success: false, message: error.message });
    console.error('Error creating product:', error);
    res.status(500).json({ success: false, message: 'Failed to create product' });
  }
};

const updateProduct = async (req, res) => {
  try {
    const product = await orderService.updateProduct(req.tenant, req.params.product_id, req.body || {});
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.status(200).json({ success: true, data: product });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error('Error updating product:', error);
    res.status(500).json({ success: false, message: 'Failed to update product' });
  }
};

/** Categories the AI proposes for products without one. Nothing is saved until the owner sends them back. */
const suggestCategories = async (req, res) => {
  try {
    res.status(200).json({ success: true, data: await categoryService.suggest(req.tenant) });
  } catch (error) {
    if (error.isQuotaError || error.isServiceError) return res.status(503).json({ success: false, message: 'The AI service is busy right now. Please try again in a minute.' });
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error('Error suggesting categories:', error);
    res.status(500).json({ success: false, message: 'Failed to sort the products' });
  }
};

const saveCategories = async (req, res) => {
  try {
    res.status(200).json({ success: true, data: { changed: await categoryService.save(req.tenant, req.body?.categories) } });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error('Error saving categories:', error);
    res.status(500).json({ success: false, message: 'Failed to save the categories' });
  }
};

const deleteProduct = async (req, res) => {
  try {
    if (!(await orderService.deleteProduct(req.tenant, req.params.product_id))) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    res.status(200).json({ success: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error('Error deleting product:', error);
    res.status(500).json({ success: false, message: 'Failed to delete product' });
  }
};

/**
 * Get orders for user
 */
const getOrders = async (req, res) => {
  try {
    const { user_uuid } = req.params;
    const orders = await orderService.getOrdersByUserUuid(user_uuid);

    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    console.error(`❌ Error fetching orders for ${req.params.user_uuid}:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch orders'
    });
  }
};

/** Courier or tracking number as the shop typed it: one line, without WhatsApp's formatting marks. */
const cleanDetail = (value, what) => {
  if (value !== null && typeof value !== 'string') throw Object.assign(new Error(`${what} must be text`), { status: 400 });
  const text = asLine(value).replace(/[*_~`]/g, '');
  if (text.length > 60) throw Object.assign(new Error(`${what} is too long (60 characters at most)`), { status: 400 });
  return text || null;
};

/**
 * Update order status (only for orders that belong to the logged-in account).
 * With status "shipped" also { courier, tracking_number }. `notify` true or
 * false decides whether this update is sent to the customer; without it the
 * brand's setting does.
 */
const updateOrderStatus = async (req, res) => {
  try {
    const { order_id } = req.params;
    const { status, notify } = req.body || {};

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required'
      });
    }

    if (!orderService.ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${orderService.ORDER_STATUSES.join(', ')}`
      });
    }

    const current = await orderService.getOrderById(order_id, req.tenant);
    const delivery = {};
    if (status === 'shipped') {
      if (req.body.courier !== undefined) delivery.courier = cleanDetail(req.body.courier, 'The courier');
      if (req.body.tracking_number !== undefined) delivery.tracking_number = cleanDetail(req.body.tracking_number, 'The tracking number');
    }
    const updatedOrder = current && await orderService.updateOrderStatus(order_id, status, req.tenant, delivery);

    if (!updatedOrder) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const changed = current.status !== status || Object.keys(delivery).some((key) => (current[key] ?? null) !== updatedOrder[key]);
    const notified = changed ? await messagingService.notifyOrderStatus(req.tenant, updatedOrder, typeof notify === 'boolean' ? notify : undefined) : null;

    res.status(200).json({
      success: true,
      message: 'Order status updated successfully',
      data: updatedOrder,
      notified // { sent, reason } when a message to the customer was tried
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'Failed to update order status'
    });
  }
};

/** The payment screenshots a customer sent for an order */
const getPaymentProofs = async (req, res) => {
  try {
    res.status(200).json({ success: true, data: await paymentService.listProofs(req.tenant, req.params.order_id) });
  } catch (error) {
    console.error('Error loading payment pictures:', error.message);
    res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'Failed to load the pictures' });
  }
};

/** A person at the shop says whether the money arrived: { paid: true | false }. The customer is told. */
const decidePayment = async (req, res) => {
  try {
    if (typeof req.body?.paid !== 'boolean') return res.status(400).json({ success: false, message: 'paid must be true or false' });
    const order = await paymentService.decide(req.tenant, req.params.order_id, req.body.paid);
    res.status(200).json({ success: true, data: order, notified: await messagingService.notifyPayment(req.tenant, order) });
  } catch (error) {
    console.error('Error updating payment:', error.message);
    res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'Failed to update the payment' });
  }
};

/** The pending order as the browser sent it back. Only ever used in the test chat. */
const cleanTestDraft = (draft) => {
  if (!draft || typeof draft !== 'object' || !Array.isArray(draft.items)) return null;
  const text = (v) => (typeof v === 'string' && v ? v.slice(0, 300) : undefined);
  return {
    id: text(draft.id),
    items: draft.items.slice(0, 50).map((i) => ({
      name: text(i?.name) || 'Item', quantity: Number(i?.quantity) || 1, unit_price: Number(i?.unit_price) || 0, line_total: Number(i?.line_total) || 0
    })),
    total: Number(draft.total) || 0,
    currency: text(draft.currency),
    language: text(draft.language),
    address: text(draft.address),
    partial_address: text(draft.partial_address)
  };
};

/**
 * Dashboard test chat: the same bot customers get on WhatsApp, in dry-run mode
 * (orders and conversation state are never saved). The browser sends the
 * recent chat as `history`: [{ role: 'customer' | 'assistant', text }], and
 * hands back the `draft` from the last reply so an order can be tried to the end.
 */
const sendMessage = async (req, res) => {
  try {
    const { user_uuid } = req.params;
    const { history, draft, picture } = req.body || {};
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 4000) : '';
    const file = typeof picture === 'string' && picture ? Buffer.from(picture, 'base64') : null;

    if (file && !photoSearch.isPhoto(paymentService.pictureType(file))) {
      return res.status(400).json({ success: false, message: 'Choose a JPEG or PNG picture.' });
    }
    if (!message && !file) {
      return res.status(400).json({
        success: false,
        message: 'Message is required'
      });
    }

    // Trying the bot isn't counted, but it stops when the plan does
    if (await billing.messagesLeft(user_uuid) <= 0) {
      return res.status(402).json({ success: false, message: 'Your plan has no messages left, so the bot is paused. Choose a plan under Plan and billing.' });
    }

    const cleanHistory = (Array.isArray(history) ? history : [])
      .filter((m) => m && (m.role === 'customer' || m.role === 'assistant') && typeof m.text === 'string')
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));

    let photo = null;
    if (file) {
      const settings = await botSettings.getSettings(user_uuid);
      if (!settings.match_photos) return res.status(400).json({ success: false, message: 'Turn on “Find products by picture” first, on the Products page under Settings.' });
      if (!testPictures.take(req.tenant)) {
        const hours = Math.ceil(testPictures.secondsLeft(req.tenant) / 3600);
        return res.status(429).json({ success: false, message: `You can try ${TEST_PICTURES} test pictures a day. Try the next one in ${hours === 1 ? 'an hour' : `${hours} hours`}, or test with words until then.` });
      }
      photo = await photoSearch.compare({ tenant: user_uuid, picture: file, caption: message, settings });
    }

    const outcome = await botService.generateReply({
      tenant: user_uuid,
      contactPhone: 'dashboard-test',
      body: message,
      photo,
      history: cleanHistory,
      testDraft: cleanTestDraft(draft),
      dryRun: true
    });

    res.status(200).json({
      success: true,
      data: {
        message: outcome.text,
        cards: outcome.cards,
        picture: photo?.description || null,
        draft: outcome.draft,
        intent: outcome.intent,
        sentiment: outcome.sentiment,
        complaint: outcome.complaint
      }
    });
  } catch (error) {
    console.error('Error sending message:', error);
    const busy = error.isQuotaError || error.isServiceError;
    res.status(error.isQuotaError ? 429 : busy ? 503 : 500).json({
      success: false,
      message: busy ? 'The AI service is busy right now. Please try again in a minute.' : 'The bot could not reply. Check the backend log for details.'
    });
  }
};

/**
 * Get documents for user
 */
const getDocuments = async (req, res) => {
  try {
    const { user_uuid } = req.params;

    const documents = await documentService.getDocuments(user_uuid);

    res.status(200).json({
      success: true,
      count: documents.length,
      data: documents
    });
  } catch (error) {
    console.error('Error fetching documents:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch documents'
    });
  }
};

const deleteDocument = async (req, res) => {
  try {
    const deleted = await documentService.deleteDocument(req.tenant, req.params.document_id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Document not found' });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Error deleting document:', error);
    res.status(500).json({ success: false, message: 'Failed to delete document' });
  }
};

/** How the brand's bot talks and what it asks for. */
const getBotSettings = async (req, res) => {
  try {
    res.status(200).json({ success: true, data: await botSettings.getSettings(req.tenant) });
  } catch (error) {
    console.error('Error loading bot settings:', error);
    res.status(500).json({ success: false, message: 'Failed to load bot settings' });
  }
};

const saveBotSettings = async (req, res) => {
  try {
    res.status(200).json({ success: true, data: await botSettings.saveSettings(req.tenant, req.body || {}) });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error('Error saving bot settings:', error);
    res.status(500).json({ success: false, message: 'Failed to save bot settings' });
  }
};

/** How many product photos are ready to be compared with customers' pictures. */
const getPhotoSearch = async (req, res) => {
  res.status(200).json({ success: true, data: await photoSearch.getStatus(req.tenant) });
};

module.exports = {
  getPhotoSearch,
  getBotSettings,
  saveBotSettings,
  deleteDocument,
  updateProduct,
  suggestCategories,
  saveCategories,
  deleteProduct,
  uploadFile,
  getQRCode,
  initializeWhatsApp,
  getSessionStatus,
  disconnectWhatsApp,
  getProducts,
  createProduct,
  getOrders,
  updateOrderStatus,
  getPaymentProofs,
  decidePayment,
  sendMessage,
  getDocuments
};
