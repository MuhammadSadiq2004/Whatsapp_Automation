/**
 * AST (Abstract Syntax Tree) Type Definitions
 * 
 * This module defines the structured representations (intents) that the
 * DSL parser produces. Each intent type maps to a specific user action
 * in the WhatsApp automation system.
 * 
 * Inspired by MIT 6.102 "little languages" approach.
 */

/**
 * Intent Types Enum
 * Defines all possible intent categories the DSL can recognize.
 */
const IntentType = {
  ORDER: 'order',
  INCOMPLETE_ORDER: 'incompleteOrder',  // User wants to order but missing quantity or item
  CANCEL: 'cancel',
  TRACK: 'track',
  HELP: 'help',
  GREETING: 'greeting',
  THANKS: 'thanks',
  GENERIC_QUESTION: 'genericQuestion',   // Questions about products, info, etc. → forwarded to Gemini/RAG
  UNKNOWN: 'unknown'
};

/**
 * Creates an OrderIntent AST node
 * 
 * @param {number} quantity - Number of items to order
 * @param {string} item - Name of the item to order
 * @returns {Object} OrderIntent AST node
 * 
 * @example
 * createOrderIntent(3, 'coffee')
 * // Returns: { type: 'order', quantity: 3, item: 'coffee' }
 */
const createOrderIntent = (quantity, item) => ({
  type: IntentType.ORDER,
  quantity: quantity,
  item: item.trim()
});

/**
 * Creates an IncompleteOrderIntent AST node
 * Used when user shows intent to order but is missing quantity or item name
 * 
 * @param {Object} options - What we know and what's missing
 * @param {number|null} options.quantity - Quantity if provided, null if missing
 * @param {string|null} options.item - Item name if provided, null if missing
 * @param {string[]} options.missing - Array of missing fields ['quantity', 'item']
 * @param {string} options.raw - Original message text
 * @returns {Object} IncompleteOrderIntent AST node
 * 
 * @example
 * createIncompleteOrderIntent({ quantity: null, item: 'coffee', missing: ['quantity'], raw: 'I want coffee' })
 * // Returns: { type: 'incompleteOrder', quantity: null, item: 'coffee', missing: ['quantity'], raw: 'I want coffee' }
 */
const createIncompleteOrderIntent = ({ quantity = null, item = null, missing = [], raw = '' }) => ({
  type: IntentType.INCOMPLETE_ORDER,
  quantity: quantity,
  item: item ? item.trim() : null,
  missing: missing,
  raw: raw
});

/**
 * Creates a CancelIntent AST node
 * 
 * @param {number} orderId - ID of the order to cancel
 * @returns {Object} CancelIntent AST node
 * 
 * @example
 * createCancelIntent(123)
 * // Returns: { type: 'cancel', orderId: 123 }
 */
const createCancelIntent = (orderId) => ({
  type: IntentType.CANCEL,
  orderId: orderId
});

/**
 * Creates a TrackIntent AST node
 * 
 * @param {number} orderId - ID of the order to track
 * @returns {Object} TrackIntent AST node
 * 
 * @example
 * createTrackIntent(456)
 * // Returns: { type: 'track', orderId: 456 }
 */
const createTrackIntent = (orderId) => ({
  type: IntentType.TRACK,
  orderId: orderId
});

/**
 * Creates a HelpIntent AST node
 * 
 * @returns {Object} HelpIntent AST node
 * 
 * @example
 * createHelpIntent()
 * // Returns: { type: 'help' }
 */
const createHelpIntent = () => ({
  type: IntentType.HELP
});

/**
 * Creates a GreetingIntent AST node
 * 
 * @param {string} greeting - The greeting word used
 * @returns {Object} GreetingIntent AST node
 * 
 * @example
 * createGreetingIntent('hello')
 * // Returns: { type: 'greeting', greeting: 'hello' }
 */
const createGreetingIntent = (greeting) => ({
  type: IntentType.GREETING,
  greeting: greeting
});

/**
 * Creates a ThanksIntent AST node
 * 
 * @returns {Object} ThanksIntent AST node
 * 
 * @example
 * createThanksIntent()
 * // Returns: { type: 'thanks' }
 */
const createThanksIntent = () => ({
  type: IntentType.THANKS
});

/**
 * Creates a GenericQuestionIntent AST node
 * These are forwarded to RAG/Gemini for answering.
 * 
 * @param {string} question - The original question text
 * @returns {Object} GenericQuestionIntent AST node
 * 
 * @example
 * createGenericQuestionIntent("What are today's offers?")
 * // Returns: { type: 'genericQuestion', question: "What are today's offers?" }
 */
const createGenericQuestionIntent = (question) => ({
  type: IntentType.GENERIC_QUESTION,
  question: question
});

/**
 * Creates an UnknownIntent AST node
 * Used when the parser cannot determine the user's intent.
 * 
 * @param {string} raw - The original raw text
 * @param {string} [reason='no_match'] - Reason for unknown classification
 * @returns {Object} UnknownIntent AST node
 * 
 * @example
 * createUnknownIntent('asdfghjkl', 'no_match')
 * // Returns: { type: 'unknown', raw: 'asdfghjkl', reason: 'no_match' }
 */
const createUnknownIntent = (raw, reason = 'no_match') => ({
  type: IntentType.UNKNOWN,
  raw: raw,
  reason: reason
});

/**
 * Validates an AST node structure
 * 
 * @param {Object} ast - The AST node to validate
 * @returns {boolean} True if valid, false otherwise
 */
const isValidAST = (ast) => {
  if (!ast || typeof ast !== 'object') return false;
  if (!ast.type || !Object.values(IntentType).includes(ast.type)) return false;
  
  switch (ast.type) {
    case IntentType.ORDER:
      return typeof ast.quantity === 'number' && 
             ast.quantity > 0 && 
             typeof ast.item === 'string' && 
             ast.item.length > 0;
    
    case IntentType.INCOMPLETE_ORDER:
      return Array.isArray(ast.missing) && 
             ast.missing.length > 0 &&
             typeof ast.raw === 'string';
    
    case IntentType.CANCEL:
    case IntentType.TRACK:
      // Accept both integer IDs and UUID strings
      return (typeof ast.orderId === 'number' && ast.orderId > 0) ||
             (typeof ast.orderId === 'string' && ast.orderId.length > 0);
    
    case IntentType.HELP:
    case IntentType.THANKS:
      return true;
    
    case IntentType.GREETING:
      return typeof ast.greeting === 'string';
    
    case IntentType.GENERIC_QUESTION:
      return typeof ast.question === 'string';
    
    case IntentType.UNKNOWN:
      return typeof ast.raw === 'string';
    
    default:
      return false;
  }
};

/**
 * Determines if an intent requires Gemini/RAG fallback
 * 
 * @param {Object} ast - The AST node
 * @returns {boolean} True if Gemini should handle this intent
 */
const needsGemini = (ast) => {
  return ast.type === IntentType.GENERIC_QUESTION || 
         ast.type === IntentType.UNKNOWN;
};

/**
 * Pretty-prints an AST node for debugging
 * 
 * @param {Object} ast - The AST node
 * @returns {string} Human-readable representation
 */
const prettyPrint = (ast) => {
  switch (ast.type) {
    case IntentType.ORDER:
      return `ORDER: ${ast.quantity} x ${ast.item}`;
    case IntentType.INCOMPLETE_ORDER:
      return `INCOMPLETE ORDER: Missing [${ast.missing.join(', ')}] - "${ast.raw}"`;
    case IntentType.CANCEL:
      return `CANCEL: Order #${ast.orderId}`;
    case IntentType.TRACK:
      return `TRACK: Order #${ast.orderId}`;
    case IntentType.HELP:
      return 'HELP REQUEST';
    case IntentType.GREETING:
      return `GREETING: ${ast.greeting}`;
    case IntentType.THANKS:
      return 'THANKS';
    case IntentType.GENERIC_QUESTION:
      return `QUESTION: ${ast.question}`;
    case IntentType.UNKNOWN:
      return `UNKNOWN (${ast.reason}): ${ast.raw}`;
    default:
      return JSON.stringify(ast);
  }
};

module.exports = {
  IntentType,
  createOrderIntent,
  createIncompleteOrderIntent,
  createCancelIntent,
  createTrackIntent,
  createHelpIntent,
  createGreetingIntent,
  createThanksIntent,
  createGenericQuestionIntent,
  createUnknownIntent,
  isValidAST,
  needsGemini,
  prettyPrint
};

