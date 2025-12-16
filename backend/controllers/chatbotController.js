const chatbotService = require('../services/chatbotService');
const fileProcessingService = require('../services/fileProcessingService');
const embeddingService = require('../services/embeddingService');
const whatsappService = require('../services/whatsappService');
const orderService = require('../services/orderService');
const ragService = require('../services/ragService');
const geminiService = require('../services/geminiService');

// DSL imports for little language parsing
const { 
  parseMessage, 
  parseWithDetails, 
  parseAndInterpret, 
  IntentType, 
  ActionType,
  needsGemini,
  prettyPrint 
} = require('../dsl');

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
 * 
 * For JSON/CSV files:
 * - Extracts products with required fields (name, price)
 * - Validates and saves products to database
 * - Also generates embeddings for RAG
 * 
 * Required fields for product files:
 * - name (or product_name, title): Product name
 * - price (or unit_price, cost): Product price
 * 
 * Optional fields:
 * - id (or product_id, sku): Product identifier
 * - stock (or quantity, inventory): Stock quantity
 * - currency: Currency code (default: PKR)
 * - description: Product description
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
    const fileBuffer = file.data || file.buffer || Buffer.from(file);

    // =========================================================
    // PRODUCT EXTRACTION FOR JSON/CSV FILES
    // =========================================================
    let productResult = null;
    if (fileType === 'json' || fileType === 'csv') {
      console.log(`\n📦 Processing product file: ${fileName}`);
      
      productResult = await fileProcessingService.processProductFile(
        fileBuffer,
        fileType,
        user_uuid
      );
      
      // If product extraction failed (missing required fields), return error
      if (!productResult.success && productResult.extractionErrors?.length > 0) {
        // Check if it's a validation error (missing required fields)
        const hasMissingFields = productResult.extractionErrors.some(e => 
          e.includes('Missing REQUIRED') || e.includes('Missing required')
        );
        
        if (hasMissingFields) {
          return res.status(400).json({
            success: false,
            message: 'Invalid product file format - missing required fields',
            errors: productResult.extractionErrors,
            hint: {
              requiredFields: [
                'name (accepts: name, product_name, title, item_name)',
                'price (accepts: price, unit_price, cost, amount, mrp)',
                'stock (accepts: stock, quantity, qty, inventory, available)',
                'currency (accepts: currency, currency_code)'
              ],
              optionalFields: ['id/sku', 'description', 'category'],
              exampleJSON: {
                products: [
                  { name: 'Product 1', price: 100, stock: 50, currency: 'PKR' },
                  { name: 'Product 2', price: 200, stock: 30, currency: 'PKR', description: 'Optional description' }
                ]
              },
              exampleCSV: 'name,price,stock,currency,description\nProduct 1,100,50,PKR,Description here\nProduct 2,200,30,PKR,Another description'
            }
          });
        }
      }
    }

    // =========================================================
    // RAG PROCESSING (embeddings for semantic search)
    // =========================================================
    // Process file for embeddings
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

    // Build response
    const responseData = {
        document_id: document.id,
        chunks_count: chunks.length,
        embeddings_count: embeddings.length
    };

    // Add product info if products were extracted
    if (productResult) {
      responseData.products = {
        totalItems: productResult.totalItems,
        validItems: productResult.validItems,
        savedCount: productResult.savedCount,
        savedProducts: productResult.savedProducts?.map(p => ({
          id: p.id,
          name: p.name,
          price: p.price,
          action: p.action
        }))
      };
      
      if (productResult.extractionErrors?.length > 0) {
        responseData.products.warnings = productResult.extractionErrors;
      }
    }

    res.status(200).json({
      success: true,
      message: productResult 
        ? `File processed: ${productResult.savedCount} products imported, ${chunks.length} chunks embedded`
        : 'File processed and embeddings generated successfully',
      data: responseData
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
 * 
 * This function implements the "DSL first, Gemini second" pattern:
 * 1. First, try to parse the message using the DSL (little language)
 * 2. If DSL recognizes a clear intent (order, cancel, track, help, greeting, thanks):
 *    - Use the DSL response directly
 * 3. If DSL returns needsGemini=true (genericQuestion or unknown):
 *    - Forward to RAG/Gemini for intelligent response
 * 
 * This ensures:
 * - Critical flows (orders, cancel, track) are deterministic and testable
 * - Open-ended questions get smart AI-powered responses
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

    // =====================================================
    // STEP 1: Parse message using DSL (little language)
    // =====================================================
    // This uses regex tokenization + recursive-descent parser
    // to extract structured intents from user messages
    const dslContext = {
      userId: user_uuid,
      phoneNumber: user_phone,
      services: {
        orderService: {
          createOrder: orderService.createOrder,
          getOrderById: orderService.getOrderById,
          updateOrderStatus: orderService.updateOrderStatus,
          getOrdersByUserUuid: orderService.getOrdersByUserUuid,
          // Product validation - check if product exists before creating order
          getProductsByUserUuid: orderService.getProductsByUserUuid,
          // Stock management - deduct stock when order is placed
          updateProductStock: orderService.updateProductStock
        }
      }
    };

    const dslResult = await parseAndInterpret(message, dslContext);
    
    console.log(`📝 DSL Result for "${message}":`, {
      intent: dslResult.intent.type,
      action: dslResult.action,
      needsGemini: dslResult.needsGemini
    });

    let response;
    let intentType = dslResult.intent.type;

    // =====================================================
    // STEP 2: Route based on DSL result
    // =====================================================
    if (!dslResult.needsGemini) {
      // DSL handled this intent directly (order, cancel, track, help, greeting, thanks)
      // Use the deterministic response from the DSL
      response = dslResult.replySuggestion;
      
      console.log(`✅ DSL handled intent: ${intentType} -> ${dslResult.action}`);
    } else {
      // DSL returned needsGemini=true (genericQuestion or unknown)
      // Forward to RAG/Gemini for intelligent response
      console.log(`🤖 Forwarding to Gemini: ${intentType}`);

      // Get available products for context
      let availableProducts = [];
      try {
        availableProducts = await orderService.getProductsByUserUuid(user_uuid) || [];
      } catch (e) {
        console.log('Could not fetch products for context:', e.message);
      }
      
      const productContext = availableProducts.length > 0
        ? `\n\nAVAILABLE PRODUCTS IN CATALOG:\n${availableProducts.slice(0, 10).map(p => `- ${p.name}${p.price ? ` (Rs. ${p.price})` : ''}: ${p.description || 'No description'}`).join('\n')}`
        : '\n\nNOTE: No products have been added to the catalog yet.';

      // Use RAG to retrieve relevant context from uploaded documents
      const { context, found } = await ragService.retrieveContext(message, user_uuid, 5);

      if (found) {
        // RAG found relevant documents - use them to generate response
        response = await geminiService.generateResponse(message, context);
      } else {
        // No relevant documents - use general Gemini response WITH product context
      response = await geminiService.generateResponse(
          `You are a helpful customer service assistant for a business.
           
           The user said: "${message}"
           ${productContext}
           
           INSTRUCTIONS:
           1. If user is asking about a product that EXISTS in the catalog above:
              - Tell them about the product
              - Show them how to order: "To order, say: ORDER: <quantity> x <product name>"
              - Example: "ORDER: 2 x Paracetamol 500mg"
           
           2. If user is asking about a product NOT in the catalog:
              - Politely say we don't have that specific product
              - Suggest similar products if available
              - Ask them to check our available products
           
           3. If no products exist in catalog:
              - Tell them the catalog is being set up
              - Ask them to check back later or contact support
           
           4. For general questions, be helpful and friendly.
           
           IMPORTANT: 
           - Do NOT mention "WhatsApp automation system" - just act as a helpful assistant
           - Be specific about products if they exist
           - Keep response concise (2-3 sentences max)
           
           Respond naturally:`
      );
      }
    }

    res.status(200).json({
      success: true,
      data: {
        message: response,
        intent: intentType,
        action: dslResult.action,
        dslHandled: !dslResult.needsGemini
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

/**
 * DSL Debug Endpoint - Parse a message and return tokens + AST
 * 
 * This is useful for:
 * - Testing the DSL parser during development
 * - Debugging why a message was parsed a certain way
 * - Understanding the token → AST flow
 * 
 * @route POST /api/chatbot/dsl/parse
 * @body { text: string } - The message to parse
 * @returns { input, tokens, tokensFormatted, ast, interpretation }
 */
const parseDSL = async (req, res) => {
  try {
    const { text } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Text is required'
      });
    }

    // Get detailed parse result (tokens + AST)
    const parseResult = parseWithDetails(text);
    
    // Get interpretation result (what action would be taken)
    const interpretResult = await parseAndInterpret(text, {
      userId: 'debug_user',
      phoneNumber: 'debug_phone',
      services: null // No actual services for debug
    });

    res.status(200).json({
      success: true,
      data: {
        // Original input
        input: parseResult.input,
        
        // Tokenization result (lexical analysis)
        tokens: parseResult.tokens,
        tokensFormatted: parseResult.tokensFormatted,
        
        // AST (syntactic analysis)
        ast: parseResult.ast,
        astPretty: prettyPrint(parseResult.ast),
        
        // Interpretation (semantic analysis)
        interpretation: {
          action: interpretResult.action,
          needsGemini: interpretResult.needsGemini,
          replySuggestion: interpretResult.replySuggestion,
          data: interpretResult.data
        }
      }
    });
  } catch (error) {
    console.error('Error parsing DSL:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to parse message',
      error: error.message
    });
  }
};

/**
 * Batch DSL Parse - Parse multiple messages at once
 * Useful for testing many examples quickly
 * 
 * @route POST /api/chatbot/dsl/parse-batch
 * @body { texts: string[] } - Array of messages to parse
 * @returns Array of parse results
 */
const parseDSLBatch = async (req, res) => {
  try {
    const { texts } = req.body;

    if (!texts || !Array.isArray(texts)) {
      return res.status(400).json({
        success: false,
        message: 'texts array is required'
      });
    }

    const results = texts.map(text => {
      const parseResult = parseWithDetails(text);
      return {
        input: text,
        intent: parseResult.ast.type,
        astPretty: prettyPrint(parseResult.ast),
        needsGemini: needsGemini(parseResult.ast)
      };
    });

    res.status(200).json({
      success: true,
      count: results.length,
      data: results
    });
  } catch (error) {
    console.error('Error batch parsing DSL:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to batch parse messages',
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
  forceReconnect,
  // DSL debug endpoints
  parseDSL,
  parseDSLBatch
};
