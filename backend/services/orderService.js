const supabase = require('../config/supabase');

/**
 * Create a product
 */
const createProduct = async (chatbotId, productData) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .insert([
        {
          chatbot_id: chatbotId,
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
 * Get products by chatbot ID
 */
const getProductsByChatbotId = async (chatbotId) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('chatbot_id', chatbotId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching products:', error);
      throw new Error(error.message || 'Failed to fetch products');
    }

    return data || [];
  } catch (error) {
    console.error('Error in getProductsByChatbotId:', error);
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
const createOrder = async (chatbotId, contactPhone, orderData) => {
  try {
    // Calculate total amount
    const totalAmount = orderData.items.reduce((sum, item) => {
      return sum + (parseFloat(item.price) * parseInt(item.quantity));
    }, 0);

    // Create order
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert([
        {
          chatbot_id: chatbotId,
          contact_phone: contactPhone,
          status: 'pending',
          total_amount: totalAmount,
          customer_name: orderData.customer?.name,
          customer_address: orderData.customer?.address,
          customer_phone: orderData.customer?.phone,
          metadata: orderData
        }
      ])
      .select()
      .single();

    if (orderError) {
      console.error('Error creating order:', orderError);
      throw new Error(orderError.message || 'Failed to create order');
    }

    // Create order items
    const orderItems = orderData.items.map(item => ({
      order_id: order.id,
      product_id: item.product_id,
      product_name: item.product_name,
      quantity: item.quantity,
      price: item.price
    }));

    const { error: itemsError } = await supabase
      .from('order_items')
      .insert(orderItems);

    if (itemsError) {
      console.error('Error creating order items:', itemsError);
      // Try to delete the order if items creation fails
      await supabase.from('orders').delete().eq('id', order.id);
      throw new Error(itemsError.message || 'Failed to create order items');
    }

    return order;
  } catch (error) {
    console.error('Error in createOrder:', error);
    throw error;
  }
};

/**
 * Get orders by chatbot ID
 */
const getOrdersByChatbotId = async (chatbotId) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        order_items (*)
      `)
      .eq('chatbot_id', chatbotId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching orders:', error);
      throw new Error(error.message || 'Failed to fetch orders');
    }

    return data || [];
  } catch (error) {
    console.error('Error in getOrdersByChatbotId:', error);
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
      .select(`
        *,
        order_items (*)
      `)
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
    const items = orderData.items || [];
    const customer = orderData.customer || {};

    const itemsText = items.map(item => 
      `- ${item.product_name} x${item.quantity} = Rs. ${(parseFloat(item.price) * parseInt(item.quantity)).toFixed(2)}`
    ).join('\n');

    const total = items.reduce((sum, item) => 
      sum + (parseFloat(item.price) * parseInt(item.quantity)), 0
    );

    return `👤 Name: ${customer.name || 'N/A'}
📞 Phone: ${customer.phone || 'N/A'}
📍 Address: ${customer.address || 'N/A'}

🛒 Items:
${itemsText}

💰 Total: Rs. ${total.toFixed(2)}`;
  } catch (error) {
    console.error('Error formatting order summary:', error);
    return 'Order summary unavailable';
  }
};

module.exports = {
  createProduct,
  getProductsByChatbotId,
  getProductById,
  updateProduct,
  deleteProduct,
  createOrder,
  getOrdersByChatbotId,
  getOrderById,
  updateOrderStatus,
  formatOrderSummary
};
