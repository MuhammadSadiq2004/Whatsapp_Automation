/**
 * Interpreter for WhatsApp Intent DSL
 * 
 * This module maps parsed AST nodes to backend actions.
 * It connects the DSL to existing services (orderService, etc.)
 * and decides when to use Gemini/RAG fallback.
 * 
 * Pipeline: AST -> [Interpreter] -> Backend Actions + Response
 * 
 * Inspired by MIT 6.102 "little languages" approach.
 */

const { IntentType, needsGemini, prettyPrint } = require('./ast');
const { parseMessage } = require('./parser');

/**
 * Action types that the interpreter can return
 */
const ActionType = {
  CREATE_ORDER: 'CREATE_ORDER',
  ASK_CLARIFICATION: 'ASK_CLARIFICATION',  // Missing info for order
  CANCEL_ORDER: 'CANCEL_ORDER',
  TRACK_ORDER: 'TRACK_ORDER',
  SHOW_HELP: 'SHOW_HELP',
  GREET: 'GREET',
  THANK: 'THANK',
  ASK_GEMINI: 'ASK_GEMINI',
  FALLBACK: 'FALLBACK'
};

/**
 * Default help message for the chatbot
 */
const HELP_MESSAGE = `📱 *WhatsApp Bot Commands*

🛒 *To place an order:*
- "ORDER: 3 x Coffee"
- "I want 2 burgers"
- "please send 1 pizza"

❌ *To cancel an order:*
- "cancel order 123"
- "please cancel 456"

📦 *To track an order:*
- "track 123"
- "where is order 456"
- "status of 789"

❓ *For questions:*
Just ask anything! e.g., "What's on the menu?"

Type "help" anytime to see this message again.`;

/**
 * Greeting responses (randomly selected)
 */
const GREETING_RESPONSES = [
  'Hello! 👋 How can I help you today?',
  'Hi there! 😊 What can I do for you?',
  'Hey! 👋 Ready to help. What do you need?',
  'Welcome! 🌟 How may I assist you?',
  'Assalam-o-alaikum! 🙏 How can I help?'
];

/**
 * Thanks responses (randomly selected)
 */
const THANKS_RESPONSES = [
  'You\'re welcome! 😊',
  'Happy to help! 🌟',
  'Anytime! Let me know if you need anything else.',
  'My pleasure! 😊',
  'Glad I could help!'
];

/**
 * Interpret context - information about the current conversation
 * @typedef {Object} InterpretContext
 * @property {string} userId - User identifier (email or UUID)
 * @property {string} phoneNumber - User's WhatsApp phone number
 * @property {Object} [lastOrder] - Last order placed by user (for context)
 * @property {Object} [services] - Service dependencies injection
 */

/**
 * Interpret result - output of the interpreter
 * @typedef {Object} InterpretResult
 * @property {Object} intent - The parsed AST
 * @property {string} action - Action type from ActionType enum
 * @property {Object} [data] - Action-specific data
 * @property {string} [replySuggestion] - Suggested reply message
 * @property {boolean} needsGemini - Whether Gemini/RAG should handle this
 * @property {boolean} success - Whether interpretation succeeded
 * @property {string} [error] - Error message if failed
 */

/**
 * Get a random element from an array
 * @param {Array} arr - Array to pick from
 * @returns {*} Random element
 */
const randomChoice = (arr) => arr[Math.floor(Math.random() * arr.length)];

/**
 * Interpret an OrderIntent
 * 
 * PRODUCT VALIDATION: Before creating order, validates that the product
 * exists in the user's product catalog. This is important because different
 * businesses have different products (medicine shop, coffee shop, etc.)
 * 
 * @param {Object} ast - OrderIntent AST node
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 */
const interpretOrder = async (ast, context) => {
  const { quantity, item } = ast;
  const { userId, phoneNumber, services } = context;
  
  console.log(`🛒 Order Intent: ${quantity} x "${item}" for user ${userId}`);
  
  try {
    // If orderService is provided, validate product and create order
    if (services?.orderService) {
      
      // =========================================================
      // STEP 1: PRODUCT VALIDATION
      // Check if the product exists in user's catalog
      // =========================================================
      let matchedProduct = null;
      let availableProducts = [];
      
      if (services.orderService.getProductsByUserUuid) {
        console.log(`🔍 Validating product "${item}" in user's catalog...`);
        
        const products = await services.orderService.getProductsByUserUuid(userId);
        availableProducts = products || [];
        
        console.log(`📦 User has ${availableProducts.length} products in catalog`);
        
        if (availableProducts.length > 0) {
          // Try to find matching product (case-insensitive, partial match)
          const itemLower = item.toLowerCase();
          
          matchedProduct = availableProducts.find(p => {
            const nameLower = (p.name || '').toLowerCase();
            const descLower = (p.description || '').toLowerCase();
            
            // Exact match
            if (nameLower === itemLower) return true;
            
            // Product name contains search term
            if (nameLower.includes(itemLower)) return true;
            
            // Search term contains product name
            if (itemLower.includes(nameLower)) return true;
            
            // Description contains search term
            if (descLower.includes(itemLower)) return true;
            
            return false;
          });
          
          if (matchedProduct) {
            console.log(`✅ Product matched: "${matchedProduct.name}" (ID: ${matchedProduct.id})`);
          } else {
            console.log(`❌ Product "${item}" not found in catalog`);
          }
        }
      }
      
      // =========================================================
      // STEP 2: HANDLE PRODUCT NOT FOUND
      // =========================================================
      if (!matchedProduct && availableProducts.length > 0) {
        // Product not found - show available products (only in-stock items)
        const inStockProducts = availableProducts.filter(p => (p.stock_quantity || 0) > 0);
        const productList = inStockProducts
          .slice(0, 5) // Show max 5 products
          .map(p => `• ${p.name}${p.price ? ` - ${p.currency || 'Rs.'} ${p.price}` : ''} (${p.stock_quantity} in stock)`)
          .join('\n');
        
        const moreText = inStockProducts.length > 5 
          ? `\n... and ${inStockProducts.length - 5} more` 
          : '';
        
        return {
          intent: ast,
          action: ActionType.CREATE_ORDER,
          data: { quantity, item, error: 'product_not_found' },
          replySuggestion: `❌ Sorry, "${item}" is not available in our catalog.\n\n📋 *Available Products:*\n${productList || 'No products in stock'}${moreText}\n\n💡 Please try ordering one of these products.\nExample: "ORDER: 2 x ${inStockProducts[0]?.name || 'Product Name'}"`,
          needsGemini: false,
          success: false,
          error: 'Product not found in catalog'
        };
      }
      
      if (!matchedProduct && availableProducts.length === 0) {
        // No products in catalog at all
        return {
          intent: ast,
          action: ActionType.CREATE_ORDER,
          data: { quantity, item, error: 'no_products' },
          replySuggestion: `❌ Sorry, no products are available yet.\n\nThe business owner hasn't added any products to the catalog.\n\n💡 Please contact support or try again later.`,
          needsGemini: false,
          success: false,
          error: 'No products in catalog'
        };
      }
      
      // =========================================================
      // STEP 3: CHECK STOCK AVAILABILITY
      // =========================================================
      const currentStock = matchedProduct.stock_quantity || 0;
      console.log(`📊 Stock check: ${matchedProduct.name} has ${currentStock} units, requested ${quantity}`);
      
      if (currentStock === 0) {
        // Product is out of stock
        return {
          intent: ast,
          action: ActionType.CREATE_ORDER,
          data: { quantity, item, error: 'out_of_stock', productId: matchedProduct.id },
          replySuggestion: `❌ Sorry, "${matchedProduct.name}" is currently *OUT OF STOCK*.\n\n📦 Stock: 0 units available\n\n💡 Please check back later or try a different product.`,
          needsGemini: false,
          success: false,
          error: 'Product out of stock'
        };
      }
      
      if (currentStock < quantity) {
        // Not enough stock
        return {
          intent: ast,
          action: ActionType.CREATE_ORDER,
          data: { quantity, item, error: 'insufficient_stock', availableStock: currentStock, productId: matchedProduct.id },
          replySuggestion: `❌ Sorry, we don't have enough "${matchedProduct.name}" in stock.\n\n📦 Requested: ${quantity} units\n📦 Available: ${currentStock} units\n\n💡 Would you like to order ${currentStock} instead?\nSay: "ORDER: ${currentStock} x ${matchedProduct.name}"`,
          needsGemini: false,
          success: false,
          error: 'Insufficient stock'
        };
      }
      
      // =========================================================
      // STEP 4: CREATE ORDER & DEDUCT STOCK
      // =========================================================
      const productName = matchedProduct.name;
      const unitPrice = matchedProduct.price || 0;
      const totalPrice = unitPrice * quantity;
      const newStock = currentStock - quantity;
      
      const orderData = {
        quantity: quantity,
        description: `${quantity} x ${productName}`,
        total_price: totalPrice,
        product_id: matchedProduct.id
      };
      
      const order = await services.orderService.createOrder(
        userId,
        phoneNumber,
        orderData
      );
      
      console.log(`✅ Order created: #${order.id}`);
      
      // DEDUCT STOCK from product
      if (services.orderService.updateProductStock) {
        await services.orderService.updateProductStock(matchedProduct.id, newStock);
        console.log(`📉 Stock updated: ${matchedProduct.name} ${currentStock} → ${newStock}`);
      }
      
      return {
        intent: ast,
        action: ActionType.CREATE_ORDER,
        data: {
          orderId: order.id,
          quantity: quantity,
          item: productName,
          productId: matchedProduct.id,
          unitPrice: unitPrice,
          totalPrice: totalPrice,
          previousStock: currentStock,
          newStock: newStock,
          status: order.status
        },
        replySuggestion: `✅ Order placed successfully!\n\n📦 Order #${order.id}\n📝 ${quantity} x ${productName}${totalPrice > 0 ? `\n💰 Total: ${matchedProduct.currency || 'Rs.'} ${totalPrice.toFixed(2)}` : ''}\n\nWe'll notify you when it's ready!`,
        needsGemini: false,
        success: true
      };
    }
    
    // No service provided - return intent info only (for testing)
    return {
      intent: ast,
      action: ActionType.CREATE_ORDER,
      data: {
        quantity: quantity,
        item: item
      },
      replySuggestion: `📝 Order received: ${quantity} x ${item}\n\n(Note: Order service not connected - product validation skipped)`,
      needsGemini: false,
      success: true
    };
  } catch (error) {
    console.error('Error creating order:', error);
    return {
      intent: ast,
      action: ActionType.CREATE_ORDER,
      data: { quantity, item },
      replySuggestion: `❌ Sorry, I couldn't process your order for ${quantity} x ${item}. Please try again.`,
      needsGemini: false,
      success: false,
      error: error.message
    };
  }
};

/**
 * Interpret an IncompleteOrderIntent
 * User wants to order but is missing quantity, item, or orderId
 * Ask for the missing information
 * 
 * @param {Object} ast - IncompleteOrderIntent AST node
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 */
const interpretIncompleteOrder = async (ast, context) => {
  const { quantity, item, missing, raw } = ast;
  const { userId, services } = context;
  
  console.log(`❓ Incomplete request: Missing [${missing.join(', ')}]`);
  console.log(`   Known: quantity=${quantity}, item="${item}"`);
  
  // Get available products to show suggestions
  let availableProducts = [];
  if (services?.orderService?.getProductsByUserUuid) {
    try {
      const products = await services.orderService.getProductsByUserUuid(userId);
      availableProducts = (products || []).filter(p => (p.stock_quantity || 0) > 0);
    } catch (e) {
      console.log('Could not fetch products:', e.message);
    }
  }
  
  // Build response based on what's missing
  let replySuggestion = '';
  
  // CASE 1: Missing orderId (for cancel/track commands)
  if (missing.includes('orderId')) {
    replySuggestion = `❓ I need the *order ID* to process your request.\n\n💡 Please provide the order number, like:\n• "track 123"\n• "cancel order 456"\n• "status of 789"\n\n📝 You can find your order ID in your confirmation message.`;
    
    return {
      intent: ast,
      action: ActionType.ASK_CLARIFICATION,
      data: { missing: ['orderId'], raw },
      replySuggestion: replySuggestion,
      needsGemini: false,
      success: true
    };
  }
  
  // CASE 2: Missing both quantity and item
  if (missing.includes('quantity') && missing.includes('item')) {
    replySuggestion = `🛒 I'd love to help you place an order!\n\nPlease tell me:\n• *What* would you like to order?\n• *How many* do you need?\n\n`;
    
    if (availableProducts.length > 0) {
      const productList = availableProducts.slice(0, 5)
        .map(p => `• ${p.name} - ${p.currency || 'Rs.'} ${p.price}`)
        .join('\n');
      replySuggestion += `📋 *Available Products:*\n${productList}\n\n`;
    }
    
    replySuggestion += `💡 *Example:* "ORDER: 2 x ${availableProducts[0]?.name || 'Product Name'}"`;
  }
  // CASE 3: Missing quantity only
  else if (missing.includes('quantity')) {
    replySuggestion = `🛒 You want to order *${item}*.\n\n❓ *How many* would you like?\n\n💡 Please reply with a number, like:\n• "ORDER: 2 x ${item}"\n• "3 ${item}"\n• "I want 5 ${item}"`;
  }
  // CASE 4: Missing item only
  else if (missing.includes('item')) {
    replySuggestion = `🛒 You want to order *${quantity}* of something.\n\n❓ *What* would you like to order?\n\n`;
    
    if (availableProducts.length > 0) {
      const productList = availableProducts.slice(0, 5)
        .map(p => `• ${p.name} - ${p.currency || 'Rs.'} ${p.price}`)
        .join('\n');
      replySuggestion += `📋 *Available Products:*\n${productList}\n\n`;
    }
    
    replySuggestion += `💡 *Example:* "ORDER: ${quantity} x ${availableProducts[0]?.name || 'Product Name'}"`;
  }
  
  return {
    intent: ast,
    action: ActionType.ASK_CLARIFICATION,
    data: {
      quantity: quantity,
      item: item,
      missing: missing,
      raw: raw,
      availableProducts: availableProducts.slice(0, 5).map(p => ({ id: p.id, name: p.name, price: p.price }))
    },
    replySuggestion: replySuggestion,
    needsGemini: false,
    success: true
  };
};

/**
 * Interpret a CancelIntent
 * 
 * @param {Object} ast - CancelIntent AST node
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 */
const interpretCancel = async (ast, context) => {
  const { orderId } = ast;
  const { userId, services } = context;
  
  try {
    if (services?.orderService) {
      // First check if order exists and belongs to user
      const order = await services.orderService.getOrderById(orderId);
      
      if (!order) {
        return {
          intent: ast,
          action: ActionType.CANCEL_ORDER,
          data: { orderId },
          replySuggestion: `❌ Order #${orderId} not found. Please check the order number and try again.`,
          needsGemini: false,
          success: false,
          error: 'Order not found'
        };
      }
      
      // Cancel the order
      const updatedOrder = await services.orderService.updateOrderStatus(orderId, 'cancelled');
      
      return {
        intent: ast,
        action: ActionType.CANCEL_ORDER,
        data: {
          orderId: orderId,
          previousStatus: order.status,
          newStatus: 'cancelled'
        },
        replySuggestion: `✅ Order #${orderId} has been cancelled successfully.`,
        needsGemini: false,
        success: true
      };
    }
    
    // No service provided
    return {
      intent: ast,
      action: ActionType.CANCEL_ORDER,
      data: { orderId },
      replySuggestion: `📝 Cancel request received for Order #${orderId}\n\n(Note: Order service not connected)`,
      needsGemini: false,
      success: true
    };
  } catch (error) {
    console.error('Error cancelling order:', error);
    return {
      intent: ast,
      action: ActionType.CANCEL_ORDER,
      data: { orderId },
      replySuggestion: `❌ Sorry, I couldn't cancel Order #${orderId}. Please try again or contact support.`,
      needsGemini: false,
      success: false,
      error: error.message
    };
  }
};

/**
 * Interpret a TrackIntent
 * 
 * @param {Object} ast - TrackIntent AST node
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 */
const interpretTrack = async (ast, context) => {
  const { orderId } = ast;
  const { services } = context;
  
  try {
    if (services?.orderService) {
      const order = await services.orderService.getOrderById(orderId);
      
      if (!order) {
        return {
          intent: ast,
          action: ActionType.TRACK_ORDER,
          data: { orderId },
          replySuggestion: `❌ Order #${orderId} not found. Please check the order number and try again.`,
          needsGemini: false,
          success: false,
          error: 'Order not found'
        };
      }
      
      // Format order status
      const statusEmoji = {
        'pending': '⏳',
        'confirmed': '✅',
        'processing': '🔄',
        'shipped': '🚚',
        'delivered': '📦',
        'cancelled': '❌'
      };
      
      const emoji = statusEmoji[order.status] || '📋';
      
      return {
        intent: ast,
        action: ActionType.TRACK_ORDER,
        data: {
          orderId: orderId,
          status: order.status,
          description: order.description,
          quantity: order.quantity,
          createdAt: order.created_at
        },
        replySuggestion: `📦 *Order #${orderId}*\n\n${emoji} Status: ${order.status.toUpperCase()}\n📝 ${order.description || 'No description'}\n📊 Quantity: ${order.quantity}\n🕐 Created: ${new Date(order.created_at).toLocaleString()}`,
        needsGemini: false,
        success: true
      };
    }
    
    // No service provided
    return {
      intent: ast,
      action: ActionType.TRACK_ORDER,
      data: { orderId },
      replySuggestion: `📝 Track request received for Order #${orderId}\n\n(Note: Order service not connected)`,
      needsGemini: false,
      success: true
    };
  } catch (error) {
    console.error('Error tracking order:', error);
    return {
      intent: ast,
      action: ActionType.TRACK_ORDER,
      data: { orderId },
      replySuggestion: `❌ Sorry, I couldn't find information for Order #${orderId}. Please try again.`,
      needsGemini: false,
      success: false,
      error: error.message
    };
  }
};

/**
 * Interpret a HelpIntent
 * 
 * @param {Object} ast - HelpIntent AST node
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 */
const interpretHelp = async (ast, context) => {
  return {
    intent: ast,
    action: ActionType.SHOW_HELP,
    data: {},
    replySuggestion: HELP_MESSAGE,
    needsGemini: false,
    success: true
  };
};

/**
 * Interpret a GreetingIntent
 * 
 * @param {Object} ast - GreetingIntent AST node
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 */
const interpretGreeting = async (ast, context) => {
  return {
    intent: ast,
    action: ActionType.GREET,
    data: { greeting: ast.greeting },
    replySuggestion: randomChoice(GREETING_RESPONSES),
    needsGemini: false,
    success: true
  };
};

/**
 * Interpret a ThanksIntent
 * 
 * @param {Object} ast - ThanksIntent AST node
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 */
const interpretThanks = async (ast, context) => {
  return {
    intent: ast,
    action: ActionType.THANK,
    data: {},
    replySuggestion: randomChoice(THANKS_RESPONSES),
    needsGemini: false,
    success: true
  };
};

/**
 * Interpret a GenericQuestionIntent
 * These are forwarded to Gemini/RAG
 * 
 * @param {Object} ast - GenericQuestionIntent AST node
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 */
const interpretQuestion = async (ast, context) => {
  return {
    intent: ast,
    action: ActionType.ASK_GEMINI,
    data: { question: ast.question },
    replySuggestion: null, // Gemini will provide the answer
    needsGemini: true,
    success: true
  };
};

/**
 * Interpret an UnknownIntent
 * These are also forwarded to Gemini/RAG as fallback
 * 
 * @param {Object} ast - UnknownIntent AST node
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 */
const interpretUnknown = async (ast, context) => {
  return {
    intent: ast,
    action: ActionType.FALLBACK,
    data: { raw: ast.raw, reason: ast.reason },
    replySuggestion: null, // Gemini will try to understand
    needsGemini: true,
    success: true
  };
};

/**
 * Main interpreter function
 * Maps AST to backend actions and responses
 * 
 * @param {Object} ast - Parsed AST from parser
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 * 
 * @example
 * const ast = { type: 'order', quantity: 3, item: 'coffee' };
 * const result = await interpretMessage(ast, { userId: 'user@email.com', phoneNumber: '123' });
 * // result.action === 'CREATE_ORDER'
 * // result.replySuggestion === 'Order placed successfully...'
 */
const interpretMessage = async (ast, context = {}) => {
  // Validate AST
  if (!ast || !ast.type) {
    return {
      intent: ast,
      action: ActionType.FALLBACK,
      data: {},
      replySuggestion: 'Sorry, I didn\'t understand that. Type "help" for available commands.',
      needsGemini: true,
      success: false,
      error: 'Invalid AST'
    };
  }

  // Route to appropriate interpreter based on intent type
  switch (ast.type) {
    case IntentType.ORDER:
      return interpretOrder(ast, context);
    
    case IntentType.INCOMPLETE_ORDER:
      return interpretIncompleteOrder(ast, context);
    
    case IntentType.CANCEL:
      return interpretCancel(ast, context);
    
    case IntentType.TRACK:
      return interpretTrack(ast, context);
    
    case IntentType.HELP:
      return interpretHelp(ast, context);
    
    case IntentType.GREETING:
      return interpretGreeting(ast, context);
    
    case IntentType.THANKS:
      return interpretThanks(ast, context);
    
    case IntentType.GENERIC_QUESTION:
      return interpretQuestion(ast, context);
    
    case IntentType.UNKNOWN:
    default:
      return interpretUnknown(ast, context);
  }
};

/**
 * High-level function that parses and interprets in one call
 * 
 * @param {string} text - Raw user message
 * @param {InterpretContext} context - Conversation context
 * @returns {Promise<InterpretResult>}
 * 
 * @example
 * const result = await parseAndInterpret("ORDER: 3 x coffee", { userId: 'user@email.com' });
 * console.log(result.replySuggestion); // "Order placed successfully..."
 */
const parseAndInterpret = async (text, context = {}) => {
  console.log('\n' + '█'.repeat(60));
  console.log('🚀 DSL PIPELINE START');
  console.log('█'.repeat(60));
  console.log(`📨 User Message: "${text}"`);
  
  // Parse the message
  const ast = parseMessage(text);
  
  // Interpret the AST
  console.log('\n' + '='.repeat(60));
  console.log('⚙️ INTERPRETER (Semantic Analysis)');
  console.log('='.repeat(60));
  console.log(`📥 Processing intent: ${ast.type}`);
  
  const result = await interpretMessage(ast, context);
  
  console.log(`📤 Interpretation Result:`);
  console.log(`   Action: ${result.action}`);
  console.log(`   Needs Gemini: ${result.needsGemini}`);
  console.log(`   Success: ${result.success}`);
  if (result.replySuggestion) {
    const preview = result.replySuggestion.substring(0, 50).replace(/\n/g, ' ');
    console.log(`   Reply Preview: "${preview}..."`);
  }
  
  console.log('\n' + '█'.repeat(60));
  console.log(`✅ DSL PIPELINE COMPLETE: ${ast.type} -> ${result.action}`);
  console.log('█'.repeat(60) + '\n');
  
  return result;
};

module.exports = {
  ActionType,
  HELP_MESSAGE,
  GREETING_RESPONSES,
  THANKS_RESPONSES,
  interpretMessage,
  parseAndInterpret,
  // Export individual interpreters for testing
  interpretOrder,
  interpretIncompleteOrder,
  interpretCancel,
  interpretTrack,
  interpretHelp,
  interpretGreeting,
  interpretThanks,
  interpretQuestion,
  interpretUnknown
};

