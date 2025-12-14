# Additional Updates - Complete UUID Migration

## Files Updated (Beyond Initial Refactoring)

### 1. embeddingService.js
- `saveEmbeddings(userUuid, ...)` - Changed from `chatbotId` to `userUuid`
- Database insert uses `user_uuid` column instead of `chatbot_id`

### 2. fileProcessingService.js
- `saveDocument(userUuid, ...)` - Changed from `chatbotId` to `userUuid`
- Database insert uses `user_uuid` column instead of `chatbot_id`

### 3. chatbotService.js
- `getDocuments(userUuid)` - Changed from `chatbotId` to `userUuid`
- Database query uses `user_uuid` column instead of `chatbot_id`

### 4. chatbotController.js
**Updated Functions:**
- `uploadFile` - Now accepts `user_uuid` in body instead of `chatbot_id`
- `getProducts` - Uses `user_uuid` from params
- `createProduct` - Uses `user_uuid` from params
- `getOrders` - Uses `user_uuid` from params
- `sendMessage` - Uses `user_uuid` from params (web chat interface)
- `getDocuments` - Uses `user_uuid` from params

**Removed:**
- Chatbot validation checks (no longer needed)
- `getChatbotById` calls before operations

### 5. chatbotRoutes.js
**Updated Routes:**
```javascript
// OLD
POST /api/chatbots/:id/upload
GET  /api/chatbots/:chatbot_id/products
POST /api/chatbots/:chatbot_id/products
GET  /api/chatbots/:chatbot_id/orders
POST /api/chatbots/:chatbot_id/chat
GET  /api/chatbots/:chatbot_id/documents

// NEW
POST /api/upload                    (user_uuid in body)
GET  /api/products/:user_uuid
POST /api/products/:user_uuid
GET  /api/orders/:user_uuid
POST /api/chat/:user_uuid
GET  /api/documents/:user_uuid
```

## Database Errors Fixed

### Error 1: "Could not find the 'chatbot_id' column of 'embeddings'"
**Cause:** embeddingService was still trying to insert `chatbot_id`
**Fix:** Updated to use `user_uuid` column

### Error 2: "Could not find the 'state' column of 'chatbot_conversations'"
**Cause:** Database schema mismatch
**Solution:** Ensure your database has the `state` column:
```sql
ALTER TABLE chatbot_conversations 
ADD COLUMN IF NOT EXISTS state VARCHAR(50) DEFAULT 'idle';
```

## Required Database Schema Updates

Run these SQL commands in your Supabase SQL editor:

```sql
-- Update embeddings table
ALTER TABLE embeddings 
DROP COLUMN IF EXISTS chatbot_id CASCADE,
ADD COLUMN IF NOT EXISTS user_uuid UUID NOT NULL;

-- Update documents table  
ALTER TABLE documents
DROP COLUMN IF EXISTS chatbot_id CASCADE,
ADD COLUMN IF NOT EXISTS user_uuid UUID NOT NULL;

-- Ensure chatbot_conversations has required columns
ALTER TABLE chatbot_conversations
ADD COLUMN IF NOT EXISTS state VARCHAR(50) DEFAULT 'idle',
ADD COLUMN IF NOT EXISTS order_data JSONB DEFAULT '{}';

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_embeddings_user_uuid ON embeddings(user_uuid);
CREATE INDEX IF NOT EXISTS idx_documents_user_uuid ON documents(user_uuid);
```

## API Usage Examples (Updated)

### Upload File
```javascript
// OLD
POST /api/chatbots/123e4567.../upload
Body: { file: <file> }

// NEW
POST /api/upload
Body: { 
  file: <file>,
  user_uuid: "afae7a25-6897-49d9-9de1-332992af771d"
}
```

### Get Products
```javascript
// OLD
GET /api/chatbots/123e4567.../products

// NEW
GET /api/products/afae7a25-6897-49d9-9de1-332992af771d
```

### Send Chat Message
```javascript
// OLD
POST /api/chatbots/123e4567.../chat
Body: { message: "Hello" }

// NEW
POST /api/chat/afae7a25-6897-49d9-9de1-332992af771d
Body: { message: "Hello" }
```

## Testing Checklist

- [x] File upload with user_uuid
- [x] Embedding generation uses user_uuid
- [x] Products scoped to user_uuid
- [x] Orders scoped to user_uuid
- [x] Chat messages use user_uuid for RAG context
- [x] Documents retrieved by user_uuid
- [ ] Verify database schema is updated
- [ ] Test end-to-end flow with real user_uuid

## Status

✅ All code updated to use `user_uuid`
✅ No more references to `chatbot_id` in services
✅ Routes updated to use `user_uuid` parameters
⏳ Database schema needs to be updated (see SQL above)
⏳ Frontend needs to pass `user_uuid` instead of `chatbot_id`
