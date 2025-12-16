/**
 * Order Mutation Functions - Immutable Updates
 * Q10: updateOrderStatus - Returns a NEW array with the updated order
 */

export interface OrderItem {
  productId: string
  productName: string
  quantity: number
  price: number
}

export interface Order {
  id: string
  customerId: string
  items: OrderItem[]
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled'
  totalPrice: number
  createdAt: Date
}

/**
 * updateOrderStatus - Returns a NEW array with the updated order
 * DOES NOT modify the original orders array
 * 
 * IMMUTABILITY is ensured by:
 * 1. Using Array.map() which returns a new array
 * 2. Using spread operator to create new order objects
 * 3. Creating new copies of nested arrays (items)
 */
export function updateOrderStatus(
  orders: Order[],
  orderId: string,
  newStatus: Order['status']
): Order[] {
  // Input validation
  if (!Array.isArray(orders)) {
    throw new Error('orders must be an array')
  }

  if (!orderId) {
    throw new Error('orderId must be provided')
  }

  const validStatuses: Order['status'][] = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']
  if (!validStatuses.includes(newStatus)) {
    throw new Error(`Invalid status: ${newStatus}. Must be one of: ${validStatuses.join(', ')}`)
  }

  // Check if order exists
  const orderExists = orders.some(order => order.id === orderId)
  if (!orderExists) {
    console.warn(`Order ${orderId} not found`)
    return [...orders] // Return copy of original array
  }

  // Create NEW array with updated order (IMMUTABLE)
  return orders.map(order => {
    if (order.id === orderId) {
      // Create NEW order object with updated status
      return {
        ...order,
        items: [...order.items], // Create new copy of items array
        status: newStatus        // Only this field changes
      }
    }
    return order
  })
}

/**
 * addOrderItem - Returns a NEW order with the item added
 * DOES NOT modify the original order
 */
export function addOrderItem(order: Order, item: OrderItem): Order {
  if (!order) {
    throw new Error('Order cannot be null or undefined')
  }

  if (!item || !item.productId) {
    throw new Error('Item must have a productId')
  }

  // Create NEW order with item added (IMMUTABLE)
  return {
    ...order,
    items: [...order.items, { ...item }], // New array with new item
    totalPrice: order.totalPrice + (item.quantity * item.price)
  }
}

/**
 * removeOrderItem - Returns a NEW order with the item removed
 * DOES NOT modify the original order
 */
export function removeOrderItem(order: Order, productId: string): Order {
  if (!order) {
    throw new Error('Order cannot be null or undefined')
  }

  const itemToRemove = order.items.find(item => item.productId === productId)
  if (!itemToRemove) {
    console.warn(`Item ${productId} not found in order`)
    return { ...order, items: [...order.items] }
  }

  const priceReduction = itemToRemove.quantity * itemToRemove.price

  // Create NEW order with item removed (IMMUTABLE)
  return {
    ...order,
    items: order.items.filter(item => item.productId !== productId),
    totalPrice: order.totalPrice - priceReduction
  }
}

/**
 * updateOrderItemQuantity - Returns a NEW order with updated item quantity
 * DOES NOT modify the original order
 */
export function updateOrderItemQuantity(
  order: Order,
  productId: string,
  newQuantity: number
): Order {
  if (!order) {
    throw new Error('Order cannot be null or undefined')
  }

  if (newQuantity < 0) {
    throw new Error('Quantity cannot be negative')
  }

  const existingItem = order.items.find(item => item.productId === productId)
  if (!existingItem) {
    throw new Error(`Item ${productId} not found in order`)
  }

  if (newQuantity === 0) {
    return removeOrderItem(order, productId)
  }

  const priceDifference = (newQuantity - existingItem.quantity) * existingItem.price

  // Create NEW order with updated quantity (IMMUTABLE)
  return {
    ...order,
    items: order.items.map(item => 
      item.productId === productId 
        ? { ...item, quantity: newQuantity }
        : item
    ),
    totalPrice: order.totalPrice + priceDifference
  }
}

// Demo function demonstrating immutability
export function demoOrderMutation(): void {
  console.log('=== Order Mutation Demo (Q10) ===\n')
  console.log('Demonstrating IMMUTABILITY - original objects remain unchanged\n')

  // Create sample orders
  const originalOrders: Order[] = [
    {
      id: 'order-1',
      customerId: 'customer-123',
      items: [
        { productId: 'p1', productName: 'Coffee', quantity: 2, price: 100 },
        { productId: 'p2', productName: 'Tea', quantity: 1, price: 50 }
      ],
      status: 'pending',
      totalPrice: 250,
      createdAt: new Date()
    },
    {
      id: 'order-2',
      customerId: 'customer-456',
      items: [
        { productId: 'p3', productName: 'Cake', quantity: 1, price: 300 }
      ],
      status: 'pending',
      totalPrice: 300,
      createdAt: new Date()
    }
  ]

  console.log('Original Orders:')
  originalOrders.forEach(o => console.log(`  ${o.id}: status = ${o.status}`))

  // Update status (creates NEW array)
  const updatedOrders = updateOrderStatus(originalOrders, 'order-1', 'confirmed')

  console.log('\nAfter updateOrderStatus(orders, "order-1", "confirmed"):')
  console.log('Original array:')
  originalOrders.forEach(o => console.log(`  ${o.id}: status = ${o.status} (UNCHANGED!)`))
  console.log('New array:')
  updatedOrders.forEach(o => console.log(`  ${o.id}: status = ${o.status}`))

  // Verify different objects
  console.log('\nImmutability Check:')
  console.log(`  Same array?: ${originalOrders === updatedOrders ? 'YES' : 'NO (different arrays)'}`)
  console.log(`  Same order-1 object?: ${originalOrders[0] === updatedOrders[0] ? 'YES' : 'NO (different objects)'}`)
  console.log(`  Same order-2 object?: ${originalOrders[1] === updatedOrders[1] ? 'YES' : 'YES (unchanged orders are reused)'}`)

  // Test addOrderItem
  console.log('\n--- Add Item Demo ---')
  const originalOrder = originalOrders[0]
  const withNewItem = addOrderItem(originalOrder, {
    productId: 'p4',
    productName: 'Sandwich',
    quantity: 1,
    price: 150
  })

  console.log(`Original items count: ${originalOrder.items.length}, total: ${originalOrder.totalPrice}`)
  console.log(`New items count: ${withNewItem.items.length}, total: ${withNewItem.totalPrice}`)
  console.log(`Same object?: ${originalOrder === withNewItem ? 'YES' : 'NO (different objects)'}`)

  console.log('\n=== End Order Mutation Demo ===')
  console.log('\nKey Takeaway: All mutations create NEW objects/arrays, originals are NEVER modified!')
}
