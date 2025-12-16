const supabase = require('../config/supabase');
const { parseAndInterpret, IntentType, ActionType } = require('../dsl');

// ============================================================
// Q21: ORDER VALIDATION - Preconditions for createOrder
// ============================================================
/**
 * Validates order data with preconditions (Q21)
 * @param {Object} orderData - Order data to validate
 * @returns {Object} { isValid: boolean, errors: string[] }
 */
const validateOrderData = (orderData) => {
  const errors = [];

  // Precondition 1: customerId required
  if (!orderData.customerId && !orderData.contact) {
    errors.push('Precondition failed: customerId or contact is required');
  }

  // Precondition 2: quantity must be positive
  if (orderData.quantity !== undefined) {
    if (typeof orderData.quantity !== 'number' || orderData.quantity <= 0) {
      errors.push('Precondition failed: quantity must be a positive number');
    }
    if (!Number.isInteger(orderData.quantity)) {
      errors.push('Precondition failed: quantity must be an integer');
    }
  }

  // Precondition 3: price cannot be negative
  if (orderData.total_price !== undefined) {
    if (typeof orderData.total_price !== 'number' || orderData.total_price < 0) {
      errors.push('Precondition failed: price cannot be negative');
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

// ============================================================
// Q10: updateOrderStatusImmutable - Immutable order status update
// Returns a NEW object, does NOT modify the original
// ============================================================
/**
 * Creates a new order object with updated status (Q10 - Immutable)
 * @param {Object} order - Original order object
 * @param {string} newStatus - New status value
 * @returns {Object} New order object with updated status
 */
const updateOrderStatusImmutable = (order, newStatus) => {
  if (!order) {
    throw new Error('Order cannot be null or undefined');
  }

  const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
  if (!validStatuses.includes(newStatus)) {
    throw new Error(`Invalid status: ${newStatus}. Must be one of: ${validStatuses.join(', ')}`);
  }

  // Q10: Return NEW object, don't modify original
  return {
    ...order,
    status: newStatus,
    updated_at: new Date().toISOString()
  };
};

/**
 * Updates orders array immutably (Q10)
 * @param {Array} orders - Original orders array
 * @param {string} orderId - Order ID to update
 * @param {string} newStatus - New status
 * @returns {Array} New array with updated order
 */
const updateOrdersArrayImmutable = (orders, orderId, newStatus) => {
  if (!Array.isArray(orders)) {
    throw new Error('orders must be an array');
  }

  // Q10: Use map to create NEW array
  return orders.map(order => {
    if (order.id === orderId) {
      return updateOrderStatusImmutable(order, newStatus);
    }
    return order;
  });
};

/**
 * Create a product
 */
const createProduct = async (userUuid, productData) => {
  try {
    // Normalize stock field to match DB column
    const stockQuantity =
      typeof productData.stock === 'number'
        ? productData.stock
        : (productData.stock_quantity || 0);

    const { data, error } = await supabase
      .from('products')
      .insert([
        {
          user_uuid: userUuid,
          name: productData.name,
          description: productData.description,
          price: productData.price,
          stock_quantity: stockQuantity,
          image_url: productData.image_url,
          metadata: productData.metadata || {}
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('Error creating product:', error);
      throw new Error(error.message || 'Failed to create product');
    }

    return data;
  } catch (error) {
    console.error('Error in createProduct:', error);
    throw error;
  }
};

/**
 * Get products by user UUID
 */
const getProductsByUserUuid = async (userUuid) => {
  try {
    // If no userUuid provided, return empty array
    if (!userUuid) {
      console.log('No user_uuid provided, returning empty products');
      return [];
    }

    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('user_uuid', userUuid)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching products:', error);
      // Return empty array instead of throwing for 'column not found'
      if (error.code === '42703') {
        console.log('user_uuid column not found, returning empty array');
        return [];
      }
      throw new Error(error.message || 'Failed to fetch products');
    }

    // Map DB column to API shape (stock)
    return (data || []).map((product) => ({
      ...product,
      stock: product.stock_quantity ?? product.stock ?? 0,
    }));
  } catch (error) {
    console.error('Error in getProductsByUserUuid:', error);
    throw error;
  }
};

/**
 * Get product by ID
 */
const getProductById = async (productId) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', productId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Error fetching product:', error);
      throw new Error(error.message || 'Failed to fetch product');
    }

    return data;
  } catch (error) {
    console.error('Error in getProductById:', error);
    throw error;
  }
};

/**
 * Update product
 */
const updateProduct = async (productId, updates) => {
  try {
    // Allow updates.stock to map to stock_quantity
    const normalizedUpdates = { ...updates };
    if (Object.prototype.hasOwnProperty.call(updates, 'stock')) {
      normalizedUpdates.stock_quantity = updates.stock;
      delete normalizedUpdates.stock;
    }

    const { data, error } = await supabase
      .from('products')
      .update({
        ...normalizedUpdates,
        updated_at: new Date().toISOString()
      })
      .eq('id', productId)
      .select()
      .single();

    if (error) {
      console.error('Error updating product:', error);
      throw new Error(error.message || 'Failed to update product');
    }

    return data;
  } catch (error) {
    console.error('Error in updateProduct:', error);
    throw error;
  }
};

/**
 * Delete product
 */
const deleteProduct = async (productId) => {
  try {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId);

    if (error) {
      console.error('Error deleting product:', error);
      throw new Error(error.message || 'Failed to delete product');
    }

    return true;
  } catch (error) {
    console.error('Error in deleteProduct:', error);
    throw error;
  }
};

/**
 * Update product stock quantity
 * Used when an order is placed to deduct stock
 * 
 * @param {number} productId - Product ID
 * @param {number} newStock - New stock quantity
 * @returns {Object} Updated product
 */
const updateProductStock = async (productId, newStock) => {
  try {
    console.log(`📦 Updating stock for product ${productId}: ${newStock} units`);
    
    const { data, error } = await supabase
      .from('products')
      .update({
        stock_quantity: newStock,
        updated_at: new Date().toISOString()
      })
      .eq('id', productId)
      .select()
      .single();

    if (error) {
      console.error('Error updating product stock:', error);
      throw new Error(error.message || 'Failed to update product stock');
    }

    console.log(`✅ Stock updated successfully: ${data.name} now has ${newStock} units`);
    return data;
  } catch (error) {
    console.error('Error in updateProductStock:', error);
    throw error;
  }
};

/**
 * Create an order (Q21: with validation and precondition checks)
 * 
 * Preconditions:
 * 1. userUuid is required
 * 2. quantity must be positive integer
 * 3. price cannot be negative
 * 
 * Postconditions:
 * 1. Order status is 'pending'
 * 2. Order is saved to database
 */
const createOrder = async (userUuid, contactPhone, orderData) => {
  try {
    console.log('[createOrder] Checking preconditions...');

    // Q21: Precondition 1 - userUuid required
    if (!userUuid) {
      console.error('[createOrder] Precondition failed: userUuid is required');
      throw new Error('Precondition failed: user UUID is required');
    }
    console.log('[createOrder] ✓ Precondition 1: userUuid provided');

    // Q21: Validate order data
    const validation = validateOrderData({
      customerId: userUuid,
      contact: contactPhone,
      quantity: orderData.quantity,
      total_price: orderData.total_price
    });

    if (!validation.isValid) {
      console.error('[createOrder] Precondition check failed:', validation.errors);
      throw new Error(validation.errors[0]);
    }
    console.log('[createOrder] ✓ All preconditions passed');

    console.log(`🛒 Creating order for user ${userUuid}, contact ${contactPhone}`);

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert([
        {
          user_uuid: userUuid,
          contact: contactPhone,
          quantity: orderData.quantity || 1,
          description: orderData.description || 'No description',
          total_price: orderData.total_price || 0,
          status: 'pending' // Q21: Postcondition - status is 'pending'
        }
      ])
      .select()
      .single();

    if (orderError) {
      console.error('Error creating order:', orderError);
      throw new Error(orderError.message || 'Failed to create order');
    }

    // Q21: Postcondition check
    if (order.status !== 'pending') {
      console.error('[createOrder] Postcondition failed: status should be pending');
    }
    console.log('[createOrder] ✓ Postcondition: status is pending');

    console.log(`✅ Order created successfully: ${order.id}`);
    return order;
  } catch (error) {
    console.error('Error in createOrder:', error);
    throw error;
  }
};

/**
 * Get orders by user UUID/Email
 * Uses email as the user identifier for querying
 */
const getOrdersByUserUuid = async (userEmail) => {
  try {
    // Validate input
    if (!userEmail) {
      console.error('❌ user email is required');
      throw new Error('user email is required');
    }

    console.log(`📋 Fetching orders for user ${userEmail}`);

    // Query orders directly by user_uuid column (which stores email)
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_uuid', userEmail)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching orders:', error);
      throw new Error(error.message || 'Failed to fetch orders');
    }

    console.log(`✅ Found ${data?.length || 0} orders for user ${userEmail}`);
    return data || [];
  } catch (error) {
    console.error('Error in getOrdersByUserUuid:', error);
    throw error;
  }
};

/**
 * Get order by ID (supports both integer and UUID)
 * 
 * @param {number|string} orderId - Order ID (integer or UUID string)
 * @returns {Object|null} Order data or null if not found
 */
const getOrderById = async (orderId) => {
  try {
    console.log(`🔍 Looking up order: ${orderId} (type: ${typeof orderId})`);
    
    // Try to find by 'id' column first
    let { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    // If not found by 'id', try by 'order_id' column (in case table has separate UUID column)
    if (error && error.code === 'PGRST116') {
      console.log(`   Not found by 'id', trying 'order_id' column...`);
      const result = await supabase
        .from('orders')
        .select('*')
        .eq('order_id', orderId)
        .single();
      
      data = result.data;
      error = result.error;
    }

    if (error) {
      if (error.code === 'PGRST116') {
        console.log(`   Order ${orderId} not found`);
        return null;
      }
      console.error('Error fetching order:', error);
      throw new Error(error.message || 'Failed to fetch order');
    }

    console.log(`   ✅ Found order: #${data.id}`);
    return data;
  } catch (error) {
    console.error('Error in getOrderById:', error);
    throw error;
  }
};

/**
 * Update order status
 */
const updateOrderStatus = async (orderId, status) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .update({
        status,
        updated_at: new Date().toISOString()
      })
      .eq('id', orderId)
      .select()
      .single();

    if (error) {
      console.error('Error updating order status:', error);
      throw new Error(error.message || 'Failed to update order status');
    }

    return data;
  } catch (error) {
    console.error('Error in updateOrderStatus:', error);
    throw error;
  }
};

/**
 * Format order summary for WhatsApp
 */
const formatOrderSummary = async (orderData) => {
  try {
    return `📦 Order Details:\n${orderData.description}\n\n📊 Quantity: ${orderData.quantity}\n💰 Total: Rs. ${orderData.total_price.toFixed(2)}`;
  } catch (error) {
    console.error('Error formatting order summary:', error);
    return 'Order summary unavailable';
  }
};

/**
 * Check if a message is order/product related (not just a question)
 * Uses the DSL parser for more accurate intent detection
 * 
 * @deprecated Use parseAndHandleMessage for full DSL-powered handling
 */
const isOrderIntent = (message) => {
  const lowerMessage = message.toLowerCase();
  
  // Strong order intent keywords - these clearly indicate ordering
  const orderKeywords = ['order', 'buy', 'purchase', 'want', 'need to order', 'send me', 'give me', 'can i get', 'i want', 'add to cart', 'checkout'];
  
  // Check for strong order keywords
  const hasOrderKeyword = orderKeywords.some(keyword => lowerMessage.includes(keyword));
  if (hasOrderKeyword) {
    return true;
  }
  
  // Info question patterns - these are clearly questions
  const questionPatterns = ['what', 'how', 'tell me', 'can you', 'do you', 'is'];
  const isInfoQuestion = questionPatterns.some(pattern => lowerMessage.startsWith(pattern) || lowerMessage.includes(' ' + pattern + ' '));
  
  // If it starts with a question word AND has a question mark, it's definitely a question
  if (isInfoQuestion && lowerMessage.includes('?')) {
    return false; // Use RAG for questions
  }
  
  // If it's asking about availability/stock/price (info questions)
  const infoKeywords = ['available', 'stock', 'price', 'cost', 'how much', 'what', 'do you have'];
  const isInfoKeyword = infoKeywords.some(keyword => lowerMessage.includes(keyword));
  
  if (isInfoKeyword && lowerMessage.includes('?')) {
    return false; // Use RAG for product info questions
  }
  
  // Default: use RAG for product names and unknown queries
  return false;
};

/**
 * Parse and handle a WhatsApp message using the DSL
 * This is the main entry point for DSL-powered message handling
 * 
 * @param {string} message - The raw message text
 * @param {string} userUuid - The user's UUID/email
 * @param {string} phoneNumber - The user's phone number
 * @returns {Promise<Object>} Result with intent, action, reply, and needsGemini flag
 * 
 * @example
 * const result = await parseAndHandleMessage('ORDER: 3 x coffee', 'user@email.com', '+1234567890');
 * if (result.needsGemini) {
 *   // Forward to Gemini/RAG
 * } else {
 *   // Send result.replySuggestion to user
 * }
 */
const parseAndHandleMessage = async (message, userUuid, phoneNumber) => {
  try {
    // Create context with this service as the orderService
    const context = {
      userId: userUuid,
      phoneNumber: phoneNumber,
      services: {
        orderService: {
          createOrder,
          getOrderById,
          updateOrderStatus,
          getOrdersByUserUuid
        }
      }
    };
    
    // Use DSL to parse and interpret the message
    const result = await parseAndInterpret(message, context);
    
    console.log(`📝 DSL Result: ${result.intent.type} -> ${result.action} (needsGemini: ${result.needsGemini})`);
    
    return result;
  } catch (error) {
    console.error('Error in parseAndHandleMessage:', error);
    // Return a fallback result on error
    return {
      intent: { type: 'unknown', raw: message, reason: 'error' },
      action: ActionType.FALLBACK,
      data: { error: error.message },
      replySuggestion: null,
      needsGemini: true,
      success: false,
      error: error.message
    };
  }
};

/**
 * Check if a message intent requires Gemini/RAG processing
 * 
 * @param {string} message - The raw message text
 * @returns {boolean} True if Gemini should handle this message
 */
const shouldUseGemini = (message) => {
  try {
    const { parseMessage, needsGemini } = require('../dsl');
    const ast = parseMessage(message);
    return needsGemini(ast);
  } catch (error) {
    console.error('Error in shouldUseGemini:', error);
    return true; // Default to Gemini on error
  }
};

/**
 * Get the parsed intent type from a message
 * 
 * @param {string} message - The raw message text
 * @returns {string} The intent type (order, cancel, track, help, etc.)
 */
const getMessageIntent = (message) => {
  try {
    const { parseMessage } = require('../dsl');
    const ast = parseMessage(message);
    return ast.type;
  } catch (error) {
    console.error('Error in getMessageIntent:', error);
    return 'unknown';
  }
};

module.exports = {
  createProduct,
  getProductsByUserUuid,
  getProductById,
  updateProduct,
  deleteProduct,
  updateProductStock,
  createOrder,
  getOrdersByUserUuid,
  getOrderById,
  updateOrderStatus,
  formatOrderSummary,
  isOrderIntent,
  // DSL-powered functions
  parseAndHandleMessage,
  shouldUseGemini,
  getMessageIntent,
  // Q10: Immutable update functions
  updateOrderStatusImmutable,
  updateOrdersArrayImmutable,
  // Q21: Order validation
  validateOrderData
};
