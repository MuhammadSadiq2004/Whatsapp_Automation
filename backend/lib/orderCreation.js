/**
 * Order Creation with Tests (Q21)
 */

/**
 * createOrder - Creates a new order with validation
 * 
 * Preconditions:
 * 1. customerId must not be empty
 * 2. items array must have at least one item
 * 3. Each item must have positive quantity
 * 4. Each item must have non-negative price
 */
function createOrder(orderData) {
  console.log('[createOrder] Creating order...');
  
  // Precondition 1: Validate customerId
  if (!orderData.customerId || orderData.customerId.trim().length === 0) {
    throw new Error('customerId is required');
  }

  // Precondition 2: Validate items array
  if (!orderData.items || !Array.isArray(orderData.items) || orderData.items.length === 0) {
    throw new Error('At least one item is required');
  }

  // Precondition 3 & 4: Validate each item
  for (let i = 0; i < orderData.items.length; i++) {
    const item = orderData.items[i];
    
    if (!item.productId || item.productId.trim().length === 0) {
      throw new Error(`Item ${i + 1}: productId is required`);
    }
    
    if (!item.productName || item.productName.trim().length === 0) {
      throw new Error(`Item ${i + 1}: productName is required`);
    }
    
    if (typeof item.quantity !== 'number' || item.quantity <= 0) {
      throw new Error(`Item ${i + 1}: quantity must be a positive number`);
    }
    
    if (!Number.isInteger(item.quantity)) {
      throw new Error(`Item ${i + 1}: quantity must be an integer`);
    }
    
    if (typeof item.unitPrice !== 'number' || item.unitPrice < 0) {
      throw new Error(`Item ${i + 1}: unitPrice cannot be negative`);
    }
  }

  // Calculate total price
  const totalPrice = orderData.items.reduce(
    (sum, item) => sum + (item.quantity * item.unitPrice),
    0
  );

  // Create order object
  const order = {
    id: `order-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    customerId: orderData.customerId.trim(),
    items: orderData.items.map(item => ({
      productId: item.productId.trim(),
      productName: item.productName.trim(),
      quantity: item.quantity,
      unitPrice: item.unitPrice
    })),
    notes: orderData.notes ? orderData.notes.trim() : null,
    totalPrice,
    status: 'pending',
    createdAt: new Date()
  };

  console.log(`[createOrder] Order created: ${order.id}, total: ${order.totalPrice}`);
  return order;
}

/**
 * calculateOrderTotal - Helper to calculate total
 */
function calculateOrderTotal(items) {
  return items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
}

/**
 * Run order creation tests (Q21)
 */
function runOrderTests() {
  console.log('=== Order Creation Tests (Q21) ===\n');
  
  let passed = 0;
  let failed = 0;
  
  // Test 1: Valid order
  console.log('Test 1: Valid order');
  try {
    const order = createOrder({
      customerId: 'customer-123',
      items: [
        { productId: 'p1', productName: 'Coffee', quantity: 2, unitPrice: 100 },
        { productId: 'p2', productName: 'Tea', quantity: 3, unitPrice: 50 }
      ]
    });
    
    if (order.totalPrice === 350 && order.status === 'pending') {
      console.log(`✅ PASS: total ${order.totalPrice}`);
      passed++;
    } else {
      console.log('❌ FAIL');
      failed++;
    }
  } catch (e) {
    console.log(`❌ FAIL: ${e.message}`);
    failed++;
  }
  
  // Test 2: Empty customerId
  console.log('\nTest 2: Empty customerId (should fail)');
  try {
    createOrder({
      customerId: '',
      items: [{ productId: 'p1', productName: 'Coffee', quantity: 1, unitPrice: 100 }]
    });
    console.log('❌ FAIL: Should have thrown');
    failed++;
  } catch (e) {
    console.log(`✅ PASS: ${e.message}`);
    passed++;
  }
  
  // Test 3: Empty items
  console.log('\nTest 3: Empty items (should fail)');
  try {
    createOrder({ customerId: 'c1', items: [] });
    console.log('❌ FAIL: Should have thrown');
    failed++;
  } catch (e) {
    console.log(`✅ PASS: ${e.message}`);
    passed++;
  }
  
  // Test 4: Zero quantity
  console.log('\nTest 4: Zero quantity (should fail)');
  try {
    createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: 'Coffee', quantity: 0, unitPrice: 100 }]
    });
    console.log('❌ FAIL: Should have thrown');
    failed++;
  } catch (e) {
    console.log(`✅ PASS: ${e.message}`);
    passed++;
  }
  
  // Test 5: Negative price
  console.log('\nTest 5: Negative price (should fail)');
  try {
    createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: 'Coffee', quantity: 1, unitPrice: -100 }]
    });
    console.log('❌ FAIL: Should have thrown');
    failed++;
  } catch (e) {
    console.log(`✅ PASS: ${e.message}`);
    passed++;
  }
  
  // Test 6: Non-integer quantity
  console.log('\nTest 6: Non-integer quantity (should fail)');
  try {
    createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: 'Coffee', quantity: 1.5, unitPrice: 100 }]
    });
    console.log('❌ FAIL: Should have thrown');
    failed++;
  } catch (e) {
    console.log(`✅ PASS: ${e.message}`);
    passed++;
  }
  
  // Test 7: Zero price (valid - free items)
  console.log('\nTest 7: Zero price (should pass - free items)');
  try {
    const order = createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: 'Free Sample', quantity: 1, unitPrice: 0 }]
    });
    if (order.totalPrice === 0) {
      console.log(`✅ PASS: total ${order.totalPrice}`);
      passed++;
    } else {
      console.log('❌ FAIL');
      failed++;
    }
  } catch (e) {
    console.log(`❌ FAIL: ${e.message}`);
    failed++;
  }
  
  console.log(`\n${'='.repeat(50)}`);
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log('='.repeat(50));
}

module.exports = {
  createOrder,
  calculateOrderTotal,
  runOrderTests
};
