const supabase = require('../config/supabase');
const webhookService = require('./webhookService');
const { cleanCategory, MAX_NAME } = require('./categoryService');
const shopifyOrders = require('./shopifyOrderService');

/**
 * Create a product
 */
const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

/**
 * Check and clean product fields from the dashboard. With partial=true only
 * the fields present are checked (for edits). Accepts `stock` or `stock_quantity`.
 */
const cleanProductInput = (input = {}, { partial = false } = {}) => {
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(input, k);

  if (!partial || has('name')) {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name) throw badRequest('Product name is required');
    if (name.length > 200) throw badRequest('Product name is too long (200 characters at most)');
    out.name = name;
  }
  if (!partial || has('price')) {
    const price = Number(input.price);
    if (input.price === '' || input.price === null || !Number.isFinite(price) || price < 0) throw badRequest('Price must be a number, 0 or more');
    if (price > 99999999) throw badRequest('Price is too large');
    out.price = Math.round(price * 100) / 100;
  }
  if (has('description')) {
    const d = input.description == null ? '' : String(input.description).trim();
    if (d.length > 2000) throw badRequest('Description is too long (2000 characters at most)');
    out.description = d || null;
  }
  const stockValue = has('stock_quantity') ? input.stock_quantity : has('stock') ? input.stock : undefined;
  if (stockValue !== undefined) {
    const stock = Number(stockValue === '' || stockValue === null ? 0 : stockValue);
    if (!Number.isInteger(stock) || stock < 0) throw badRequest('Stock must be a whole number, 0 or more');
    out.stock_quantity = stock;
  } else if (!partial) {
    out.stock_quantity = 0;
  }
  if (has('image_url')) {
    const url = input.image_url == null ? '' : String(input.image_url).trim();
    if (url && !/^https?:\/\/\S+$/i.test(url)) throw badRequest('Image link must start with http:// or https://');
    out.image_url = url || null;
  }
  if (has('currency')) {
    const c = input.currency == null ? '' : String(input.currency).trim();
    if (c.length > 8) throw badRequest('Currency is too long');
    out.currency = c || null;
  }
  if (has('category')) {
    const c = input.category == null ? '' : String(input.category).trim();
    if (c.length > MAX_NAME) throw badRequest(`Category names can be ${MAX_NAME} characters at most`);
    out.category = cleanCategory(c) || null;
  }
  return out;
};

const createProduct = async (userUuid, productData) => {
  const { currency, category, ...fields } = cleanProductInput(productData);
  const metadata = productData.metadata && typeof productData.metadata === 'object' ? { ...productData.metadata } : {};
  if (currency) metadata.currency = currency;
  if (category) metadata.category = category;

  const { data, error } = await supabase
    .from('products')
    .insert([{ user_uuid: userUuid, ...fields, metadata }])
    .select()
    .single();

  if (error) throw new Error(error.message || 'Failed to create product');
  return data;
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

    // Supabase returns 1,000 rows at most, so longer lists are read in pages
    const products = [];
    let error = null;
    for (let more = true; more;) {
      const page = await supabase
        .from('products')
        .select('*')
        .eq('user_uuid', userUuid)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(products.length, products.length + 999);
      error = page.error;
      products.push(...(page.data || []));
      more = page.data?.length === 1000;
    }

    if (error) {
      console.error('Error fetching products:', error);
      // Return empty array instead of throwing for 'column not found'
      if (error.code === '42703') {
        console.log('user_uuid column not found, returning empty array');
        return [];
      }
      throw new Error(error.message || 'Failed to fetch products');
    }

    return products;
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

/** Shopify's products are changed in Shopify: anything set here would be overwritten by the next sync. */
const refuseIfFromShopify = async (userUuid, productId, advice) => {
  const { data } = await supabase.from('products').select('*').eq('id', productId).eq('user_uuid', userUuid).maybeSingle();
  if (data?.shopify_variant_id) throw Object.assign(new Error(`This product comes from Shopify. ${advice}`), { status: 409 });
};

/**
 * Update one of this account's products. Returns null if it isn't theirs.
 */
const updateProduct = async (userUuid, productId, updates) => {
  if (Object.keys(updates || {}).some((key) => key !== 'category')) await refuseIfFromShopify(userUuid, productId, 'Change it there; only its category is set here.');
  const { currency, category, ...fields } = cleanProductInput(updates, { partial: true });

  if (currency !== undefined || category !== undefined) {
    const { data: current, error: readError } = await supabase
      .from('products')
      .select('metadata')
      .eq('id', productId)
      .eq('user_uuid', userUuid)
      .maybeSingle();
    if (readError && readError.code !== '22P02') throw new Error(readError.message || 'Failed to load product');
    if (!current) return null;
    const metadata = { ...(current.metadata || {}) };
    for (const [key, value] of Object.entries({ currency, category })) {
      if (value) metadata[key] = value;
      else if (value === null) delete metadata[key];
    }
    fields.metadata = metadata;
  }
  if (!Object.keys(fields).length) throw badRequest('Nothing to change');

  const { data, error } = await supabase
    .from('products')
    .update(fields)
    .eq('id', productId)
    .eq('user_uuid', userUuid)
    .select();

  if (error && error.code !== '22P02') throw new Error(error.message || 'Failed to update product');
  return data?.[0] || null;
};

/**
 * Delete one of this account's products. Past orders keep their own copy of
 * the items, so they are unaffected. Returns false if it isn't theirs.
 */
const deleteProduct = async (userUuid, productId) => {
  await refuseIfFromShopify(userUuid, productId, 'Delete it there and it goes away here too.');
  const { data, error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('user_uuid', userUuid)
    .select('id');

  if (error && error.code !== '22P02') throw new Error(error.message || 'Failed to delete product');
  return !!data?.length;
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
 * One of this account's orders, or null if there is no such order.
 */
const getOrderById = async (orderId, userUuid) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('user_uuid', userUuid)
      .single();

    if (error) {
      // No such row, or an id that is not a valid UUID
      if (error.code === 'PGRST116' || error.code === '22P02') {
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
 * Allowed order statuses (kept in step with the CHECK constraint in
 * migrations/013_delivery_payments_reminders.sql and the dashboard's Order type)
 */
const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled'];

/**
 * Add `by` (negative to take) to a product's stock. The update only goes through
 * if the number is still the one just read, so two orders can't take the same item.
 * Returns { ok, left }; with `force`, taking more than there is stops at 0.
 */
const moveStock = async (userUuid, productId, by, { force = false } = {}) => {
  for (let attempt = 0; attempt < 8; attempt++) {
    const { data: product, error } = await supabase
      .from('products').select('*').eq('id', productId).eq('user_uuid', userUuid).maybeSingle();
    if (error) throw new Error(error.message || 'Failed to read stock');
    if (!product) return { ok: false, left: 0 }; // deleted since
    const left = product.stock_quantity;
    if (product.always_in_stock) return { ok: true, left };
    if (left + by < 0 && !force) return { ok: false, left };
    const { data: changed, error: updateError } = await supabase
      .from('products').update({ stock_quantity: Math.max(0, left + by) })
      .eq('id', productId).eq('user_uuid', userUuid).eq('stock_quantity', left).select('id');
    if (updateError) throw new Error(updateError.message || 'Failed to update stock');
    if (changed.length) return { ok: true, left: Math.max(0, left + by) };
  }
  throw new Error('Stock is changing too fast, try again');
};

/** Put items back in stock. Never throws: the order itself is already dealt with. */
const returnStock = async (userUuid, items) => {
  for (const item of items) {
    await moveStock(userUuid, item.product_id, item.quantity)
      .catch((error) => console.error(`❌ Could not put ${item.quantity} x ${item.name} back in stock:`, error.message));
  }
};

/** Take every item of an order, or none. Returns null, or { name, left } of the item there isn't enough of. */
const takeStock = async (userUuid, items) => {
  const taken = [];
  try {
    for (const item of items) {
      const { ok, left } = await moveStock(userUuid, item.product_id, -item.quantity);
      if (!ok) {
        await returnStock(userUuid, taken);
        return { name: item.name, left };
      }
      taken.push(item);
    }
    return null;
  } catch (error) {
    await returnStock(userUuid, taken);
    throw error;
  }
};

/**
 * Update order status. Only touches the order if it belongs to `userUuid`;
 * returns null when no such order exists for that account. Cancelling an order
 * that took stock puts it back; un-cancelling takes it again.
 * `delivery`: { courier, tracking_number } to save with it, if given.
 */
const updateOrderStatus = async (orderId, status, userUuid, delivery = {}) => {
  try {
    if (!userUuid) {
      throw new Error('user UUID is required');
    }

    const current = await getOrderById(orderId, userUuid);
    if (!current) return null;
    const keepsStock = status !== 'cancelled';
    if (current.status === 'cancelled' && keepsStock && ['cancelling', 'cancelled'].includes(current.shopify_status)) {
      throw Object.assign(new Error("This order is cancelled in Shopify too, which can't be undone. Create a new order there."), { status: 409 });
    }
    // stock_taken is only on items of orders placed while stock was tracked
    const moving = (Array.isArray(current.items) ? current.items : []).filter((i) => i.stock_taken === !keepsStock);

    const { data, error } = await supabase
      .from('orders')
      .update({
        status,
        ...delivery,
        updated_at: new Date().toISOString(),
        ...(moving.length ? { items: current.items.map((i) => (moving.includes(i) ? { ...i, stock_taken: keepsStock } : i)) } : {})
      })
      .eq('id', orderId)
      .eq('user_uuid', userUuid)
      // If someone changed it a moment ago, don't move the stock twice
      .eq('status', current.status)
      .select()
      .maybeSingle();

    if (error) {
      // An id that is not a valid UUID can't match any order
      if (error.code === '22P02') {
        return null;
      }
      if (['23514', '42703', 'PGRST204'].includes(error.code)) {
        throw Object.assign(new Error('Out for delivery needs a database update first: run backend/migrations/013_delivery_payments_reminders.sql'), { status: 503 });
      }
      console.error('Error updating order status:', error);
      throw new Error(error.message || 'Failed to update order status');
    }

    if (!data) throw Object.assign(new Error('This order was just changed somewhere else. Refresh and try again.'), { status: 409 });
    if (keepsStock) {
      for (const i of moving) {
        await moveStock(userUuid, i.product_id, -i.quantity, { force: true })
          .catch((e) => console.error(`❌ Could not take ${i.quantity} x ${i.name} from stock:`, e.message));
      }
    } else {
      await returnStock(userUuid, moving);
    }
    webhookService.emit(userUuid, 'order.status_changed', data);
    if (!keepsStock) shopifyOrders.cancelled(data).catch((e) => console.error('❌ Order not cancelled in Shopify:', e.message));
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
    return `📦 Order Details:\n${orderData.description}\n\n📊 Quantity: ${orderData.quantity}\n💰 Total: Rs. ${Number(orderData.total_price || 0).toFixed(2)}`;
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
  ORDER_STATUSES,
  takeStock,
  returnStock,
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
