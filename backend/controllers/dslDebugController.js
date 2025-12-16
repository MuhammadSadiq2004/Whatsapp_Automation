/**
 * DSL Debug Controller
 * 
 * Provides endpoints for testing and debugging the WhatsApp Intent DSL.
 * These endpoints are intended for internal/admin use during development.
 */

const { parseMessage, parseWithDetails } = require('../dsl/parser');
const { interpretMessage, parseAndInterpret, ActionType } = require('../dsl/interpreter');
const { IntentType, prettyPrint, needsGemini } = require('../dsl/ast');
const { tokenize, formatTokens } = require('../dsl/tokenizer');

/**
 * Parse a message and return tokens + AST
 * 
 * POST /dsl/parse
 * Body: { text: string }
 * Response: { input, tokens, tokensFormatted, ast, prettyAst }
 */
const parseText = async (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid "text" in request body'
      });
    }
    
    const result = parseWithDetails(text);
    
    return res.json({
      success: true,
      input: result.input,
      tokens: result.tokens,
      tokensFormatted: result.tokensFormatted,
      ast: result.ast,
      prettyAst: prettyPrint(result.ast),
      needsGemini: needsGemini(result.ast)
    });
  } catch (error) {
    console.error('Error in parseText:', error);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Parse and interpret a message (full pipeline)
 * 
 * POST /dsl/interpret
 * Body: { text: string, userId?: string, phoneNumber?: string }
 * Response: { input, ast, action, replySuggestion, needsGemini, ... }
 */
const interpretText = async (req, res) => {
  try {
    const { text, userId, phoneNumber } = req.body;
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid "text" in request body'
      });
    }
    
    // Create context (without real services for debug endpoint)
    const context = {
      userId: userId || 'debug-user',
      phoneNumber: phoneNumber || '+0000000000'
      // Note: No services provided - will return mock responses
    };
    
    const result = await parseAndInterpret(text, context);
    
    return res.json({
      success: true,
      input: text,
      ast: result.intent,
      prettyAst: prettyPrint(result.intent),
      action: result.action,
      actionType: ActionType,
      data: result.data,
      replySuggestion: result.replySuggestion,
      needsGemini: result.needsGemini,
      interpretSuccess: result.success,
      error: result.error
    });
  } catch (error) {
    console.error('Error in interpretText:', error);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Tokenize text only (for debugging tokenizer)
 * 
 * POST /dsl/tokenize
 * Body: { text: string }
 * Response: { input, tokens, formatted }
 */
const tokenizeText = async (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid "text" in request body'
      });
    }
    
    const tokens = tokenize(text);
    
    return res.json({
      success: true,
      input: text,
      tokens: tokens.map(t => ({
        type: t.type,
        value: t.value,
        position: t.position
      })),
      formatted: formatTokens(tokens),
      count: tokens.length
    });
  } catch (error) {
    console.error('Error in tokenizeText:', error);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Test multiple messages at once
 * 
 * POST /dsl/batch
 * Body: { messages: string[] }
 * Response: { results: [...] }
 */
const batchParse = async (req, res) => {
  try {
    const { messages } = req.body;
    
    if (!Array.isArray(messages)) {
      return res.status(400).json({
        success: false,
        error: 'Body must contain "messages" array'
      });
    }
    
    const results = messages.map(text => {
      try {
        const ast = parseMessage(text);
        return {
          input: text,
          ast: ast,
          prettyAst: prettyPrint(ast),
          needsGemini: needsGemini(ast),
          success: true
        };
      } catch (error) {
        return {
          input: text,
          error: error.message,
          success: false
        };
      }
    });
    
    // Summary
    const summary = {
      total: results.length,
      successful: results.filter(r => r.success).length,
      byIntent: {}
    };
    
    results.forEach(r => {
      if (r.ast) {
        const type = r.ast.type;
        summary.byIntent[type] = (summary.byIntent[type] || 0) + 1;
      }
    });
    
    return res.json({
      success: true,
      summary,
      results
    });
  } catch (error) {
    console.error('Error in batchParse:', error);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Get DSL info and examples
 * 
 * GET /dsl/info
 */
const getDslInfo = async (req, res) => {
  try {
    return res.json({
      success: true,
      name: 'WhatsApp Intent DSL',
      version: '1.0.0',
      description: 'Domain-specific language for parsing WhatsApp message intents',
      intentTypes: Object.values(IntentType),
      actionTypes: Object.values(ActionType),
      examples: [
        { input: 'ORDER: 3 x coffee', expectedIntent: 'order' },
        { input: 'I want 2 burgers', expectedIntent: 'order' },
        { input: 'cancel order 123', expectedIntent: 'cancel' },
        { input: 'track 456', expectedIntent: 'track' },
        { input: 'where is order 789', expectedIntent: 'track' },
        { input: 'help', expectedIntent: 'help' },
        { input: 'hello', expectedIntent: 'greeting' },
        { input: 'thanks', expectedIntent: 'thanks' },
        { input: 'What are today\'s offers?', expectedIntent: 'genericQuestion' }
      ],
      endpoints: [
        { method: 'POST', path: '/dsl/parse', description: 'Parse text into tokens and AST' },
        { method: 'POST', path: '/dsl/interpret', description: 'Parse and interpret (full pipeline)' },
        { method: 'POST', path: '/dsl/tokenize', description: 'Tokenize text only' },
        { method: 'POST', path: '/dsl/batch', description: 'Parse multiple messages at once' },
        { method: 'GET', path: '/dsl/info', description: 'Get DSL info and examples' }
      ]
    });
  } catch (error) {
    console.error('Error in getDslInfo:', error);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

module.exports = {
  parseText,
  interpretText,
  tokenizeText,
  batchParse,
  getDslInfo
};

