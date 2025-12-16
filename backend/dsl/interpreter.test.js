/**
 * Tests for WhatsApp Intent DSL Interpreter
 * 
 * Run with: node backend/dsl/interpreter.test.js
 */

const { 
  parseAndInterpret, 
  interpretMessage, 
  ActionType 
} = require('./interpreter');
const { 
  createOrderIntent, 
  createCancelIntent, 
  createTrackIntent,
  createHelpIntent,
  createGreetingIntent,
  createThanksIntent,
  createGenericQuestionIntent,
  createUnknownIntent
} = require('./ast');

// Simple test framework
let passed = 0;
let failed = 0;

const test = (name, fn) => {
  (async () => {
    try {
      await fn();
      console.log(`✅ ${name}`);
      passed++;
    } catch (error) {
      console.log(`❌ ${name}`);
      console.log(`   Error: ${error.message}`);
      failed++;
    }
  })();
};

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
};

const assertEqual = (actual, expected, message) => {
  if (actual !== expected) {
    throw new Error(message || `Expected ${expected}, got ${actual}`);
  }
};

// ==================== TESTS ====================

console.log('\n🧪 Interpreter Tests\n');

// Mock order service for testing
const mockOrderService = {
  createOrder: async (userId, phone, data) => ({
    id: 12345,
    user_uuid: userId,
    contact: phone,
    quantity: data.quantity,
    description: data.description,
    status: 'pending',
    created_at: new Date().toISOString()
  }),
  getOrderById: async (orderId) => {
    if (orderId === 999) return null; // Simulate not found
    return {
      id: orderId,
      quantity: 2,
      description: '2 x coffee',
      status: 'pending',
      created_at: new Date().toISOString()
    };
  },
  updateOrderStatus: async (orderId, status) => ({
    id: orderId,
    status: status
  })
};

const context = {
  userId: 'test@example.com',
  phoneNumber: '+1234567890',
  services: { orderService: mockOrderService }
};

const contextNoService = {
  userId: 'test@example.com',
  phoneNumber: '+1234567890'
};

// ==================== ORDER INTERPRETATION ====================

console.log('--- Order Interpretation ---');

test('interprets OrderIntent with service', async () => {
  const ast = createOrderIntent(3, 'coffee');
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.CREATE_ORDER);
  assertEqual(result.success, true);
  assertEqual(result.needsGemini, false);
  assertEqual(result.data.quantity, 3);
  assertEqual(result.data.item, 'coffee');
  assert(result.data.orderId, 'Should have orderId');
  assert(result.replySuggestion.includes('Order'), 'Should have order confirmation');
});

test('interprets OrderIntent without service', async () => {
  const ast = createOrderIntent(2, 'pizza');
  const result = await interpretMessage(ast, contextNoService);
  
  assertEqual(result.action, ActionType.CREATE_ORDER);
  assertEqual(result.success, true);
  assertEqual(result.data.quantity, 2);
  assertEqual(result.data.item, 'pizza');
  assert(result.replySuggestion.includes('Order received'), 'Should acknowledge order');
});

// ==================== CANCEL INTERPRETATION ====================

console.log('--- Cancel Interpretation ---');

test('interprets CancelIntent with service', async () => {
  const ast = createCancelIntent(123);
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.CANCEL_ORDER);
  assertEqual(result.success, true);
  assertEqual(result.needsGemini, false);
  assertEqual(result.data.orderId, 123);
  assert(result.replySuggestion.includes('cancelled'), 'Should confirm cancellation');
});

test('interprets CancelIntent for non-existent order', async () => {
  const ast = createCancelIntent(999);
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.CANCEL_ORDER);
  assertEqual(result.success, false);
  assert(result.replySuggestion.includes('not found'), 'Should mention not found');
});

test('interprets CancelIntent without service', async () => {
  const ast = createCancelIntent(456);
  const result = await interpretMessage(ast, contextNoService);
  
  assertEqual(result.action, ActionType.CANCEL_ORDER);
  assertEqual(result.data.orderId, 456);
});

// ==================== TRACK INTERPRETATION ====================

console.log('--- Track Interpretation ---');

test('interprets TrackIntent with service', async () => {
  const ast = createTrackIntent(123);
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.TRACK_ORDER);
  assertEqual(result.success, true);
  assertEqual(result.needsGemini, false);
  assertEqual(result.data.orderId, 123);
  assert(result.replySuggestion.includes('Order #123'), 'Should show order number');
  assert(result.replySuggestion.includes('Status'), 'Should show status');
});

test('interprets TrackIntent for non-existent order', async () => {
  const ast = createTrackIntent(999);
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.TRACK_ORDER);
  assertEqual(result.success, false);
  assert(result.replySuggestion.includes('not found'), 'Should mention not found');
});

// ==================== HELP INTERPRETATION ====================

console.log('--- Help Interpretation ---');

test('interprets HelpIntent', async () => {
  const ast = createHelpIntent();
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.SHOW_HELP);
  assertEqual(result.success, true);
  assertEqual(result.needsGemini, false);
  assert(result.replySuggestion.includes('Commands'), 'Should have commands');
  assert(result.replySuggestion.includes('order'), 'Should mention ordering');
});

// ==================== GREETING INTERPRETATION ====================

console.log('--- Greeting Interpretation ---');

test('interprets GreetingIntent', async () => {
  const ast = createGreetingIntent('hello');
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.GREET);
  assertEqual(result.success, true);
  assertEqual(result.needsGemini, false);
  assert(result.replySuggestion, 'Should have greeting response');
});

// ==================== THANKS INTERPRETATION ====================

console.log('--- Thanks Interpretation ---');

test('interprets ThanksIntent', async () => {
  const ast = createThanksIntent();
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.THANK);
  assertEqual(result.success, true);
  assertEqual(result.needsGemini, false);
  assert(result.replySuggestion, 'Should have thanks response');
});

// ==================== QUESTION INTERPRETATION ====================

console.log('--- Question Interpretation ---');

test('interprets GenericQuestionIntent (needs Gemini)', async () => {
  const ast = createGenericQuestionIntent('What are todays offers?');
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.ASK_GEMINI);
  assertEqual(result.success, true);
  assertEqual(result.needsGemini, true);
  assertEqual(result.data.question, 'What are todays offers?');
  assertEqual(result.replySuggestion, null); // Gemini provides answer
});

// ==================== UNKNOWN INTERPRETATION ====================

console.log('--- Unknown Interpretation ---');

test('interprets UnknownIntent (needs Gemini fallback)', async () => {
  const ast = createUnknownIntent('asdfghjkl', 'no_match');
  const result = await interpretMessage(ast, context);
  
  assertEqual(result.action, ActionType.FALLBACK);
  assertEqual(result.success, true);
  assertEqual(result.needsGemini, true);
  assertEqual(result.data.raw, 'asdfghjkl');
});

// ==================== END-TO-END TESTS ====================

console.log('--- End-to-End (parseAndInterpret) ---');

test('parseAndInterpret "ORDER: 3 x coffee"', async () => {
  const result = await parseAndInterpret('ORDER: 3 x coffee', context);
  
  assertEqual(result.action, ActionType.CREATE_ORDER);
  assertEqual(result.intent.type, 'order');
  assertEqual(result.intent.quantity, 3);
  assertEqual(result.intent.item, 'coffee');
});

test('parseAndInterpret "cancel order 123"', async () => {
  const result = await parseAndInterpret('cancel order 123', context);
  
  assertEqual(result.action, ActionType.CANCEL_ORDER);
  assertEqual(result.intent.type, 'cancel');
  assertEqual(result.intent.orderId, 123);
});

test('parseAndInterpret "track 456"', async () => {
  const result = await parseAndInterpret('track 456', context);
  
  assertEqual(result.action, ActionType.TRACK_ORDER);
  assertEqual(result.intent.type, 'track');
});

test('parseAndInterpret "help"', async () => {
  const result = await parseAndInterpret('help', context);
  
  assertEqual(result.action, ActionType.SHOW_HELP);
  assertEqual(result.intent.type, 'help');
});

test('parseAndInterpret "hello"', async () => {
  const result = await parseAndInterpret('hello', context);
  
  assertEqual(result.action, ActionType.GREET);
});

test('parseAndInterpret "What is your menu?"', async () => {
  const result = await parseAndInterpret('What is your menu?', context);
  
  assertEqual(result.needsGemini, true);
});

// Allow async tests to complete
setTimeout(() => {
  console.log('\n' + '='.repeat(40));
  console.log(`Tests: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  console.log('='.repeat(40) + '\n');
  process.exit(failed > 0 ? 1 : 0);
}, 1000);

