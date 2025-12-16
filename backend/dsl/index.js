/**
 * WhatsApp Intent DSL - Main Entry Point
 * 
 * This module exports all DSL functionality for easy importing.
 * 
 * @example
 * const { parseAndInterpret } = require('./dsl');
 * 
 * const result = await parseAndInterpret('ORDER: 3 x coffee', context);
 * if (result.needsGemini) {
 *   // Forward to Gemini/RAG
 * } else {
 *   // Use result.replySuggestion
 * }
 */

// Core modules
const tokenizer = require('./tokenizer');
const parser = require('./parser');
const interpreter = require('./interpreter');
const ast = require('./ast');

// Re-export main functions
module.exports = {
  // From tokenizer
  TokenType: tokenizer.TokenType,
  Token: tokenizer.Token,
  tokenize: tokenizer.tokenize,
  formatTokens: tokenizer.formatTokens,
  
  // From ast
  IntentType: ast.IntentType,
  createOrderIntent: ast.createOrderIntent,
  createIncompleteOrderIntent: ast.createIncompleteOrderIntent,
  createCancelIntent: ast.createCancelIntent,
  createTrackIntent: ast.createTrackIntent,
  createHelpIntent: ast.createHelpIntent,
  createGreetingIntent: ast.createGreetingIntent,
  createThanksIntent: ast.createThanksIntent,
  createGenericQuestionIntent: ast.createGenericQuestionIntent,
  createUnknownIntent: ast.createUnknownIntent,
  isValidAST: ast.isValidAST,
  needsGemini: ast.needsGemini,
  prettyPrint: ast.prettyPrint,
  
  // From parser
  parseMessage: parser.parseMessage,
  parseWithDetails: parser.parseWithDetails,
  
  // From interpreter
  ActionType: interpreter.ActionType,
  interpretMessage: interpreter.interpretMessage,
  interpretIncompleteOrder: interpreter.interpretIncompleteOrder,
  parseAndInterpret: interpreter.parseAndInterpret,
  HELP_MESSAGE: interpreter.HELP_MESSAGE
};

