/**
 * Recursive-Descent Parser for WhatsApp Intent DSL
 * 
 * This module implements the grammar rules defined in grammar.md.
 * It consumes tokens from the tokenizer and builds AST nodes.
 * 
 * Pipeline: Token Array -> [Parser] -> AST (ParsedMessage)
 * 
 * Inspired by MIT 6.102 "little languages" approach.
 */

const { TokenType, tokenize, formatTokens, getLowerValue, isOrderKeyword, isInfoKeyword } = require('./tokenizer');
const {
  IntentType,
  createOrderIntent,
  createIncompleteOrderIntent,
  createCancelIntent,
  createTrackIntent,
  createHelpIntent,
  createGreetingIntent,
  createThanksIntent,
  createGenericQuestionIntent,
  createUnknownIntent
} = require('./ast');

/**
 * Generate a simple DOT graph for the token stream
 * Each token becomes a node, with linear edges between them.
 * 
 * @param {Token[]} tokens
 * @returns {string} DOT graph
 */
const generateParserGraph = (tokens) => {
  const lines = [];
  lines.push('digraph ParserTokens {');
  lines.push('  rankdir=LR;');
  lines.push('  node [shape=box, fontsize=10];');

  tokens.forEach((t, i) => {
    const rawValue = String(t.value);
    // Show value in single quotes to avoid conflicting with DOT's double quotes
    const valuePart = rawValue ? ` = '${rawValue.replace(/'/g, "\\'")}'` : '';
    const rawLabel = `${i}: ${t.type}${valuePart}`;
    const dotLabel = rawLabel.replace(/"/g, '\\"');
    lines.push(`  t${i} [label="${dotLabel}"];`);
    if (i > 0) {
      lines.push(`  t${i - 1} -> t${i};`);
    }
  });

  lines.push('}');
  return lines.join('\n');
};

/**
 * Generate a high-level constituency-style parse tree.
 * This is derived from the final AST and shows
 * non-terminals vs terminals explicitly.
 *
 * Non-terminals are marked as [N], terminals as [T].
 *
 * @param {Object} ast
 * @param {Token[]} tokens
 * @returns {string} multi-line string tree
 */
const generateParseTree = (ast, tokens = []) => {
  const N = (label, children = []) => ({ kind: 'N', label, children });
  const T = (label, value) => ({ kind: 'T', label, value, children: [] });

  const buildRoot = () => {
    if (!ast || typeof ast !== 'object') {
      return N('S', [T('UNKNOWN', String(ast))]);
    }

    switch (ast.type) {
      case 'order':
        return N('S', [
          N('OrderMessage', [
            N('Quantity', [
              N('INT', [
                T('token', ast.quantity != null ? String(ast.quantity) : '?')
              ])
            ]),
            N('ItemWords', [
              N('WORDS', [
                T('token', ast.item || '?')
              ])
            ])
          ])
        ]);

      case 'incompleteOrder':
        return N('S', [
          N('IncompleteOrderMessage', [
            N('KnownQuantity', [
              N('INT', [
                T('token', ast.quantity != null ? String(ast.quantity) : 'missing')
              ])
            ]),
            N('KnownItem', [
              N('WORDS', [
                T('token', ast.item || 'missing')
              ])
            ]),
            N('MissingFields', [
              N('LIST', [
                T('token', Array.isArray(ast.missing) ? ast.missing.join(', ') : 'unknown')
              ])
            ])
          ])
        ]);

      case 'cancel':
        return N('S', [
          N('CancelMessage', [
            N('OrderId', [
              N('ID', [
                T('token', ast.orderId != null ? String(ast.orderId) : '?')
              ])
            ])
          ])
        ]);

      case 'track':
        return N('S', [
          N('TrackMessage', [
            N('OrderId', [
              N('ID', [
                T('token', ast.orderId != null ? String(ast.orderId) : '?')
              ])
            ])
          ])
        ]);

      case 'help':
        return N('S', [
          N('HelpMessage', [
            N('RAW', [
              T('token', (tokens[0] && tokens[0].value) ? 'help-like' : '')
            ])
          ])
        ]);

      case 'greeting':
        return N('S', [
          N('GreetingMessage', [
            N('GREETING', [
              T('token', ast.greeting || '?')
            ])
          ])
        ]);

      case 'thanks':
        return N('S', [
          N('ThanksMessage', [
            N('RAW', [
              T('token', 'thanks')
            ])
          ])
        ]);

      case 'genericQuestion':
        return N('S', [
          N('QuestionMessage', [
            N('QUESTION', [
              T('token', ast.question || '?')
            ])
          ])
        ]);

      case 'unknown':
      default:
        return N('S', [
          N('UnknownMessage', [
            N('RAW', [
              T('token', ast.raw || '?')
            ]),
            N('REASON', [
              T('token', ast.reason || 'no_match')
            ])
          ])
        ]);
    }
  };

  const root = buildRoot();
  const lines = [];

  const render = (node, prefix, isLast) => {
    const connector = prefix ? (isLast ? '└── ' : '├── ') : '';
    const nextPrefix = prefix + (isLast ? '    ' : '│   ');

    if (node.kind === 'T') {
      const valueStr = node.value !== undefined ? `: ${node.value}` : '';
      lines.push(`${prefix}${connector}[T] ${node.label}${valueStr}`);
      return;
    }

    // non-terminal
    lines.push(`${prefix}${connector}[N] ${node.label}`);
    const { children } = node;
    children.forEach((child, idx) => {
      render(child, nextPrefix, idx === children.length - 1);
    });
  };

  render(root, '', true);
  return lines.join('\n');
};

/**
 * Generate a single DOT graph that shows the full pipeline:
 * Input text → tokens → intent + key fields.
 *
 * @param {string} text
 * @param {Token[]} tokens
 * @param {Object} ast
 * @returns {string} DOT graph
 */
const generatePipelineGraph = (text, tokens = [], ast = {}) => {
  const lines = [];
  lines.push('digraph DSLPipeline {');
  lines.push('  rankdir=LR;');
  lines.push('  node [fontsize=10];');

  // Input node
  const safeText = String(text).replace(/"/g, '\\"');
  lines.push(`  input [shape=note, label="Input: \\"${safeText}\\""];`);

  // Token nodes
  tokens.forEach((t, i) => {
    const rawValue = String(t.value);
    const valuePart = rawValue ? ` = '${rawValue.replace(/'/g, "\\'")}'` : '';
    const rawLabel = `${i}: ${t.type}${valuePart}`;
    const dotLabel = rawLabel.replace(/"/g, '\\"');
    lines.push(`  tok${i} [shape=box, label="${dotLabel}"];`);
  });

  // Intent node
  const intentType = ast && ast.type ? ast.type : 'unknown';
  const intentLabelParts = [`Intent: ${intentType}`];
  if (ast.quantity !== undefined) intentLabelParts.push(`qty=${ast.quantity}`);
  if (ast.item !== undefined) intentLabelParts.push(`item=${String(ast.item).replace(/"/g, '\\"')}`);
  if (ast.orderId !== undefined) intentLabelParts.push(`orderId=${ast.orderId}`);
  if (ast.reason !== undefined) intentLabelParts.push(`reason=${String(ast.reason).replace(/"/g, '\\"')}`);
  const intentLabel = intentLabelParts.join('\\n');
  lines.push(`  intent [shape=ellipse, label="${intentLabel}"];`);

  // Edges: input → first token (if any)
  if (tokens.length > 0) {
    lines.push('  input -> tok0;');
    for (let i = 1; i < tokens.length; i++) {
      lines.push(`  tok${i - 1} -> tok${i};`);
    }
    lines.push(`  tok${tokens.length - 1} -> intent;`);
  } else {
    lines.push('  input -> intent;');
  }

  lines.push('}');
  return lines.join('\n');
};

/**
 * Generate a console-friendly tree view of the token stream.
 *
 * @param {Token[]} tokens
 * @returns {string} multi-line string tree
 */
const generateParserTree = (tokens) => {
  if (!tokens || tokens.length === 0) return '(no tokens)';
  const lines = ['Tokens'];
  tokens.forEach((t, i) => {
    const isLast = i === tokens.length - 1;
    const branch = isLast ? '└──' : '├──';
    const safeValue = String(t.value).replace(/\s/g, ' ').trim();
    const valuePart = safeValue ? ` = "${safeValue}"` : '';
    lines.push(`${branch} [${i}] ${t.type}${valuePart}`);
  });
  return lines.join('\n');
};

/**
 * Generate a simple DOT graph for the AST object
 * Root node is the intent type; all fields become children.
 *
 * @param {Object} ast
 * @returns {string} DOT graph
 */
const generateAstGraph = (ast) => {
  const lines = [];
  lines.push('digraph AST {');
  lines.push('  node [shape=ellipse, fontsize=10];');

  let nodeId = 0;
  const nextId = () => `n${nodeId++}`;

  const visited = new Set();

  const build = (value, label) => {
    const id = nextId();
    const safeLabel = String(label).replace(/"/g, '\\"');

    if (value === null || value === undefined) {
      lines.push(`  ${id} [label="${safeLabel}: null"];`);
      return id;
    }

    if (typeof value !== 'object') {
      const valStr = String(value).replace(/"/g, '\\"');
      lines.push(`  ${id} [label="${safeLabel}: ${valStr}"];`);
      return id;
    }

    if (visited.has(value)) {
      lines.push(`  ${id} [label="${safeLabel}: [circular]"];`);
      return id;
    }
    visited.add(value);

    const typeLabel = value.type ? `${safeLabel}: ${value.type}` : safeLabel;
    lines.push(`  ${id} [label="${typeLabel}"];`);

    Object.entries(value).forEach(([k, v]) => {
      if (k === 'type') return;
      const childId = build(v, k);
      lines.push(`  ${id} -> ${childId};`);
    });

    return id;
  };

  build(ast, 'Intent');
  lines.push('}');
  return lines.join('\n');
};

/**
 * Generate a console-friendly tree view of the AST object.
 *
 * Example:
 * Intent (order)
 * ├── quantity: 3
 * └── item: coffee
 *
 * @param {Object} ast
 * @returns {string} multi-line string tree
 */
const generateAstTree = (ast) => {
  const lines = [];

  const formatValue = (v) => {
    if (v === null) return 'null';
    if (v === undefined) return 'undefined';
    if (typeof v === 'string') return `"${v}"`;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return `[${v.length} items]`;
    if (typeof v === 'object') return '{...}';
    return String(v);
  };

  const build = (value, label, prefix, isLast) => {
    const connector = prefix ? (isLast ? '└── ' : '├── ') : '';
    const nextPrefix = prefix + (isLast ? '    ' : '│   ');

    if (typeof value !== 'object' || value === null) {
      lines.push(`${prefix}${connector}[T] ${label}: ${formatValue(value)}`);
      return;
    }

    if (Array.isArray(value)) {
      lines.push(`${prefix}${connector}[N] ${label}: [${value.length}]`);
      value.forEach((item, idx) => {
        const lastItem = idx === value.length - 1;
        build(item, `[${idx}]`, nextPrefix, lastItem);
      });
      return;
    }

    // object / AST node
    const typeLabel = value.type ? `${label} (${value.type})` : label;
    lines.push(`${prefix}${connector}[N] ${typeLabel}`);

    const entries = Object.entries(value).filter(([k]) => k !== 'type');
    entries.forEach(([k, v], idx) => {
      const lastField = idx === entries.length - 1;
      build(v, k, nextPrefix, lastField);
    });
  };

  build(ast, 'Intent', '', true);
  return lines.join('\n');
};

/**
 * Parser error class with position information
 * Provides detailed error messages for syntax errors
 */
class ParserError extends Error {
  /**
   * @param {string} message - Error description
   * @param {Token} token - Token where error occurred
   * @param {string} expected - What was expected
   * @param {string} suggestion - How to fix the error
   */
  constructor(message, token, expected = null, suggestion = null) {
    const posInfo = token ? ` at position ${token.position}` : '';
    const expectedInfo = expected ? `. Expected: ${expected}` : '';
    super(`Parse error${posInfo}: ${message}${expectedInfo}`);
    this.name = 'ParserError';
    this.token = token;
    this.expected = expected;
    this.suggestion = suggestion;
    this.position = token ? token.position : 0;
  }
}

/**
 * Parser class that implements recursive-descent parsing
 */
class Parser {
  /**
   * @param {Token[]} tokens - Array of tokens from tokenizer
   * @param {string} originalText - Original input text (for AST nodes)
   */
  constructor(tokens, originalText) {
    this.tokens = tokens;
    this.originalText = originalText;
    this.pos = 0;
  }

  /**
   * Get current token without consuming
   * @returns {Token}
   */
  peek(offset = 0) {
    const index = this.pos + offset;
    if (index >= this.tokens.length) {
      return this.tokens[this.tokens.length - 1]; // EOF
    }
    return this.tokens[index];
  }

  /**
   * Consume and return current token
   * @returns {Token}
   */
  consume() {
    const token = this.peek();
    if (token.type !== TokenType.EOF) {
      this.pos++;
    }
    return token;
  }

  /**
   * Check if current token matches expected type
   * @param {...string} types - Expected token types
   * @returns {boolean}
   */
  check(...types) {
    return types.includes(this.peek().type);
  }

  /**
   * Consume token if it matches expected type
   * @param {...string} types - Expected token types
   * @returns {Token|null}
   */
  match(...types) {
    if (this.check(...types)) {
      return this.consume();
    }
    return null;
  }

  /**
   * Check if we've reached end of input
   * @returns {boolean}
   */
  isAtEnd() {
    return this.peek().type === TokenType.EOF;
  }

  /**
   * Look ahead to find a token type
   * @param {string} type - Token type to find
   * @param {number} maxLookahead - Maximum positions to look ahead
   * @returns {number} Index of found token, or -1
   */
  findAhead(type, maxLookahead = 10) {
    for (let i = 0; i < maxLookahead && this.pos + i < this.tokens.length; i++) {
      if (this.tokens[this.pos + i].type === type) {
        return this.pos + i;
      }
    }
    return -1;
  }

  /**
   * Check if token sequence contains a type
   * @param {string} type - Token type to check
   * @returns {boolean}
   */
  hasTokenType(type) {
    return this.tokens.some(t => t.type === type);
  }

  /**
   * Get all remaining tokens as words
   * @returns {string}
   */
  getRemainingAsText() {
    const words = [];
    while (!this.isAtEnd()) {
      const token = this.consume();
      if (token.type !== TokenType.PUNCT || token.value === "'") {
        words.push(token.value);
      }
    }
    return words.join(' ');
  }

  /**
   * Collect words until a specific token type or EOF
   * @param {...string} stopTypes - Token types to stop at
   * @returns {string}
   */
  collectWords(...stopTypes) {
    const words = [];
    while (!this.isAtEnd() && !this.check(...stopTypes, TokenType.PUNCT)) {
      words.push(this.consume().value);
    }
    return words.join(' ');
  }

  // ==================== INTENT DETECTION ====================

  /**
   * Check if message looks like a greeting
   */
  looksLikeGreeting() {
    return this.check(TokenType.GREETING) ||
           (this.check(TokenType.WORD) && 
            ['good', 'morning', 'evening', 'afternoon'].includes(getLowerValue(this.peek())));
  }

  /**
   * Check if message looks like thanks
   */
  looksLikeThanks() {
    return this.check(TokenType.THANKS) ||
           (this.check(TokenType.WORD) && getLowerValue(this.peek()) === 'thank');
  }

  /**
   * Check if message looks like help request
   */
  looksLikeHelp() {
    // Direct help keywords
    if (this.check(TokenType.HELP)) return true;
    
    // "how to order" pattern
    if (this.check(TokenType.QUESTION)) {
      const nextToken = this.peek(1);
      if (nextToken && nextToken.type === TokenType.TO) {
        const thirdToken = this.peek(2);
        if (thirdToken && thirdToken.type === TokenType.ORDER) {
          return true;
        }
      }
    }
    
    // "what can you do" pattern
    if (this.check(TokenType.QUESTION) && getLowerValue(this.peek()) === 'what') {
      return this.hasTokenType(TokenType.CAN) && this.hasTokenType(TokenType.YOU);
    }
    
    return false;
  }

  /**
   * Check if message looks like an order
   * 
   * GRAMMAR RULE (STRICT):
   * OrderMessage ::= OrderPrefix? Quantity OrderUnit? ItemWords
   * 
   * Valid order patterns:
   * - "ORDER: 3 x coffee" (explicit ORDER keyword)
   * - "ORDER: coffee" (explicit ORDER keyword, quantity defaults to 1)
   * - "3 x coffee" (starts with quantity)
   * - "I want 2 burgers" (has quantity)
   * - "please send 5 pizzas" (has quantity)
   * 
   * NOT valid (→ INCOMPLETE_ORDER or GENERIC_QUESTION):
   * - "I need medicine" (no quantity, vague)
   * - "I want pizza" (no quantity)
   * - "send me coffee" (no quantity)
   */
  looksLikeOrder() {
    // Rule 1: Direct "ORDER" keyword - ALWAYS treat as order (explicit intent)
    if (this.check(TokenType.ORDER)) return true;
    
    // Rule 2: Starts with INT - "3 x coffee" - ALWAYS treat as order
    if (this.check(TokenType.INT)) return true;
    
    // For all other patterns, REQUIRE a quantity (INT) to be present
    const hasQuantity = this.hasTokenType(TokenType.INT);
    
    if (!hasQuantity) {
      return false; // No quantity = not a complete order
    }
    
    // Rule 3: "I want/need X" pattern - only if has quantity
    if (this.check(TokenType.I)) {
      const next = this.peek(1);
      if (next && (next.type === TokenType.WANT || next.type === TokenType.NEED)) {
        return true;
      }
    }
    
    // Rule 4: "Please send/order/give" pattern - only if has quantity
    if (this.check(TokenType.PLEASE)) {
      const next = this.peek(1);
      if (next && (next.type === TokenType.SEND || next.type === TokenType.ORDER || 
                   next.type === TokenType.GIVE || next.type === TokenType.GET)) {
        return true;
      }
    }
    
    // Rule 5: "Send me" / "Give me" pattern - only if has quantity
    if (this.check(TokenType.SEND) || this.check(TokenType.GIVE)) return true;
    
    // Rule 6: "Can I get/have" pattern - only if has quantity
    if (this.check(TokenType.CAN)) {
      const next = this.peek(1);
      if (next && next.type === TokenType.I) {
        const third = this.peek(2);
        if (third && (third.type === TokenType.GET || third.type === TokenType.WANT)) {
          return true;
        }
      }
    }
    
    // Rule 7: "Buy/Purchase X" pattern - only if has quantity
    if (this.check(TokenType.BUY)) return true;
    
    return false;
  }

  /**
   * Check if message looks like an INCOMPLETE order
   * User shows intent to order but is missing quantity or item
   * 
   * GRAMMAR RULE:
   * IncompleteOrder ::= OrderKeyword (without complete Quantity + Item)
   * 
   * Incomplete patterns (ask for clarification):
   * - "I want to order" (missing both quantity and item)
   * - "I want pizza" (has item, missing quantity)
   * - "place order" (missing both)
   * - "order please" (missing both)
   * - "send me some" (missing item)
   * - "I'd like to buy" (missing both)
   * 
   * NOT incomplete order (information requests → GENERIC_QUESTION):
   * - "I need details of paracetamol" (asking for info)
   * - "I want to know price of X" (asking for info)
   * - "Tell me about medicine" (asking for info)
   */
  looksLikeIncompleteOrder() {
    // Only check if it's not already a complete order
    if (this.looksLikeOrder()) return false;
    
    // =========================================================
    // RULE 1: EXCLUDE INFORMATION REQUESTS
    // Uses token types (INFO, QUESTION, TELL, SHOW, KNOW) instead of strings
    // =========================================================
    const hasInfoToken = this.tokens.some(t => isInfoKeyword(t));
    const hasQuestionToken = this.hasTokenType(TokenType.QUESTION);
    
    // If asking for information, it's NOT an incomplete order
    if (hasInfoToken || hasQuestionToken) {
      return false;
    }
    
    // =========================================================
    // RULE 2: CHECK FOR ORDER INTENT TOKENS
    // All checks use proper TokenTypes, no string comparisons
    // =========================================================
    
    // Check for order-related tokens
    const hasOrderToken = this.hasTokenType(TokenType.ORDER);
    const hasSendToken = this.hasTokenType(TokenType.SEND);
    const hasGiveToken = this.hasTokenType(TokenType.GIVE);
    const hasBuyToken = this.hasTokenType(TokenType.BUY);
    const hasGetToken = this.hasTokenType(TokenType.GET);
    const hasPlaceToken = this.hasTokenType(TokenType.PLACE);
    
    // "I want" / "I'd like" patterns
    const hasWantPattern = this.check(TokenType.I) && this.peek(1) && 
      this.peek(1).type === TokenType.WANT;
    
    // "place order" pattern
    const hasPlaceOrder = this.tokens.some((t, i) => 
      t.type === TokenType.PLACE && 
      this.tokens[i+1] && this.tokens[i+1].type === TokenType.ORDER
    );
    
    // "give me" pattern
    const hasGiveMe = this.tokens.some((t, i) =>
      t.type === TokenType.GIVE &&
      this.tokens[i+1] && this.tokens[i+1].type === TokenType.ME
    );
    
    // "send me" pattern
    const hasSendMe = this.tokens.some((t, i) =>
      t.type === TokenType.SEND &&
      this.tokens[i+1] && this.tokens[i+1].type === TokenType.ME
    );
    
    // "can I get" pattern
    const hasCanIGet = this.check(TokenType.CAN) && 
      this.hasTokenType(TokenType.I) &&
      this.hasTokenType(TokenType.GET);
    
    // Any of these patterns suggest order intent
    return hasOrderToken || hasSendToken || hasGiveToken || hasBuyToken || 
           hasGetToken || hasWantPattern || hasPlaceOrder || hasGiveMe || 
           hasSendMe || hasCanIGet;
  }

  /**
   * Check if message looks like a cancel request
   */
  looksLikeCancel() {
    // Direct cancel
    if (this.check(TokenType.CANCEL)) return true;
    
    // "please cancel" / "pls cancel"
    if (this.check(TokenType.PLEASE) && this.hasTokenType(TokenType.CANCEL)) return true;
    
    // "can you cancel"
    if (this.check(TokenType.CAN) && this.hasTokenType(TokenType.CANCEL)) return true;
    
    return false;
  }

  /**
   * Check if message looks like a track request
   */
  looksLikeTrack() {
    // Direct track/status/check
    if (this.check(TokenType.TRACK)) return true;
    
    // "where is" pattern
    if (this.check(TokenType.WHERE)) return true;
    
    // "please track" / "pls track"
    if (this.check(TokenType.PLEASE) && this.hasTokenType(TokenType.TRACK)) return true;
    
    // "can you track"
    if (this.check(TokenType.CAN) && this.hasTokenType(TokenType.TRACK)) return true;
    
    return false;
  }

  /**
   * Check if message looks like a generic question or information request
   * 
   * GRAMMAR RULE:
   * GenericQuestion ::= QuestionWord FreeText "?"
   *                   | InfoKeyword FreeText
   *                   | FreeText "?"
   * 
   * Uses proper token types (INFO, QUESTION, TELL, SHOW, KNOW) - NO string comparisons
   */
  looksLikeQuestion() {
    // Rule 1: Starts with QUESTION token (what, how, why, etc.)
    if (this.check(TokenType.QUESTION)) return true;
    
    // Rule 2: Ends with question mark
    const lastNonEOF = this.tokens[this.tokens.length - 2];
    if (lastNonEOF && lastNonEOF.type === TokenType.PUNCT && lastNonEOF.value === '?') {
      return true;
    }
    
    // Rule 3: Contains INFO token (details, price, description, etc.)
    if (this.hasTokenType(TokenType.INFO)) {
      return true;
    }
    
    // Rule 4: Contains TELL, SHOW, or KNOW tokens
    if (this.hasTokenType(TokenType.TELL) || 
        this.hasTokenType(TokenType.SHOW) || 
        this.hasTokenType(TokenType.KNOW)) {
      return true;
    }
    
    // Rule 5: "I need" followed by INFO keyword
    if (this.check(TokenType.I) && this.peek(1)?.type === TokenType.NEED) {
      // Check if there's an INFO token later
      if (this.hasTokenType(TokenType.INFO)) {
        return true;
      }
    }
    
    return false;
  }

  // ==================== PARSING METHODS ====================

  /**
   * Parse greeting message
   * 
   * GRAMMAR RULE:
   * GreetingMessage ::= GREETING
   *                   | GREETING WORD  (for "good morning/evening")
   * 
   * @returns {Object} GreetingIntent AST
   */
  parseGreeting() {
    const greeting = this.consume();
    
    // Handle "good morning/evening/afternoon" - "good" is now a GREETING token
    if (getLowerValue(greeting) === 'good') {
      const timeOfDay = this.consume();
      return createGreetingIntent('good ' + timeOfDay.value);
    }
    
    return createGreetingIntent(greeting.value);
  }

  /**
   * Parse thanks message
   * @returns {Object} ThanksIntent AST
   */
  parseThanks() {
    this.consume(); // consume thanks/thank/thx/etc
    // Optionally consume "you"
    this.match(TokenType.YOU);
    return createThanksIntent();
  }

  /**
   * Parse help message
   * @returns {Object} HelpIntent AST
   */
  parseHelp() {
    // Consume all tokens (help messages are simple)
    while (!this.isAtEnd()) {
      this.consume();
    }
    return createHelpIntent();
  }

  /**
   * Parse order message
   * 
   * GRAMMAR RULE:
   * OrderMessage ::= OrderPrefix? Quantity OrderUnit? ItemWords
   * Quantity     ::= INT
   * OrderUnit    ::= "x" | UNIT
   * ItemWords    ::= (WORD | INT)+
   * 
   * @returns {Object} OrderIntent AST
   */
  parseOrder() {
    let quantity = 1; // Default quantity
    let item = '';
    
    // Skip prefix tokens: "ORDER:", "please", "I want", etc.
    this.skipOrderPrefix();
    
    // Skip articles before quantity
    this.match(TokenType.A, TokenType.THE, TokenType.SOME);
    
    // Look for quantity (INT)
    if (this.check(TokenType.INT)) {
      quantity = parseInt(this.consume().value, 10);
      
      // Skip OrderUnit: "x" or UNIT token (pcs, pieces, items, units)
      if (this.check(TokenType.X)) {
        this.consume(); // Skip "x"
      } else if (this.check(TokenType.UNIT)) {
        this.consume(); // Skip unit word (pcs, pieces, etc.)
      }
    }
    
    // Collect remaining words as item name
    const itemParts = [];
    while (!this.isAtEnd()) {
      const token = this.consume();
      // Skip punctuation except apostrophes (for "Coke's", etc.)
      if (token.type !== TokenType.PUNCT || token.value === "'") {
        itemParts.push(token.value);
      }
    }
    
    item = itemParts.join(' ').trim();
    
    // Handle edge case: no item found
    if (!item) {
      return createIncompleteOrderIntent({
        quantity: quantity,
        item: null,
        missing: ['item'],
        raw: this.originalText
      });
    }
    
    return createOrderIntent(quantity, item);
  }

  /**
   * Parse incomplete order message
   * Extracts what we know and identifies what's missing
   * 
   * GRAMMAR RULE:
   * IncompleteOrder ::= OrderPrefix (Quantity? ItemWords?)
   *                   | OrderPrefix Quantity (missing ItemWords)
   *                   | OrderPrefix ItemWords (missing Quantity)
   * 
   * @returns {Object} IncompleteOrderIntent AST
   */
  parseIncompleteOrder() {
    let quantity = null;
    let item = null;
    const missing = [];
    
    // Check for quantity (INT)
    const hasQuantity = this.hasTokenType(TokenType.INT);
    if (hasQuantity) {
      // Find and extract the quantity
      for (const token of this.tokens) {
        if (token.type === TokenType.INT) {
          quantity = parseInt(token.value, 10);
          break;
        }
      }
    } else {
      missing.push('quantity');
    }
    
    // Skip prefix tokens to find potential item
    this.skipOrderPrefix();
    
    // Look for quantity in remaining tokens
    if (this.check(TokenType.INT)) {
      quantity = parseInt(this.consume().value, 10);
      // Skip OrderUnit tokens: X or UNIT
      this.match(TokenType.X, TokenType.UNIT);
      // Remove quantity from missing if found
      const qIdx = missing.indexOf('quantity');
      if (qIdx > -1) missing.splice(qIdx, 1);
    }
    
    // Collect remaining words as potential item name
    // Skip filler tokens (using token types, not strings)
    const skipTokenTypes = [
      TokenType.A, TokenType.THE, TokenType.SOME, 
      TokenType.OF, TokenType.PLEASE, TokenType.FOR
    ];
    
    const itemParts = [];
    while (!this.isAtEnd()) {
      const token = this.consume();
      // Skip filler tokens by type
      if (skipTokenTypes.includes(token.type)) continue;
      // Skip punctuation
      if (token.type === TokenType.PUNCT) continue;
      // Collect everything else as part of item name
      itemParts.push(token.value);
    }
    
    item = itemParts.join(' ').trim();
    
    // Check if we have an item
    if (!item || item.length === 0) {
      missing.push('item');
      item = null;
    }
    
    // If nothing is missing, this should be a complete order
    if (missing.length === 0) {
      return createOrderIntent(quantity || 1, item);
    }
    
    return createIncompleteOrderIntent({
      quantity: quantity,
      item: item,
      missing: missing,
      raw: this.originalText
    });
  }

  /**
   * Skip common order prefix tokens
   * 
   * GRAMMAR RULE:
   * OrderPrefix ::= "order" ":"?
   *               | "please" ("order" | "send" | "give" | "get")
   *               | "i" ("want" | "need") "to"? "order"?
   *               | ("send" | "give") "me"
   *               | "can" "i" ("get" | "have")
   *               | "buy"
   * 
   * Uses proper token types - NO string comparisons
   */
  skipOrderPrefix() {
    // Skip articles: "a", "an", "the", "some"
    this.match(TokenType.A, TokenType.THE, TokenType.SOME);
    
    // "ORDER:" prefix
    if (this.match(TokenType.ORDER)) {
      this.match(TokenType.PUNCT); // optional ":"
      return;
    }
    
    // "please order/send/give/get"
    if (this.match(TokenType.PLEASE)) {
      this.match(TokenType.ORDER, TokenType.SEND, TokenType.GIVE, TokenType.GET, TokenType.BUY);
      this.match(TokenType.ME);
      this.match(TokenType.MY);
      return;
    }
    
    // "I want/need"
    if (this.match(TokenType.I)) {
      // Handle "I want", "I need", "I'd like"
      this.match(TokenType.WANT, TokenType.NEED);
      this.match(TokenType.TO);  // "I want to order"
      this.match(TokenType.ORDER, TokenType.BUY, TokenType.GET);
      return;
    }
    
    // "send me" / "give me"
    if (this.match(TokenType.SEND, TokenType.GIVE)) {
      this.match(TokenType.ME);
      this.match(TokenType.MY);
      return;
    }
    
    // "buy" / "purchase"
    if (this.match(TokenType.BUY)) {
      this.match(TokenType.ME);
      return;
    }
    
    // "can I get/have"
    if (this.match(TokenType.CAN)) {
      this.match(TokenType.I);
      this.match(TokenType.GET, TokenType.WANT);
      return;
    }
    
    // "get me"
    if (this.match(TokenType.GET)) {
      this.match(TokenType.ME);
      return;
    }
  }

  /**
   * Parse cancel message
   * 
   * GRAMMAR RULE:
   * CancelMessage ::= CancelPrefix? "cancel" OrderKeyword? OrderId
   * CancelPrefix  ::= "please" | "pls" | "can" "you"
   * OrderKeyword  ::= "order" | "my" "order"
   * OrderId       ::= INT | UUID
   * 
   * @returns {Object} CancelIntent AST
   * @throws {ParserError} If order ID is missing (with helpful suggestion)
   */
  parseCancel() {
    // Skip prefix: "please", "pls", "can you", etc.
    this.match(TokenType.PLEASE);
    this.match(TokenType.CAN);
    this.match(TokenType.YOU);
    
    // Expect "cancel"
    if (!this.match(TokenType.CANCEL)) {
      // This shouldn't happen if looksLikeCancel() worked correctly
      console.warn(`⚠️ Parser expected CANCEL token but found: ${this.peek().type}`);
      return createUnknownIntent(this.originalText, 'expected_cancel');
    }
    
    // Optional "order" / "my order"
    this.match(TokenType.MY);
    this.match(TokenType.ORDER);
    
    // Find order ID (INT or UUID)
    let orderId = null;
    while (!this.isAtEnd()) {
      const token = this.consume();
      if (token.type === TokenType.INT) {
        orderId = parseInt(token.value, 10);
        break;
      }
      if (token.type === TokenType.UUID) {
        orderId = token.value; // UUID as string
        break;
      }
    }
    
    // ERROR: Missing order ID - return incomplete with helpful message
    if (!orderId) {
      console.log(`❌ Parse Error: Cancel command missing order ID`);
      return createIncompleteOrderIntent({
        quantity: null,
        item: null,
        missing: ['orderId'],
        raw: this.originalText
      });
    }
    
    return createCancelIntent(orderId);
  }

  /**
   * Parse track message
   * 
   * GRAMMAR RULE:
   * TrackMessage  ::= TrackPrefix? TrackKeyword OrderKeyword? OrderId
   * TrackPrefix   ::= "please" | "can" "you" | "i" "want" "to"
   * TrackKeyword  ::= "track" | "status" | "check" | "where" "is"
   * OrderKeyword  ::= "order" | "my" "order" | "of"
   * OrderId       ::= INT | UUID
   * 
   * @returns {Object} TrackIntent AST
   */
  parseTrack() {
    // Skip prefix: "please", "pls", "can you", "I want to", etc.
    this.match(TokenType.PLEASE);
    this.match(TokenType.CAN);
    this.match(TokenType.YOU);
    this.match(TokenType.I);
    this.match(TokenType.WANT, TokenType.NEED);
    this.match(TokenType.TO);
    
    // Consume track keyword: "track", "status", "check", "where is"
    if (this.match(TokenType.WHERE)) {
      this.match(TokenType.IS);
    } else {
      this.match(TokenType.TRACK);
    }
    
    // Optional "order" / "my order" / "of"
    this.match(TokenType.MY);
    this.match(TokenType.ORDER);
    this.match(TokenType.OF);
    
    // Find order ID (INT or UUID)
    let orderId = null;
    while (!this.isAtEnd()) {
      const token = this.consume();
      if (token.type === TokenType.INT) {
        orderId = parseInt(token.value, 10);
        break;
      }
      if (token.type === TokenType.UUID) {
        orderId = token.value; // UUID as string
        break;
      }
    }
    
    // ERROR: Missing order ID - return incomplete with helpful message
    if (!orderId) {
      console.log(`❌ Parse Error: Track command missing order ID`);
      return createIncompleteOrderIntent({
        quantity: null,
        item: null,
        missing: ['orderId'],
        raw: this.originalText
      });
    }
    
    return createTrackIntent(orderId);
  }

  /**
   * Parse generic question
   * @returns {Object} GenericQuestionIntent AST
   */
  parseQuestion() {
    // Return original text as the question
    return createGenericQuestionIntent(this.originalText);
  }

  /**
   * Parse unknown/fallback message
   * @returns {Object} UnknownIntent AST
   */
  parseUnknown() {
    return createUnknownIntent(this.originalText, 'no_match');
  }

  // ==================== MAIN ENTRY POINT ====================

  /**
   * Parse the token stream and return an AST
   * 
   * Priority order (first match wins):
   * 1. Greeting
   * 2. Thanks
   * 3. Help
   * 4. Cancel
   * 5. Track
   * 6. Order (complete with quantity and item)
   * 7. Incomplete Order (shows order intent but missing info)
   * 8. Generic Question (forwarded to Gemini/RAG)
   * 9. Unknown
   * 
   * @returns {Object} ParsedMessage AST
   */
  parse() {
    // Empty input
    if (this.isAtEnd()) {
      return createUnknownIntent(this.originalText, 'empty');
    }

    // Try each intent in priority order
    if (this.looksLikeGreeting()) {
      return this.parseGreeting();
    }

    if (this.looksLikeThanks()) {
      return this.parseThanks();
    }

    if (this.looksLikeHelp()) {
      return this.parseHelp();
    }

    if (this.looksLikeCancel()) {
      return this.parseCancel();
    }

    if (this.looksLikeTrack()) {
      return this.parseTrack();
    }

    if (this.looksLikeOrder()) {
      return this.parseOrder();
    }

    // Check for INCOMPLETE ORDER before generic question
    // This catches "I want pizza", "order please", "send me medicine", etc.
    if (this.looksLikeIncompleteOrder()) {
      return this.parseIncompleteOrder();
    }

    if (this.looksLikeQuestion()) {
      return this.parseQuestion();
    }

    // Fallback to unknown
    return this.parseUnknown();
  }
}

/**
 * Main parsing function - entry point for the DSL
 * 
 * @param {string} input - Raw input text to parse
 * @param {Object} options - Parser options
 * @returns {Object} ParsedMessage AST
 * 
 * @example
 * parseMessage("ORDER: 3 x coffee")
 * // Returns: { type: 'order', quantity: 3, item: 'coffee' }
 * 
 * parseMessage("cancel order 123")
 * // Returns: { type: 'cancel', orderId: 123 }
 */
const parseMessage = (input, options = {}) => {
  const debug = options.debug !== false; // default true
  
  // Handle null/undefined
  if (input == null) {
    return createUnknownIntent('', 'null_input');
  }
  
  // Convert to string and trim
  const text = String(input).trim();
  
  // Handle empty input
  if (text.length === 0) {
    return createUnknownIntent('', 'empty');
  }
  
  try {
    // Tokenize
    const tokens = tokenize(text, options);
    
    // Parse
    if (debug) {
      console.log('\n' + '='.repeat(60));
      console.log('🌳 PARSER (Syntactic Analysis)');
      console.log('='.repeat(60));
      console.log(`📥 Parsing ${tokens.length} tokens...`);

      console.log('\n📦 Token tree:');
      console.log(generateParserTree(tokens));

      console.log('\n📈 Parser token graph (DOT format):');
      console.log(generateParserGraph(tokens));
    }
    
    const parser = new Parser(tokens, text);
    const ast = parser.parse();
    
    if (debug) {
      console.log(`\n📤 AST Result:`);
      console.log(`   Type: ${ast.type}`);
      if (ast.quantity !== undefined) console.log(`   Quantity: ${ast.quantity}`);
      if (ast.item !== undefined) console.log(`   Item: "${ast.item}"`);
      if (ast.orderId !== undefined) console.log(`   OrderId: ${ast.orderId}`);
      if (ast.question !== undefined) console.log(`   Question: "${ast.question}"`);
      if (ast.greeting !== undefined) console.log(`   Greeting: "${ast.greeting}"`);
      if (ast.raw !== undefined) console.log(`   Raw: "${ast.raw}"`);
      if (ast.reason !== undefined) console.log(`   Reason: ${ast.reason}`);

      console.log('\n🌳 Constituency-style parse tree (non-terminals vs terminals):');
      console.log(generateParseTree(ast, tokens));
      
      console.log('\n🌴 AST tree:');
      console.log(generateAstTree(ast));

      console.log('\n🌲 AST graph (DOT format):');
      console.log(generateAstGraph(ast));

      console.log('\n🧬 Full pipeline graph (DOT format):');
      console.log(generatePipelineGraph(text, tokens, ast));
    }
    
    return ast;
  } catch (error) {
    // On error, return unknown intent
    console.error('Parse error:', error.message);
    return createUnknownIntent(text, 'parse_error');
  }
};

/**
 * Parse and return both tokens and AST (for debugging)
 * 
 * @param {string} input - Raw input text
 * @returns {Object} { tokens, ast, formatted }
 */
const parseWithDetails = (input) => {
  const text = String(input || '').trim();
  
  try {
    const tokens = tokenize(text);
    const parser = new Parser(tokens, text);
    const ast = parser.parse();
    
    return {
      input: text,
      tokens: tokens.map(t => ({ type: t.type, value: t.value, position: t.position })),
      tokensFormatted: formatTokens(tokens),
      ast: ast
    };
  } catch (error) {
    return {
      input: text,
      error: error.message,
      tokens: [],
      ast: createUnknownIntent(text, 'error')
    };
  }
};

module.exports = {
  Parser,
  ParserError,
  parseMessage,
  parseWithDetails,
  generateParserGraph,
  generateParseTree,
  generateParserTree,
  generateAstGraph,
  generateAstTree
};


