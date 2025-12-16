/**
 * DSL Debug Routes
 * 
 * Routes for testing and debugging the WhatsApp Intent DSL.
 * These routes are intended for internal/admin use during development.
 */

const express = require('express');
const router = express.Router();
const dslDebugController = require('../controllers/dslDebugController');

/**
 * @route   GET /dsl/info
 * @desc    Get DSL info and examples
 * @access  Public (debug)
 */
router.get('/info', dslDebugController.getDslInfo);

/**
 * @route   POST /dsl/parse
 * @desc    Parse text into tokens and AST
 * @body    { text: string }
 * @access  Public (debug)
 */
router.post('/parse', dslDebugController.parseText);

/**
 * @route   POST /dsl/interpret
 * @desc    Parse and interpret (full pipeline)
 * @body    { text: string, userId?: string, phoneNumber?: string }
 * @access  Public (debug)
 */
router.post('/interpret', dslDebugController.interpretText);

/**
 * @route   POST /dsl/tokenize
 * @desc    Tokenize text only
 * @body    { text: string }
 * @access  Public (debug)
 */
router.post('/tokenize', dslDebugController.tokenizeText);

/**
 * @route   POST /dsl/batch
 * @desc    Parse multiple messages at once
 * @body    { messages: string[] }
 * @access  Public (debug)
 */
router.post('/batch', dslDebugController.batchParse);

module.exports = router;

