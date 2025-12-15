const chatbotService = require('../services/chatbotService');
const fileProcessingService = require('../services/fileProcessingService');
const embeddingService = require('../services/embeddingService');
const whatsappService = require('../services/whatsappService');
const orderService = require('../services/orderService');
const ragService = require('../services/ragService');
const geminiService = require('../services/geminiService');

/**
 * Create a new chatbot
 */
const createChatbot = async (req, res) => {
  try {
    const { name } = req.body;
    const userId = req.user?.id || req.body.user_id; // Assuming auth middleware sets req.user

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User authentication required'
      });
    }

    const chatbot = await chatbotService.createChatbot(userId, name);

    res.status(201).json({
      success: true,
      message: 'Chatbot created successfully',
      data: chatbot
    });
  } catch (error) {
    console.error('Error creating chatbot:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create chatbot',
      error: error.message
    });
  }
};

/**
 * Get all chatbots for a user
 */
const getChatbots = async (req, res) => {
  try {
    const userId = req.user?.id || req.query.user_id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User authentication required'
      });
    }

    const chatbots = await chatbotService.getChatbotsByUserId(userId);

    res.status(200).json({
      success: true,
      count: chatbots.length,
      data: chatbots
    });
  } catch (error) {
    console.error('Error fetching chatbots:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch chatbots',
      error: error.message
    });
  }
};

/**
 * Get chatbot by ID
 */
const getChatbot = async (req, res) => {
  try {
    const { id } = req.params;
    const chatbot = await chatbotService.getChatbotById(id);

    if (!chatbot) {
      return res.status(404).json({
        success: false,
        message: 'Chatbot not found'
      });
    }

    res.status(200).json({
      success: true,
      data: chatbot
    });
  } catch (error) {
    console.error('Error fetching chatbot:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch chatbot',
      error: error.message
    });
  }
};

/**
 * Update chatbot
 */
const updateChatbot = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const chatbot = await chatbotService.updateChatbot(id, updates);

    res.status(200).json({
      success: true,
      message: 'Chatbot updated successfully',
      data: chatbot
    });
  } catch (error) {
    console.error('Error updating chatbot:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update chatbot',
      error: error.message
    });
  }
};

/**
 * Delete chatbot
 */
const deleteChatbot = async (req, res) => {
  try {
    const { id } = req.params;
    await chatbotService.deleteChatbot(id);

    res.status(200).json({
      success: true,
      message: 'Chatbot deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting chatbot:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete chatbot',
      error: error.message
    });
  }
};

/**
 * Upload and process file for chatbot
 */
const uploadFile = async (req, res) => {
  try {
    const { user_uuid } = req.body;
    const file = req.files?.file || req.file;

    if (!file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    if (!user_uuid) {
      return res.status(400).json({
        success: false,
        message: 'user_uuid is required'
      });
    }

    // Determine file type
    const fileName = file.name;
    const fileExtension = fileName.split('.').pop().toLowerCase();
    const fileType = fileExtension;

    // Process file
    const fileBuffer = file.data || file.buffer || Buffer.from(file);
    const { text, chunks } = await fileProcessingService.processFile(
      fileBuffer,
      fileName,
      fileType
    );

    // Save document
    const document = await fileProcessingService.saveDocument(
      user_uuid,
      fileName,
      fileType,
      fileBuffer.length
    );

    // Generate embeddings
    console.log(`Generating embeddings for ${chunks.length} chunks...`);
    const embeddings = await embeddingService.generateEmbeddings(chunks);

    // Save embeddings
    await embeddingService.saveEmbeddings(
      user_uuid,
      document.id,
      chunks,
      embeddings
    );

    // Update document status
    await fileProcessingService.updateDocumentStatus(document.id, 'completed');

    res.status(200).json({
      success: true,
      message: 'File processed and embeddings generated successfully',
      data: {
        document_id: document.id,
        chunks_count: chunks.length,
        embeddings_count: embeddings.length
      }
    });
  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process file',
      error: error.message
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
      message: 'Failed to get QR code',
      error: error.message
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
      message: 'Failed to initialize WhatsApp',
      error: error.message
    });
  }
};

/**
 * Get WhatsApp session status
 */
const getSessionStatus = async (req, res) => {
  try {
    const { user_uuid } = req.params;

    // Use the getConnectionStatus helper from whatsappService
    const connectionStatus = whatsappService.getConnectionStatus(user_uuid);

    // connectionStatus already contains isConnected status
    // Get WhatsApp number if connected
    let whatsappNumber = null;

    // Only try to get whatsapp number if we have an active connection
    if (connectionStatus.isConnected && whatsappService.activeSockets) {
      const socketData = whatsappService.activeSockets.get(user_uuid);
      whatsappNumber = socketData?.user?.id?.split('@')[0] || null;
    }

    res.status(200).json({
      success: true,
      data: {
        user_uuid: user_uuid,
        whatsapp_number: whatsappNumber,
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
      message: 'Failed to get session status',
      error: error.message
    });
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
      message: 'Failed to fetch products',
      error: error.message
    });
  }
};

/**
 * Create product
 */
const createProduct = async (req, res) => {
  try {
    const { user_uuid } = req.params;
    const productData = req.body;

    const product = await orderService.createProduct(user_uuid, productData);

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product
    });
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create product',
      error: error.message
    });
  }
};

/**
 * Get orders for user
 */
const getOrders = async (req, res) => {
  try {
    const { user_uuid } = req.params;
    console.log(`📋 GET /api/orders/${user_uuid} - Fetching orders...`);

    const orders = await orderService.getOrdersByUserUuid(user_uuid);

    console.log(`✅ Returning ${orders.length} orders for user: ${user_uuid}`);
    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    console.error(`❌ Error fetching orders for ${req.params.user_uuid}:`, error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch orders',
      error: error.message
    });
  }
};

/**
 * Update order status
 */
const updateOrderStatus = async (req, res) => {
  try {
    const { order_id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required'
      });
    }

    const updatedOrder = await orderService.updateOrderStatus(order_id, status);

    res.status(200).json({
      success: true,
      message: 'Order status updated successfully',
      data: updatedOrder
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update order status',
      error: error.message
    });
  }
};

/**
 * Query chatbot using RAG
 */
const queryChatbot = async (req, res) => {
  try {
    const { chatbot_id } = req.params;
    const { query, top_k = 5 } = req.body;

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Query is required'
      });
    }

    // Verify chatbot exists
    const chatbot = await chatbotService.getChatbotById(chatbot_id);
    if (!chatbot) {
      return res.status(404).json({
        success: false,
        message: 'Chatbot not found'
      });
    }

    // Retrieve context using RAG
    const { context, chunks, found } = await ragService.retrieveContext(
      chatbot_id,
      query,
      parseInt(top_k)
    );

    if (!found) {
      return res.status(200).json({
        success: true,
        message: 'No relevant information found',
        data: {
          answer: "I don't have information about that in my knowledge base. Please upload relevant documents or ask about available products.",
          context: null,
          chunks: []
        }
      });
    }

    // Build RAG prompt
    const prompt = ragService.buildRAGPrompt(query, context);

    // Generate response using Gemini
    const answer = await geminiService.generateResponse(prompt);

    res.status(200).json({
      success: true,
      data: {
        answer,
        context,
        chunks: chunks.map(c => ({
          content: c.content,
          similarity: c.similarity
        }))
      }
    });
  } catch (error) {
    console.error('Error querying chatbot:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process query',
      error: error.message
    });
  }
};

/**
 * Send message to chatbot (web chat interface)
 */
const sendMessage = async (req, res) => {
  try {
    const { user_uuid } = req.params;
    const { message, user_phone = 'web_user' } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: 'Message is required'
      });
    }

    if (!user_uuid) {
      return res.status(400).json({
        success: false,
        message: 'user_uuid is required'
      });
    }

    // Detect intent
    const intent = await geminiService.detectIntent(message);

    let response;
    if (intent === 'question') {
      // Use RAG for questions
      const { context, found } = await ragService.retrieveContext(message, user_uuid, 5);

      if (found) {
        response = await geminiService.generateResponse(message, context);
      } else {
        response = "I don't have information about that. Please ask about our products or upload relevant knowledge base documents.";
      }
    } else if (intent === 'order') {
      // Get products for ordering
      const products = await orderService.getProductsByUserUuid(user_uuid);
      if (products.length > 0) {
        response = orderService.formatProductList(products);
      } else {
        response = "No products are currently available. Please contact support.";
      }
    } else {
      // General conversation
      response = await geminiService.generateResponse(
        `You are a helpful customer service assistant. Respond to: ${message}`
      );
    }

    res.status(200).json({
      success: true,
      data: {
        message: response,
        intent
      }
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message',
      error: error.message
    });
  }
};

/**
 * Get documents for chatbot
 */
const getDocuments = async (req, res) => {
  try {
    const { user_uuid } = req.params;

    const documents = await chatbotService.getDocuments(user_uuid);

    res.status(200).json({
      success: true,
      count: documents.length,
      data: documents
    });
  } catch (error) {
    console.error('Error fetching documents:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch documents',
      error: error.message
    });
  }
};

/**
 * Delete all embeddings and documents for a user
 */
const deleteAllEmbeddings = async (req, res) => {
  try {
    const { user_uuid } = req.params;

    if (!user_uuid) {
      return res.status(400).json({
        success: false,
        message: 'user_uuid is required'
      });
    }

    const result = await chatbotService.deleteAllEmbeddings(user_uuid);

    res.status(200).json({
      success: true,
      message: 'All embeddings and documents deleted successfully',
      data: result
    });
  } catch (error) {
    console.error('Error deleting embeddings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete embeddings',
      error: error.message
    });
  }
};

/**
 * Get connection status
 */
const getConnectionStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const chatbot = await chatbotService.getChatbotById(id);
    if (!chatbot) {
      return res.status(404).json({
        success: false,
        message: 'Chatbot not found'
      });
    }

    const status = await whatsappService.getConnectionStatus(id);

    res.status(200).json({
      success: true,
      data: status
    });
  } catch (error) {
    console.error('Error getting connection status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get connection status',
      error: error.message
    });
  }
};

/**
 * Force reconnect WhatsApp
 */
const forceReconnect = async (req, res) => {
  try {
    const { id } = req.params;

    const chatbot = await chatbotService.getChatbotById(id);
    if (!chatbot) {
      return res.status(404).json({
        success: false,
        message: 'Chatbot not found'
      });
    }

    await whatsappService.forceReconnect(id);

    res.status(200).json({
      success: true,
      message: 'Force reconnect initiated. Please scan the new QR code.'
    });
  } catch (error) {
    console.error('Error force reconnecting:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to force reconnect',
      error: error.message
    });
  }
};

module.exports = {
  createChatbot,
  getChatbots,
  getChatbot,
  updateChatbot,
  deleteChatbot,
  uploadFile,
  getQRCode,
  initializeWhatsApp,
  getSessionStatus,
  getProducts,
  createProduct,
  getOrders,
  updateOrderStatus,
  queryChatbot,
  sendMessage,
  getDocuments,
  deleteAllEmbeddings,
  getConnectionStatus,
  forceReconnect
};
