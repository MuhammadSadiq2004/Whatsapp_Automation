# WhatsApp Intent DSL - Grammar Specification

## Overview

This document defines the grammar for a **domain-specific language (DSL)** that parses incoming WhatsApp messages and extracts structured **intents**. The DSL is inspired by the MIT 6.102 "little languages" approach.

## Design Philosophy

- **Regex**: Used at the lexical level to recognize tokens (numbers, words, keywords).
- **Grammar**: Formal rules describing valid message structures.
- **Parser**: Recursive-descent implementation that builds an AST.
- **Interpreter**: Maps AST to backend actions (order service, Gemini fallback).

---

## 1. Intent Taxonomy

The DSL recognizes the following intents:

| Intent | Description | Example Messages |
|--------|-------------|------------------|
| `order` | User wants to place an order | "ORDER: 3 x coffee", "I want 2 burgers" |
| `cancel` | User wants to cancel an order | "cancel order 123", "pls cancel 555" |
| `track` | User wants to track an order | "track 123", "where is order 987?" |
| `help` | User asks for help | "help", "how to order?", "menu" |
| `greeting` | User sends a greeting | "hi", "hello", "hey there" |
| `thanks` | User expresses gratitude | "thanks", "thank you", "thx" |
| `genericQuestion` | Open-ended question | "What are today's offers?" |
| `unknown` | Cannot determine intent | Random/garbled text |

---

## 2. EBNF Grammar

```ebnf
(* Top-level rule *)
Message         ::= OrderMessage
                  | CancelMessage
                  | TrackMessage
                  | HelpMessage
                  | GreetingMessage
                  | ThanksMessage
                  | GenericQuestionMessage
                  | UnknownMessage

(* Order intent *)
OrderMessage    ::= OrderPrefix? Quantity OrderUnit? ItemWords
OrderPrefix     ::= "order" ":"?
                  | "please" "order"
                  | "i" "want"
                  | "i" "need"
                  | "please" "send"
                  | "send" "me"
                  | "give" "me"
                  | "can" "i" "get"
                  | "get" "me"

Quantity        ::= INT
OrderUnit       ::= "x" | "X" | "pcs" | "piece" | "pieces" | "items"
ItemWords       ::= WORD+   (* at least one word for item name *)

(* Cancel intent *)
CancelMessage   ::= CancelPrefix? CancelKeyword OrderKeyword? OrderId
CancelPrefix    ::= "please" | "pls" | "kindly" | "can" "you"
CancelKeyword   ::= "cancel" | "cancle"   (* include common typo *)
OrderKeyword    ::= "order" | "my" "order"
OrderId         ::= INT

(* Track intent *)
TrackMessage    ::= TrackPrefix? TrackKeyword OrderKeyword? OrderId
TrackPrefix     ::= "please" | "pls" | "kindly" | "i" "want" "to" | "can" "you"
TrackKeyword    ::= "track" | "status" | "where" "is" | "check"

(* Help intent *)
HelpMessage     ::= "help"
                  | "how" "to" "order"
                  | "what" "can" "you" "do"
                  | "menu"
                  | "commands"
                  | "options"

(* Greeting intent *)
GreetingMessage ::= "hi" | "hello" | "hey" | "hola" | "salam" | "assalam"
                  | "good" ("morning" | "afternoon" | "evening")

(* Thanks intent *)
ThanksMessage   ::= "thanks" | "thank" "you" | "thx" | "ty" | "thankyou"
                  | "appreciated" | "shukriya"

(* Generic question - forwarded to RAG/Gemini *)
GenericQuestionMessage ::= QuestionPrefix? FreeText "?"
QuestionPrefix  ::= "what" | "how" | "why" | "when" | "where" | "which" | "can"

(* Fallback *)
UnknownMessage  ::= FreeText

(* Terminal definitions *)
FreeText        ::= (WORD | INT | PUNCT)*
WORD            ::= [A-Za-z]+
INT             ::= [0-9]+
PUNCT           ::= [!?.,;:'-]
WS              ::= [ \t\n\r]+   (* whitespace, skipped *)
```

---

## 3. Token Types

| Token | Regex Pattern | Description |
|-------|---------------|-------------|
| `INT` | `/^\d+/` | Integer numbers |
| `WORD` | `/^[A-Za-z]+/` | Words (letters only) |
| `PUNCT` | `/^[!?.,;:'\-]/` | Punctuation |
| `ORDER` | `/^order/i` | Order keyword |
| `CANCEL` | `/^cancl?el?/i` | Cancel keyword (with typo variants) |
| `TRACK` | `/^(track\|status\|check)/i` | Track keywords |
| `WHERE` | `/^where/i` | Where keyword |
| `HELP` | `/^(help\|menu\|commands\|options)/i` | Help keywords |
| `GREETING` | `/^(hi\|hello\|hey\|hola\|salam)/i` | Greeting keywords |
| `THANKS` | `/^(thanks?\|thx\|ty\|shukriya)/i` | Thanks keywords |
| `QUESTION` | `/^(what\|how\|why\|when\|which\|can)/i` | Question words |
| `PLEASE` | `/^(please\|pls\|kindly)/i` | Polite prefixes |
| `WANT` | `/^(want\|need\|get)/i` | Want/need verbs |
| `EOF` | N/A | End of input |

---

## 4. Example Parse Flows

### 4.1 Order Examples

**Input**: `"ORDER: 3 x coffee"`
```
Tokens: ORDER(order) PUNCT(:) INT(3) WORD(x) WORD(coffee) EOF
AST:    { type: 'order', quantity: 3, item: 'coffee' }
```

**Input**: `"I want 2 burgers"`
```
Tokens: WORD(I) WANT(want) INT(2) WORD(burgers) EOF
AST:    { type: 'order', quantity: 2, item: 'burgers' }
```

**Input**: `"please send me 5 pizzas"`
```
Tokens: PLEASE(please) WORD(send) WORD(me) INT(5) WORD(pizzas) EOF
AST:    { type: 'order', quantity: 5, item: 'pizzas' }
```

### 4.2 Cancel Examples

**Input**: `"cancel order 123"`
```
Tokens: CANCEL(cancel) ORDER(order) INT(123) EOF
AST:    { type: 'cancel', orderId: 123 }
```

**Input**: `"pls cancel 555"`
```
Tokens: PLEASE(pls) CANCEL(cancel) INT(555) EOF
AST:    { type: 'cancel', orderId: 555 }
```

### 4.3 Track Examples

**Input**: `"track 123"`
```
Tokens: TRACK(track) INT(123) EOF
AST:    { type: 'track', orderId: 123 }
```

**Input**: `"where is order 999?"`
```
Tokens: WHERE(where) WORD(is) ORDER(order) INT(999) PUNCT(?) EOF
AST:    { type: 'track', orderId: 999 }
```

**Input**: `"status of 555"`
```
Tokens: TRACK(status) WORD(of) INT(555) EOF
AST:    { type: 'track', orderId: 555 }
```

### 4.4 Help Examples

**Input**: `"help"`
```
Tokens: HELP(help) EOF
AST:    { type: 'help' }
```

**Input**: `"how to order?"`
```
Tokens: QUESTION(how) WORD(to) ORDER(order) PUNCT(?) EOF
AST:    { type: 'help' }
```

### 4.5 Generic Question Examples

**Input**: `"What are today's offers?"`
```
Tokens: QUESTION(What) WORD(are) WORD(today) PUNCT(') WORD(s) WORD(offers) PUNCT(?) EOF
AST:    { type: 'genericQuestion', question: "What are today's offers?" }
```

---

## 5. Edge Cases and Decisions

### 5.1 Ambiguity Resolution

**Priority order** (first match wins):
1. Greeting
2. Thanks
3. Help
4. Order
5. Cancel
6. Track
7. Generic Question
8. Unknown

### 5.2 Missing Quantity (STRICT MODE)

**STRICT GRAMMAR RULE**: Quantity is REQUIRED for most order patterns to avoid false positives.

**Input**: `"I need medicine"` or `"I want pizza"`
- **Decision**: NO quantity found → NOT treated as order → forwarded to Gemini
- **Rationale**: Vague messages should be clarified by AI, not auto-ordered

**Input**: `"ORDER: pizza"` (explicit ORDER keyword)
- **Decision**: Explicit ORDER keyword → treat as order with quantity `1`
- **AST**: `{ type: 'order', quantity: 1, item: 'pizza' }`

**Valid order patterns**:
- `"ORDER: 3 x coffee"` → order (explicit keyword)
- `"ORDER: coffee"` → order (explicit keyword, qty=1)
- `"3 x coffee"` → order (has quantity)
- `"I want 2 burgers"` → order (has quantity)
- `"please send 5 pizzas"` → order (has quantity)

**NOT valid orders (→ Gemini)**:
- `"I need medicine"` → no quantity, vague
- `"I want pizza"` → no quantity
- `"send me coffee"` → no quantity
- `"can I get a burger"` → no quantity

### 5.3 Multiple Intents

**Input**: `"order 2 pizzas and cancel 123"`
- **Decision (v1)**: Treat as `unknown`, forward to Gemini
- **Rationale**: Keep parser simple; complex multi-intent handling can be added later

### 5.4 Numbers in Item Names

**Input**: `"order 2 7up"`
- **Parse**: Quantity = 2, Item = "7up"
- This works because we look for INT after quantity position

### 5.5 Common Typos

| Typo | Corrected |
|------|-----------|
| `cancle` | `cancel` |
| `pls` | `please` |
| `plz` | `please` |
| `thx` | `thanks` |
| `ty` | `thank you` |

### 5.6 Case Insensitivity

- All tokenization is **case-insensitive**
- Original case preserved for item names and questions

---

## 6. Integration with Existing System

### 6.1 RAG/Gemini Fallback

The DSL outputs `needsGemini: true` for:
- `genericQuestion` intent (open-ended questions)
- `unknown` intent (unrecognized input)

### 6.2 Order Service Integration

| Intent | Service Call |
|--------|--------------|
| `order` | `orderService.createOrder(userId, { quantity, item })` |
| `cancel` | `orderService.updateOrderStatus(orderId, 'cancelled')` |
| `track` | `orderService.getOrderById(orderId)` |

---

## 7. Future Extensions

- **Multi-language support**: Urdu, Arabic keywords
- **Multi-intent parsing**: Handle compound requests
- **Context awareness**: Remember last order for "cancel my order"
- **Fuzzy matching**: Handle more typos/variants

