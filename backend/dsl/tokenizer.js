/**
 * Tokenizer (Lexer) for WhatsApp Intent DSL
 * 
 * This module breaks input text into tokens using regex patterns.
 * Inspired by MIT 6.102 "little languages" approach.
 * 
 * Pipeline: Raw Text -> [Tokenizer] -> Token Array -> [Parser] -> AST
 */

/**
 * Token Types
 * Each token type corresponds to a lexical category in our grammar.
 * 
 * IMPORTANT: All keywords must be defined here, NOT as string comparisons in parser.
 * This ensures strict compliance with little language principles.
 */
const TokenType = {
  // ==================== STRUCTURAL TOKENS ====================
  INT: 'INT',           // Numbers: 1, 2, 123, etc.
  UUID: 'UUID',         // UUIDs: 68a02f8d-a900-44ca-a2f7-3d454958b0a3
  WORD: 'WORD',         // Generic words (catch-all)
  PUNCT: 'PUNCT',       // Punctuation: !, ?, ., etc.
  
  // ==================== INTENT KEYWORDS ====================
  ORDER: 'ORDER',       // "order"
  CANCEL: 'CANCEL',     // "cancel", "cancle" (typo)
  TRACK: 'TRACK',       // "track", "status", "check"
  HELP: 'HELP',         // "help", "menu", "commands"
  GREETING: 'GREETING', // "hi", "hello", "hey", etc.
  THANKS: 'THANKS',     // "thanks", "thank", "thx", etc.
  
  // ==================== QUESTION/INFO KEYWORDS ====================
  QUESTION: 'QUESTION', // "what", "how", "why", etc.
  INFO: 'INFO',         // "details", "price", "description", "info", etc.
  
  // ==================== ACTION VERBS ====================
  WANT: 'WANT',         // "want", "like"
  NEED: 'NEED',         // "need" (separate from WANT for stricter parsing)
  BUY: 'BUY',           // "buy", "purchase"
  SEND: 'SEND',         // "send"
  GIVE: 'GIVE',         // "give"
  GET: 'GET',           // "get"
  PLACE: 'PLACE',       // "place" (as in "place order")
  TELL: 'TELL',         // "tell"
  SHOW: 'SHOW',         // "show"
  KNOW: 'KNOW',         // "know"
  
  // ==================== PREPOSITIONS & PRONOUNS ====================
  WHERE: 'WHERE',       // "where"
  PLEASE: 'PLEASE',     // "please", "pls", "kindly"
  CAN: 'CAN',           // "can"
  I: 'I',               // "i" (pronoun)
  ME: 'ME',             // "me" (object pronoun)
  MY: 'MY',             // "my"
  IS: 'IS',             // "is"
  TO: 'TO',             // "to"
  OF: 'OF',             // "of"
  FOR: 'FOR',           // "for"
  YOU: 'YOU',           // "you"
  THE: 'THE',           // "the"
  A: 'A',               // "a", "an"
  SOME: 'SOME',         // "some"
  
  // ==================== ORDER UNITS ====================
  X: 'X',               // "x" (multiplier)
  UNIT: 'UNIT',         // "pcs", "piece", "pieces", "items", "units"
  
  // ==================== CONTROL TOKENS ====================
  EOF: 'EOF'            // End of input
};

/**
 * Token specification table
 * Each entry: [TokenType | null, RegExp]
 * null type means skip (e.g., whitespace)
 * 
 * IMPORTANT ORDER:
 * 1. Whitespace (skip)
 * 2. UUID (before INT)
 * 3. INT (numbers)
 * 4. Multi-word keywords (before single-word)
 * 5. Single-word keywords (alphabetically grouped)
 * 6. Punctuation
 * 7. Generic WORD (catch-all, MUST BE LAST)
 */
const tokenSpecs = [
  // ==================== SKIP WHITESPACE ====================
  [null, /^\s+/],
  
  // ==================== STRUCTURAL TOKENS ====================
  // UUID (must come before INT to catch full UUIDs)
  [TokenType.UUID, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i],
  
  // Numbers
  [TokenType.INT, /^\d+/],
  
  // ==================== INTENT KEYWORDS ====================
  [TokenType.ORDER, /^order/i],
  [TokenType.CANCEL, /^cancl?e?l/i],                    // cancel, cancle, cancl
  [TokenType.TRACK, /^(track|status|check)/i],
  [TokenType.HELP, /^(help|menu|commands?|options?)/i],
  [TokenType.GREETING, /^(hi|hello|hey|hola|salam|assalam|asalam|good)/i],
  [TokenType.THANKS, /^(thanks?|thankyou|thx|ty|shukriya|shukria|appreciated)/i],
  
  // ==================== QUESTION/INFO KEYWORDS ====================
  [TokenType.QUESTION, /^(what|how|why|when|which)/i],
  [TokenType.INFO, /^(details?|description|price|cost|info|information|about|available|availability|stock|ingredients?|features?|specs?)/i],
  
  // ==================== ACTION VERBS ====================
  [TokenType.WANT, /^(want|like)/i],
  [TokenType.NEED, /^need/i],
  [TokenType.BUY, /^(buy|purchase)/i],
  [TokenType.SEND, /^send/i],
  [TokenType.GIVE, /^give/i],
  [TokenType.GET, /^get/i],
  [TokenType.PLACE, /^place/i],
  [TokenType.TELL, /^tell/i],
  [TokenType.SHOW, /^show/i],
  [TokenType.KNOW, /^know/i],
  
  // ==================== PREPOSITIONS & PRONOUNS ====================
  [TokenType.WHERE, /^where/i],
  [TokenType.PLEASE, /^(please|pls|plz|kindly)/i],
  [TokenType.CAN, /^can/i],
  [TokenType.I, /^i(?![a-z])/i],                        // "i" not followed by letter
  [TokenType.ME, /^me(?![a-z])/i],                      // "me" not followed by letter
  [TokenType.MY, /^my/i],
  [TokenType.IS, /^is/i],
  [TokenType.TO, /^to(?![a-z])/i],                      // "to" not followed by letter
  [TokenType.OF, /^of(?![a-z])/i],                      // "of" not followed by letter
  [TokenType.FOR, /^for(?![a-z])/i],                    // "for" not followed by letter
  [TokenType.YOU, /^you/i],
  [TokenType.THE, /^the(?![a-z])/i],                    // "the" not followed by letter
  [TokenType.A, /^an?(?![a-z])/i],                      // "a" or "an" not followed by letter
  [TokenType.SOME, /^some/i],
  
  // ==================== ORDER UNITS ====================
  [TokenType.X, /^x(?![a-z])/i],                        // "x" not followed by letter
  [TokenType.UNIT, /^(pcs|pieces?|items?|units?)/i],
  
  // ==================== PUNCTUATION ====================
  [TokenType.PUNCT, /^[!?.,;:'\-@#$%^&*()]/],
  
  // ==================== CATCH-ALL (MUST BE LAST) ====================
  [TokenType.WORD, /^[A-Za-z]+/],
];

/**
 * Token class representing a single token
 */
class Token {
  /**
   * @param {string} type - Token type from TokenType enum
   * @param {string} value - Original matched text
   * @param {number} position - Position in input string
   */
  constructor(type, value, position) {
    this.type = type;
    this.value = value;
    this.position = position;
  }

  /**
   * String representation for debugging
   */
  toString() {
    return `${this.type}(${this.value})@${this.position}`;
  }
}

/**
 * Tokenizer error class
 */
class TokenizerError extends Error {
  constructor(message, position, input) {
    super(message);
    this.name = 'TokenizerError';
    this.position = position;
    this.input = input;
  }
}

/**
 * Tokenizes input text into an array of tokens
 * 
 * @param {string} input - Raw input text to tokenize
 * @param {Object} options - Tokenization options
 * @param {number} options.maxLength - Maximum input length (default: 500)
 * @param {boolean} options.strict - Throw on unknown chars (default: false)
 * @param {boolean} options.debug - Enable debug logging (default: false)
 * @returns {Token[]} Array of tokens ending with EOF
 * @throws {TokenizerError} If input is invalid or too long
 * 
 * @example
 * tokenize("ORDER: 3 x coffee")
 * // Returns: [
 * //   Token(ORDER, "ORDER", 0),
 * //   Token(PUNCT, ":", 5),
 * //   Token(INT, "3", 7),
 * //   Token(X, "x", 9),
 * //   Token(WORD, "coffee", 11),
 * //   Token(EOF, "", 17)
 * // ]
 */
const tokenize = (input, options = {}) => {
  const { maxLength = 500, strict = false, debug = true } = options;
  
  if (debug) {
    console.log('\n' + '='.repeat(60));
    console.log('🔤 TOKENIZER (Lexical Analysis)');
    console.log('='.repeat(60));
    console.log(`📥 Input: "${input}"`);
  }
  
  // Validate input
  if (typeof input !== 'string') {
    throw new TokenizerError('Input must be a string', 0, input);
  }
  
  if (input.length === 0) {
    return [new Token(TokenType.EOF, '', 0)];
  }
  
  if (input.length > maxLength) {
    throw new TokenizerError(
      `Input too long (${input.length} > ${maxLength})`,
      maxLength,
      input
    );
  }
  
  const tokens = [];
  let pos = 0;
  
  while (pos < input.length) {
    let matched = false;
    const remaining = input.slice(pos);
    
    // Try each token spec in order
    for (const [type, regex] of tokenSpecs) {
      const match = regex.exec(remaining);
      
      if (match && match.index === 0) {
        matched = true;
        const value = match[0];
        
        // Skip null types (whitespace)
        if (type !== null) {
          tokens.push(new Token(type, value, pos));
        }
        
        pos += value.length;
        break;
      }
    }
    
    // Handle unmatched characters
    if (!matched) {
      const char = input[pos];
      
      if (strict) {
        throw new TokenizerError(
          `Unexpected character '${char}' at position ${pos}`,
          pos,
          input
        );
      }
      
      // Non-strict: skip emojis and unknown characters
      // Check if it's a multi-byte character (emoji)
      const codePoint = input.codePointAt(pos);
      if (codePoint > 0xFFFF) {
        // Skip surrogate pair (emoji)
        pos += 2;
      } else {
        // Skip single character
        pos += 1;
      }
    }
  }
  
  // Add EOF token
  tokens.push(new Token(TokenType.EOF, '', pos));
  
  if (debug) {
    console.log(`📤 Tokens (${tokens.length}):`)
    tokens.forEach((t, i) => {
      if (t.type !== TokenType.EOF) {
        console.log(`   [${i}] ${t.type.padEnd(10)} = "${t.value}" (pos: ${t.position})`);
      }
    });
    console.log(`   [${tokens.length - 1}] EOF`);
  }
  
  return tokens;
};

/**
 * Formats token array for debugging
 * 
 * @param {Token[]} tokens - Array of tokens
 * @returns {string} Human-readable token string
 */
const formatTokens = (tokens) => {
  return tokens
    .filter(t => t.type !== TokenType.EOF)
    .map(t => t.toString())
    .join(' ');
};

/**
 * Checks if a token is a keyword type (not WORD, INT, UUID, PUNCT, or EOF)
 * 
 * @param {Token} token - Token to check
 * @returns {boolean} True if token is a keyword
 */
const isKeyword = (token) => {
  const nonKeywords = [TokenType.WORD, TokenType.INT, TokenType.UUID, TokenType.PUNCT, TokenType.EOF];
  return !nonKeywords.includes(token.type);
};

/**
 * Checks if a token represents an order intent keyword
 * 
 * @param {Token} token - Token to check
 * @returns {boolean} True if token is an order-related keyword
 */
const isOrderKeyword = (token) => {
  return [TokenType.ORDER, TokenType.WANT, TokenType.NEED, TokenType.BUY, 
          TokenType.SEND, TokenType.GIVE, TokenType.GET, TokenType.PLACE].includes(token.type);
};

/**
 * Checks if a token represents an information request keyword
 * 
 * @param {Token} token - Token to check
 * @returns {boolean} True if token is an info keyword
 */
const isInfoKeyword = (token) => {
  return [TokenType.INFO, TokenType.QUESTION, TokenType.TELL, 
          TokenType.SHOW, TokenType.KNOW].includes(token.type);
};

/**
 * Gets the lowercase value of a token
 * 
 * @param {Token} token - Token
 * @returns {string} Lowercase value
 */
const getLowerValue = (token) => {
  return token.value.toLowerCase();
};

module.exports = {
  TokenType,
  Token,
  TokenizerError,
  tokenize,
  formatTokens,
  isKeyword,
  isOrderKeyword,
  isInfoKeyword,
  getLowerValue
};

