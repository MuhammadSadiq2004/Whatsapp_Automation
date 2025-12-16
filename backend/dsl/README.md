# WhatsApp Intent DSL

A **domain-specific language (DSL)** for parsing and interpreting WhatsApp messages in the automation system. Inspired by the MIT 6.102 "little languages" approach.

## Overview

This DSL provides a structured way to understand user messages and extract **intents** (order, cancel, track, help, etc.) instead of using ad-hoc `if (text.includes(...))` checks.

### Pipeline

```
Raw Text → [Tokenizer/Regex] → Tokens → [Parser] → AST → [Interpreter] → Action + Reply
```

## Quick Start

```javascript
const { parseAndInterpret } = require('./dsl');

// Basic usage
const result = await parseAndInterpret('ORDER: 3 x coffee', {
  userId: 'user@email.com',
  phoneNumber: '+1234567890',
  services: { orderService } // optional
});

console.log(result.intent);         // { type: 'order', quantity: 3, item: 'coffee' }
console.log(result.action);          // 'CREATE_ORDER'
console.log(result.replySuggestion); // 'Order placed successfully...'
console.log(result.needsGemini);     // false
```

## Supported Intents

| Intent | Examples | Action |
|--------|----------|--------|
| `order` | "ORDER: 3 x coffee", "I want 2 burgers" | Creates order |
| `cancel` | "cancel order 123", "pls cancel 555" | Cancels order |
| `track` | "track 123", "where is order 999" | Tracks order |
| `help` | "help", "menu", "how to order" | Shows help |
| `greeting` | "hi", "hello", "salam" | Greeting response |
| `thanks` | "thanks", "thank you", "thx" | Thanks response |
| `genericQuestion` | "What are today's offers?" | → Gemini/RAG |
| `unknown` | Unrecognized text | → Gemini fallback |

## Module Structure

```
backend/dsl/
├── index.js           # Main entry point
├── grammar.md         # Formal grammar specification
├── ast.js             # AST type definitions
├── tokenizer.js       # Regex-based lexer
├── parser.js          # Recursive-descent parser
├── interpreter.js     # Maps AST to actions
├── tokenizer.test.js  # Tokenizer tests
├── parser.test.js     # Parser tests
├── interpreter.test.js # Interpreter tests
└── README.md          # This file
```

## API Reference

### parseMessage(text)

Parses raw text into an AST.

```javascript
const { parseMessage } = require('./dsl');

const ast = parseMessage('ORDER: 3 x coffee');
// { type: 'order', quantity: 3, item: 'coffee' }
```

### parseWithDetails(text)

Parses and returns both tokens and AST (useful for debugging).

```javascript
const { parseWithDetails } = require('./dsl');

const result = parseWithDetails('ORDER: 3 x coffee');
// {
//   input: 'ORDER: 3 x coffee',
//   tokens: [...],
//   tokensFormatted: 'ORDER(ORDER) PUNCT(:) INT(3) ...',
//   ast: { type: 'order', quantity: 3, item: 'coffee' }
// }
```

### interpretMessage(ast, context)

Interprets an AST and returns an action result.

```javascript
const { parseMessage, interpretMessage } = require('./dsl');

const ast = parseMessage('track 123');
const result = await interpretMessage(ast, {
  userId: 'user@email.com',
  services: { orderService }
});
// {
//   intent: { type: 'track', orderId: 123 },
//   action: 'TRACK_ORDER',
//   replySuggestion: 'Order #123 Status: PENDING...',
//   needsGemini: false,
//   success: true
// }
```

### parseAndInterpret(text, context)

Combines parsing and interpretation in one call.

```javascript
const { parseAndInterpret } = require('./dsl');

const result = await parseAndInterpret('cancel order 456', context);
```

## Integration with Gemini/RAG

The DSL outputs `needsGemini: true` when:
- Intent is `genericQuestion` (open-ended questions)
- Intent is `unknown` (unrecognized input)

**Recommended pattern:**

```javascript
const { parseAndInterpret } = require('./dsl');

async function handleMessage(text, context) {
  const result = await parseAndInterpret(text, context);
  
  if (result.needsGemini) {
    // Forward to Gemini/RAG
    const geminiResponse = await askGemini(text, context);
    return geminiResponse;
  } else {
    // Use DSL response
    return result.replySuggestion;
  }
}
```

## Running Tests

```bash
# Run all tests
node backend/dsl/tokenizer.test.js
node backend/dsl/parser.test.js
node backend/dsl/interpreter.test.js

# Or add to package.json scripts
npm run test:dsl
```

## Grammar

See [grammar.md](./grammar.md) for the complete EBNF grammar specification.

### Token Types

| Token | Pattern | Example |
|-------|---------|---------|
| `INT` | `/^\d+/` | `123` |
| `WORD` | `/^[A-Za-z]+/` | `coffee` |
| `ORDER` | `/^order/i` | `ORDER`, `order` |
| `CANCEL` | `/^cancl?el?/i` | `cancel`, `cancle` |
| `TRACK` | `/^(track\|status\|check)/i` | `track`, `status` |
| `GREETING` | `/^(hi\|hello\|hey\|salam)/i` | `hi`, `hello` |
| ... | ... | ... |

## Examples

### Order Messages

```
"ORDER: 3 x coffee"      → { type: 'order', quantity: 3, item: 'coffee' }
"I want 2 burgers"       → { type: 'order', quantity: 2, item: 'burgers' }
"please send 1 pizza"    → { type: 'order', quantity: 1, item: 'pizza' }
"5x biryani"             → { type: 'order', quantity: 5, item: 'biryani' }
```

### Cancel Messages

```
"cancel order 123"       → { type: 'cancel', orderId: 123 }
"pls cancel 456"         → { type: 'cancel', orderId: 456 }
"cancle my order 789"    → { type: 'cancel', orderId: 789 }  // handles typo
```

### Track Messages

```
"track 123"              → { type: 'track', orderId: 123 }
"where is order 456"     → { type: 'track', orderId: 456 }
"status of 789"          → { type: 'track', orderId: 789 }
```

### Questions (→ Gemini)

```
"What are today's offers?"  → { type: 'genericQuestion', question: "..." }
"Do you have vegan food?"   → { type: 'genericQuestion', question: "..." }
```

## Extending the DSL

### Adding a new intent

1. **Update `ast.js`**: Add new intent type and creator function
2. **Update `tokenizer.js`**: Add new keyword regex if needed
3. **Update `parser.js`**: Add detection (`looksLikeX`) and parsing (`parseX`) methods
4. **Update `interpreter.js`**: Add interpretation logic
5. **Update tests**: Add test cases for new intent
6. **Update `grammar.md`**: Document the grammar rules

### Example: Adding a "refund" intent

```javascript
// ast.js
const IntentType = {
  // ...existing
  REFUND: 'refund'
};

const createRefundIntent = (orderId) => ({
  type: IntentType.REFUND,
  orderId
});

// tokenizer.js - add REFUND token
[TokenType.REFUND, /^refund/i],

// parser.js - add detection and parsing
looksLikeRefund() {
  return this.check(TokenType.REFUND) || /* ... */;
}

parseRefund() {
  // ... parse logic
  return createRefundIntent(orderId);
}

// interpreter.js - add interpretation
const interpretRefund = async (ast, context) => {
  // ... call refundService
};
```

## Design Decisions

1. **Regex for tokenization, not full parsing**: Keeps lexical layer simple
2. **Recursive-descent parser**: Easy to understand and extend
3. **Priority-based intent matching**: Greetings before orders before questions
4. **Gemini fallback**: DSL handles structured intents, Gemini handles everything else
5. **Typo tolerance**: Common typos like "cancle", "pls" are recognized

## Credits

Inspired by MIT 6.102 Software Construction course's "Little Languages" module.

