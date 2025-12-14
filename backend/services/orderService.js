const supabase = require('../config/supabase');

/**
 * Create a product
 */
const createProduct = async (userUuid, productData) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .insert([
        {
          user_uuid: userUuid,
          name: productData.name,
          description: productData.description,
          price: productData.price,
          stock_quantity: productData.stock_quantity || 0,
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

    return data || [];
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
    const { data, error } = await supabase
      .from('products')
      .update({
        ...updates,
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
 * Create an order
 */
const createOrder = async (userUuid, contactPhone, orderData) => {
  try {
    if (!userUuid) {
      throw new Error('user UUID is required');
    }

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
          status: 'pending'
        }
      ])
      .select()
      .single();

    if (orderError) {
      console.error('Error creating order:', orderError);
      throw new Error(orderError.message || 'Failed to create order');
    }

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
const getOrdersByUserUuid = async (userUuid) => {
  try {
    // Validate input
    if (!userUuid) {
      console.error('❌ user_uuid is required');
      throw new Error('user_uuid is required');
    }

    console.log(`📋 Fetching orders for user ${userUuid}`);

    // Get all orders and filter by user_uuid in order_data JSONB
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching orders:', error);
      throw new Error(error.message || 'Failed to fetch orders');
    }

    // Filter by user_uuid stored in order_data JSONB
    const userOrders = (data || []).filter(order => {
      const orderData = order.order_data;
      return orderData && orderData.user_uuid === userUuid;
    });

    console.log(`✅ Found ${userOrders.length} orders for user ${userUuid}`);
    return userOrders;
  } catch (error) {
    console.error('Error in getOrdersByUserUuid:', error);
    throw error;
  }
};

/**
 * Get order by ID
 */
const getOrderById = async (orderId) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Error fetching order:', error);
      throw new Error(error.message || 'Failed to fetch order');
    }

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
 * Distinguishes between "Is X available?" (info question) vs "I want to order X" (order intent)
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

module.exports = {
  createProduct,
  getProductsByUserUuid,
  getProductById,
  updateProduct,
  deleteProduct,
  createOrder,
  getOrdersByUserUuid,
  getOrderById,
  updateOrderStatus,
  formatOrderSummary,
  isOrderIntent
};
