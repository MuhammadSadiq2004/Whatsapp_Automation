# UUID-Centric WhatsApp Service Refactoring

## Summary of Changes

### 1. Core Philosophy Change
- **Before**: Connection logic depended on `chatbot_id` and database tables (`chatbots` table)
- **After**: Connection logic is **100% file-based** using `user_uuid` and `auth_states/<user_uuid>/` folders

### 2. No Database Dependency for Connections
- Auth state folders are the **ONLY** source of truth for WhatsApp connections
- No queries to `chatbots` table for connection status
- No storing QR codes or connection metadata in database tables

### 3. File-Based Auth State Management
```
auth_states/
├── <user_uuid_1>/
│   ├── creds.json
│   └── app-state-sync-*.json
├── <user_uuid_2>/
│   ├── creds.json
│   └── app-state-sync-*.json
└── ...
```

### 4. 20-Second Connection Timeout with Auto-Reset
- When a connection cannot be established within 20 seconds AND auth_state exists:
  - Delete the auth_state folder
  - Create a new empty auth_state folder
  - Generate a NEW QR code
  - Return QR to frontend
- This applies to:
  - Initial connections with existing auth
  - Reconnection attempts after disconnection
  - Server restart scenarios

### 5. Connection Lifecycle

#### Scenario 1: First Time Connection (No Auth State)
```javascript
Frontend → initializeWhatsAppClient(user_uuid)
Backend → Check: auth_states/<user_uuid>/ exists? NO
Backend → Create folder: auth_states/<user_uuid>/
Backend → Start Baileys (generates QR)
Backend → Return QR to frontend
User → Scans QR
Backend → Connection established → Save creds
Backend → Status: 'active'
```

#### Scenario 2: Reconnection (Auth State Exists)
```javascript
Frontend → initializeWhatsAppClient(user_uuid)
Backend → Check: auth_states/<user_uuid>/ exists? YES
Backend → Load auth from folder
Backend → Start Baileys with existing creds
Backend → Start 20-second timeout timer
Backend → Wait for connection...

IF connection opens within 20s:
  Backend → Clear timeout
  Backend → Status: 'active'
  
IF connection fails/timeout after 20s:
  Backend → Delete auth_states/<user_uuid>/
  Backend → Create new auth_states/<user_uuid>/
  Backend → Generate NEW QR code
  Backend → Return QR to frontend
```

#### Scenario 3: Server Restart
```javascript
Server starts (no auto-connect)
Frontend requests connection for user_uuid
Backend → Follows Scenario 2 (Reconnection logic)
```

### 6. Updated Service Functions

#### whatsappService.js
- `initializeWhatsAppClient(userUuid)` - Initialize/reconnect WhatsApp
- `getQRCode(userUuid)` - Get QR code for scanning
- `disconnectWhatsApp(userUuid)` - Disconnect and delete auth
- `getConnectionStatus(userUuid)` - Get current status
- `sendMessage(userUuid, to, message)` - Send WhatsApp message
- `getUserUuidByWhatsAppNumber(whatsappNumber)` - Lookup user by phone
- `deleteAuthState(userUuid)` - Delete auth folder
- `resetAuthState(userUuid)` - Delete and recreate auth folder
- `authStateExists(userUuid)` - Check if auth folder exists

#### ragService.js
- `retrieveContext(query, userUuid, topK)` - Get RAG context for user
- `searchSimilarChunks(userUuid, queryEmbedding, topK)` - Search embeddings

#### orderService.js
- `createProduct(userUuid, productData)` - Create product for user
- `getProductsByUserUuid(userUuid)` - Get user's products
- `createOrder(userUuid, contactPhone, orderData)` - Create order
- `getOrdersByUserUuid(userUuid)` - Get user's orders

### 7. Database Schema Changes Required

You need to update your database tables to replace `chatbot_id` with `user_uuid`:

```sql
-- embeddings table
ALTER TABLE embeddings 
  DROP COLUMN chatbot_id,
  ADD COLUMN user_uuid UUID NOT NULL;

-- chatbot_conversations table
ALTER TABLE chatbot_conversations
  DROP COLUMN chatbot_id,
  ADD COLUMN user_uuid UUID NOT NULL;

-- chatbot_messages table
ALTER TABLE chatbot_messages
  ADD COLUMN user_uuid UUID;

-- products table
ALTER TABLE products
  DROP COLUMN chatbot_id,
  ADD COLUMN user_uuid UUID NOT NULL;

-- orders table
ALTER TABLE orders
  DROP COLUMN chatbot_id,
  ADD COLUMN user_uuid UUID NOT NULL;

-- Add indexes
CREATE INDEX idx_embeddings_user_uuid ON embeddings(user_uuid);
CREATE INDEX idx_conversations_user_uuid ON chatbot_conversations(user_uuid);
CREATE INDEX idx_messages_user_uuid ON chatbot_messages(user_uuid);
CREATE INDEX idx_products_user_uuid ON products(user_uuid);
CREATE INDEX idx_orders_user_uuid ON orders(user_uuid);
```

### 8. Example Controller Usage

See `EXAMPLE_CONTROLLER.md` for complete controller examples.

### 9. Key Benefits

1. **No Database Coupling**: Connection logic is independent of database
2. **File-Based Truth**: Auth state on disk is the single source of truth
3. **Auto-Recovery**: 20-second timeout automatically recovers from stale auth
4. **Multi-User Support**: Each user has isolated auth state
5. **Scalable**: No chatbot table lookups for connections
6. **Robust**: Automatic QR regeneration on connection failures

### 10. Migration Path

1. ✅ **Backend code updated** (whatsappService.js, ragService.js, orderService.js)
2. ⏳ **Database schema migration** (see SQL above)
3. ⏳ **Controller updates** (use user_uuid instead of chatbot_id)
4. ⏳ **Frontend updates** (pass user_uuid instead of chatbot_id)
5. ⏳ **Migration script** (migrate existing auth_states folders)

### 11. Breaking Changes

- All API endpoints must now accept `user_uuid` instead of `chatbot_id`
- Frontend must provide `user_uuid` for all WhatsApp operations
- Database queries need to use `user_uuid` columns
- Existing auth_state folders need to be renamed from `chatbot-<id>` to `<user_uuid>`

### 12. Testing Checklist

- [ ] First-time connection (no auth) generates QR
- [ ] QR scan successfully connects
- [ ] Server restart reconnects with existing auth
- [ ] Connection timeout triggers auth reset and new QR
- [ ] Multiple users can connect simultaneously
- [ ] Message sending works with user_uuid
- [ ] RAG context retrieval uses user_uuid
- [ ] Orders and products are scoped to user_uuid
