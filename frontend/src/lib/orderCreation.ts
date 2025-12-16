/**
 * Order Creation with Tests
 * Q21: createOrder function with comprehensive tests
 */

export interface OrderItem {
  productId: string
  productName: string
  quantity: number
  unitPrice: number
}

export interface OrderData {
  customerId: string
  items: OrderItem[]
  notes?: string
}

export interface Order extends OrderData {
  id: string
  totalPrice: number
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled'
  createdAt: Date
}

/**
 * createOrder - Creates a new order with validation
 * 
 * Preconditions:
 * 1. customerId must not be empty
 * 2. items array must have at least one item
 * 3. Each item must have positive quantity
 * 4. Each item must have non-negative price
 * 
 * Postconditions:
 * 1. Returns order with unique ID
 * 2. totalPrice is correctly calculated
 * 3. status is 'pending'
 * 4. createdAt is set to current time
 */
export function createOrder(orderData: OrderData): Order {
  console.log('[createOrder] Creating order...')
  
  // Precondition 1: Validate customerId
  if (!orderData.customerId || orderData.customerId.trim().length === 0) {
    throw new Error('customerId is required')
  }

  // Precondition 2: Validate items array
  if (!orderData.items || !Array.isArray(orderData.items) || orderData.items.length === 0) {
    throw new Error('At least one item is required')
  }

  // Precondition 3 & 4: Validate each item
  for (let i = 0; i < orderData.items.length; i++) {
    const item = orderData.items[i]
    
    if (!item.productId || item.productId.trim().length === 0) {
      throw new Error(`Item ${i + 1}: productId is required`)
    }
    
    if (!item.productName || item.productName.trim().length === 0) {
      throw new Error(`Item ${i + 1}: productName is required`)
    }
    
    if (typeof item.quantity !== 'number' || item.quantity <= 0) {
      throw new Error(`Item ${i + 1}: quantity must be a positive number`)
    }
    
    if (!Number.isInteger(item.quantity)) {
      throw new Error(`Item ${i + 1}: quantity must be an integer`)
    }
    
    if (typeof item.unitPrice !== 'number' || item.unitPrice < 0) {
      throw new Error(`Item ${i + 1}: unitPrice cannot be negative`)
    }
  }

  // Calculate total price
  const totalPrice = orderData.items.reduce(
    (sum, item) => sum + (item.quantity * item.unitPrice),
    0
  )

  // Create order object
  const order: Order = {
    id: `order-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    customerId: orderData.customerId.trim(),
    items: orderData.items.map(item => ({
      productId: item.productId.trim(),
      productName: item.productName.trim(),
      quantity: item.quantity,
      unitPrice: item.unitPrice
    })),
    notes: orderData.notes?.trim(),
    totalPrice,
    status: 'pending',
    createdAt: new Date()
  }

  // Postcondition checks
  if (!order.id) {
    throw new Error('Postcondition failed: order ID not generated')
  }
  
  if (order.status !== 'pending') {
    throw new Error('Postcondition failed: status should be pending')
  }

  console.log(`[createOrder] Order created: ${order.id}, total: ${order.totalPrice}`)
  return order
}

/**
 * calculateOrderTotal - Helper to calculate total
 */
export function calculateOrderTotal(items: OrderItem[]): number {
  return items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0)
}

/**
 * Run order creation tests (Q21)
 */
export function runOrderTests(): void {
  console.log('=== Order Creation Tests (Q21) ===\n')
  
  let passed = 0
  let failed = 0
  
  // Test 1: Valid order
  console.log('Test 1: Valid order with multiple items')
  try {
    const order = createOrder({
      customerId: 'customer-123',
      items: [
        { productId: 'p1', productName: 'Coffee', quantity: 2, unitPrice: 100 },
        { productId: 'p2', productName: 'Tea', quantity: 3, unitPrice: 50 }
      ],
      notes: 'Please deliver by 5pm'
    })
    
    const expectedTotal = (2 * 100) + (3 * 50) // 350
    if (order.totalPrice === expectedTotal && order.status === 'pending') {
      console.log(`✅ PASS: Order created with total ${order.totalPrice}`)
      passed++
    } else {
      console.log(`❌ FAIL: Unexpected values (total: ${order.totalPrice}, status: ${order.status})`)
      failed++
    }
  } catch (e) {
    console.log(`❌ FAIL: Unexpected error - ${(e as Error).message}`)
    failed++
  }
  
  // Test 2: Empty customerId
  console.log('\nTest 2: Empty customerId (should fail)')
  try {
    createOrder({
      customerId: '',
      items: [{ productId: 'p1', productName: 'Coffee', quantity: 1, unitPrice: 100 }]
    })
    console.log('❌ FAIL: Should have thrown error')
    failed++
  } catch (e) {
    console.log(`✅ PASS: Correctly rejected - ${(e as Error).message}`)
    passed++
  }
  
  // Test 3: Empty items array
  console.log('\nTest 3: Empty items array (should fail)')
  try {
    createOrder({
      customerId: 'c1',
      items: []
    })
    console.log('❌ FAIL: Should have thrown error')
    failed++
  } catch (e) {
    console.log(`✅ PASS: Correctly rejected - ${(e as Error).message}`)
    passed++
  }
  
  // Test 4: Zero quantity
  console.log('\nTest 4: Zero quantity (should fail)')
  try {
    createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: 'Coffee', quantity: 0, unitPrice: 100 }]
    })
    console.log('❌ FAIL: Should have thrown error')
    failed++
  } catch (e) {
    console.log(`✅ PASS: Correctly rejected - ${(e as Error).message}`)
    passed++
  }
  
  // Test 5: Negative quantity
  console.log('\nTest 5: Negative quantity (should fail)')
  try {
    createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: 'Coffee', quantity: -1, unitPrice: 100 }]
    })
    console.log('❌ FAIL: Should have thrown error')
    failed++
  } catch (e) {
    console.log(`✅ PASS: Correctly rejected - ${(e as Error).message}`)
    passed++
  }
  
  // Test 6: Negative price
  console.log('\nTest 6: Negative price (should fail)')
  try {
    createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: 'Coffee', quantity: 1, unitPrice: -100 }]
    })
    console.log('❌ FAIL: Should have thrown error')
    failed++
  } catch (e) {
    console.log(`✅ PASS: Correctly rejected - ${(e as Error).message}`)
    passed++
  }
  
  // Test 7: Non-integer quantity
  console.log('\nTest 7: Non-integer quantity (should fail)')
  try {
    createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: 'Coffee', quantity: 1.5, unitPrice: 100 }]
    })
    console.log('❌ FAIL: Should have thrown error')
    failed++
  } catch (e) {
    console.log(`✅ PASS: Correctly rejected - ${(e as Error).message}`)
    passed++
  }
  
  // Test 8: Missing productName
  console.log('\nTest 8: Missing productName (should fail)')
  try {
    createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: '', quantity: 1, unitPrice: 100 }]
    })
    console.log('❌ FAIL: Should have thrown error')
    failed++
  } catch (e) {
    console.log(`✅ PASS: Correctly rejected - ${(e as Error).message}`)
    passed++
  }
  
  // Test 9: Zero price (valid - free items allowed)
  console.log('\nTest 9: Zero price (should pass - free items)')
  try {
    const order = createOrder({
      customerId: 'c1',
      items: [{ productId: 'p1', productName: 'Free Sample', quantity: 1, unitPrice: 0 }]
    })
    if (order.totalPrice === 0) {
      console.log(`✅ PASS: Order created with total ${order.totalPrice}`)
      passed++
    } else {
      console.log(`❌ FAIL: Unexpected total ${order.totalPrice}`)
      failed++
    }
  } catch (e) {
    console.log(`❌ FAIL: Unexpected error - ${(e as Error).message}`)
    failed++
  }
  
  // Test 10: Large order
  console.log('\nTest 10: Large order with many items')
  try {
    const items: OrderItem[] = []
    for (let i = 0; i < 50; i++) {
      items.push({
        productId: `p${i}`,
        productName: `Product ${i}`,
        quantity: i + 1,
        unitPrice: 10
      })
    }
    
    const order = createOrder({
      customerId: 'bulk-customer',
      items
    })
    
    // Sum of 1+2+3+...+50 = 1275, * 10 = 12750
    const expectedTotal = (50 * 51 / 2) * 10
    if (order.totalPrice === expectedTotal && order.items.length === 50) {
      console.log(`✅ PASS: Large order created with ${order.items.length} items, total ${order.totalPrice}`)
      passed++
    } else {
      console.log(`❌ FAIL: Unexpected values`)
      failed++
    }
  } catch (e) {
    console.log(`❌ FAIL: Unexpected error - ${(e as Error).message}`)
    failed++
  }
  
  // Summary
  console.log('\n' + '='.repeat(50))
  console.log(`Results: ${passed} passed, ${failed} failed`)
  console.log(`Success Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`)
  console.log('='.repeat(50))
}

// Demo function
export function demoOrderCreation(): void {
  runOrderTests()
}
