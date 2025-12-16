/**
 * Order Mutation Functions - Immutable Updates (Q10)
 */

/**
 * updateOrderStatus - Returns a NEW array with the updated order
 * DOES NOT modify the original orders array
 */
function updateOrderStatus(orders, orderId, newStatus) {
  if (!Array.isArray(orders)) {
    throw new Error('orders must be an array');
  }

  if (!orderId) {
    throw new Error('orderId must be provided');
  }

  const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
  if (!validStatuses.includes(newStatus)) {
    throw new Error(`Invalid status: ${newStatus}. Must be one of: ${validStatuses.join(', ')}`);
  }

  const orderExists = orders.some(order => order.id === orderId);
  if (!orderExists) {
    console.warn(`Order ${orderId} not found`);
    return [...orders];
  }

  // Create NEW array with updated order (IMMUTABLE)
  return orders.map(order => {
    if (order.id === orderId) {
      return {
        ...order,
        items: order.items ? [...order.items] : [],
        status: newStatus
      };
    }
    return order;
  });
}

/**
 * addOrderItem - Returns a NEW order with the item added
 */
function addOrderItem(order, item) {
  if (!order) {
    throw new Error('Order cannot be null or undefined');
  }

  if (!item || !item.productId) {
    throw new Error('Item must have a productId');
  }

  return {
    ...order,
    items: [...(order.items || []), { ...item }],
    totalPrice: (order.totalPrice || 0) + (item.quantity * item.price)
  };
}

/**
 * removeOrderItem - Returns a NEW order with the item removed
 */
function removeOrderItem(order, productId) {
  if (!order) {
    throw new Error('Order cannot be null or undefined');
  }

  const itemToRemove = (order.items || []).find(item => item.productId === productId);
  if (!itemToRemove) {
    console.warn(`Item ${productId} not found in order`);
    return { ...order, items: [...(order.items || [])] };
  }

  const priceReduction = itemToRemove.quantity * itemToRemove.price;

  return {
    ...order,
    items: order.items.filter(item => item.productId !== productId),
    totalPrice: (order.totalPrice || 0) - priceReduction
  };
}

// Demo function
function demoOrderMutation() {
  console.log('=== Order Mutation Demo (Q10) ===\n');
  console.log('Demonstrating IMMUTABILITY\n');

  const originalOrders = [
    {
      id: 'order-1',
      customerId: 'customer-123',
      items: [
        { productId: 'p1', productName: 'Coffee', quantity: 2, price: 100 }
      ],
      status: 'pending',
      totalPrice: 200,
      createdAt: new Date()
    },
    {
      id: 'order-2',
      customerId: 'customer-456',
      items: [
        { productId: 'p2', productName: 'Tea', quantity: 1, price: 50 }
      ],
      status: 'pending',
      totalPrice: 50,
      createdAt: new Date()
    }
  ];

  console.log('Original Orders:');
  originalOrders.forEach(o => console.log(`  ${o.id}: status = ${o.status}`));

  const updatedOrders = updateOrderStatus(originalOrders, 'order-1', 'confirmed');

  console.log('\nAfter updateOrderStatus(orders, "order-1", "confirmed"):');
  console.log('Original array:');
  originalOrders.forEach(o => console.log(`  ${o.id}: status = ${o.status} (UNCHANGED!)`));
  console.log('New array:');
  updatedOrders.forEach(o => console.log(`  ${o.id}: status = ${o.status}`));

  console.log('\nImmutability Check:');
  console.log(`  Same array?: ${originalOrders === updatedOrders ? 'YES' : 'NO (different arrays)'}`);

  console.log('\n=== End Order Mutation Demo ===');
}

module.exports = {
  updateOrderStatus,
  addOrderItem,
  removeOrderItem,
  demoOrderMutation
};
