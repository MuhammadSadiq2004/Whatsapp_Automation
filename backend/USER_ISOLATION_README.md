# User Data Isolation Implementation

## Overview
This document explains how user data isolation is implemented in the WhatsApp Automation system. **Every user's data (embeddings, orders, products, conversations) is strictly isolated using `user_uuid`** to ensure privacy and security.

## Core Principle
🔒 **Data Isolation**: Each user can ONLY access their own data. No user can see another user's:
- Embeddings (product catalogs, documents)
- Orders
- Products
- Conversations
- Messages

## Database Schema

### User Identification
- **Primary Key**: `users.id` (BIGINT) - This is the `user_uuid` used throughout the system
- **Alternative**: `users.email` - Can also be used as a unique identifier

### Tables with User Isolation

#### 1. **embeddings** Table
```sql
CREATE TABLE embeddings (
  id UUID PRIMARY KEY,
  user_uuid BIGINT REFERENCES users(id), -- ✅ User isolation
  chatbot_id UUID REFERENCES chatbots(id),
  document_id UUID REFERENCES documents(id),
  content TEXT,
  chunk_index INTEGER,
  embedding vector(384),
  metadata JSONB,
  created_at TIMESTAMPTZ
);
```
**Index**: `idx_embeddings_user_uuid` for fast filtering

#### 2. **orders** Table
```sql
CREATE TABLE orders (
  id UUID PRIMARY KEY,
  user_uuid BIGINT REFERENCES users(id), -- ✅ User isolation
  chatbot_id UUID REFERENCES chatbots(id),
  contact TEXT,
  status TEXT,
  quantity INTEGER,
  total_price NUMERIC(10, 2),
  description TEXT,
  created_at TIMESTAMPTZ
);
```
**Index**: `idx_orders_user_uuid` for fast filtering

#### 3. **products** Table
```sql
CREATE TABLE products (
  id UUID PRIMARY KEY,
  user_uuid BIGINT REFERENCES users(id), -- ✅ User isolation
  chatbot_id UUID REFERENCES chatbots(id),
  name TEXT,
  description TEXT,
  price NUMERIC(10, 2),
  stock_quantity INTEGER,
  created_at TIMESTAMPTZ
);
```
**Index**: `idx_products_user_uuid` for fast filtering

#### 4. **chatbot_conversations** Table
```sql
CREATE TABLE chatbot_conversations (
  id UUID PRIMARY KEY,
  user_uuid BIGINT REFERENCES users(id), -- ✅ User isolation
  chatbot_id UUID REFERENCES chatbots(id),
  contact_phone TEXT,
  conversation_state TEXT,
  order_data JSONB,
  last_message_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
);
```
**Index**: `idx_chatbot_conversations_user_uuid` for fast filtering

#### 5. **chatbot_messages** Table
```sql
CREATE TABLE chatbot_messages (
  id UUID PRIMARY KEY,
  user_uuid BIGINT REFERENCES users(id), -- ✅ User isolation
  conversation_id UUID REFERENCES chatbot_conversations(id),
  direction TEXT,
  body TEXT,
  intent TEXT,
  created_at TIMESTAMPTZ
);
```
**Index**: `idx_chatbot_messages_user_uuid` for fast filtering

#### 6. **documents** Table
```sql
CREATE TABLE documents (
  id UUID PRIMARY KEY,
  user_uuid BIGINT REFERENCES users(id), -- ✅ User isolation
  chatbot_id UUID REFERENCES chatbots(id),
  file_name TEXT,
  file_type TEXT,
  status TEXT,
  created_at TIMESTAMPTZ
);
```
**Index**: `idx_documents_user_uuid` for fast filtering

## How It Works

### 1. RAG Search (Embeddings)
When a user sends a query, the system:

```javascript
// ✅ CORRECT: Filter embeddings by user_uuid
const searchSimilarChunks = async (userUuid, queryEmbedding, topK = 5) => {
  const { data } = await supabase
    .from('embeddings')
    .select('*')
    .eq('user_uuid', userUuid); // Only this user's embeddings
  // ... similarity calculations
};
```

**Result**: User A can ONLY search their own product catalog, never seeing User B's products.

### 2. Order Management
When creating or fetching orders:

```javascript
// ✅ CORRECT: Always include user_uuid
const createOrder = async (userUuid, contactPhone, orderData) => {
  await supabase
    .from('orders')
    .insert([{
      user_uuid: userUuid, // Associate with user
      contact: contactPhone,
      // ... other fields
    }]);
};

const getOrdersByUserUuid = async (userUuid) => {
  const { data } = await supabase
    .from('orders')
    .select('*')
    .eq('user_uuid', userUuid); // Only this user's orders
  return data;
};
```

**Result**: User A can ONLY see their own orders, never User B's orders.

### 3. Message Flow
When a WhatsApp message arrives:

```javascript
// 1. System identifies user_uuid from WhatsApp connection
const handleIncomingMessage = async (userUuid, { from, body }) => {
  
  // 2. RAG search uses user_uuid to filter embeddings
  const ragResult = await ragService.retrieveContext(body, userUuid);
  
  // 3. Orders are created with user_uuid
  await createOrder(userUuid, contactPhone, orderData);
  
  // 4. Conversation is linked to user_uuid
  const conversation = await getOrCreateConversation(userUuid, contactPhone);
};
```

**Result**: All operations are scoped to the specific user.

## Migration Script

Run the migration to add user_uuid to all tables:

```bash
# Execute the migration
psql -d your_database -f backend/USER_ISOLATION_MIGRATION.sql
```

This will:
1. Add `user_uuid` columns to all tables
2. Create indexes for performance
3. Backfill existing data from `chatbots.user_id`
4. Create triggers to auto-populate `user_uuid`

## Database Triggers

The migration creates automatic triggers to set `user_uuid`:

```sql
-- Example: Auto-set user_uuid when inserting embeddings
CREATE TRIGGER trigger_set_embedding_user_uuid
  BEFORE INSERT ON embeddings
  FOR EACH ROW
  EXECUTE FUNCTION set_embedding_user_uuid();
```

This ensures that even if code forgets to set `user_uuid`, the database will automatically populate it from the `chatbot_id` relationship.

## Security Checklist

When adding new features, ensure:

✅ **All queries filter by `user_uuid`**
```javascript
// ✅ GOOD
.select('*').eq('user_uuid', userUuid)

// ❌ BAD - No user filter!
.select('*')
```

✅ **All inserts include `user_uuid`**
```javascript
// ✅ GOOD
.insert([{ user_uuid: userUuid, ...data }])

// ❌ BAD - Missing user_uuid!
.insert([{ ...data }])
```

✅ **API endpoints validate user ownership**
```javascript
// ✅ GOOD - Check user owns the resource
const order = await getOrderById(orderId);
if (order.user_uuid !== req.user.id) {
  return res.status(403).json({ error: 'Forbidden' });
}

// ❌ BAD - No ownership check!
const order = await getOrderById(orderId);
return res.json(order);
```

## Testing User Isolation

### Test 1: RAG Search
```javascript
// User 1 uploads products
await uploadDocument(user1_uuid, 'products1.json');

// User 2 uploads products
await uploadDocument(user2_uuid, 'products2.json');

// User 1 searches
const results1 = await ragService.retrieveContext('laptop', user1_uuid);
// Should only return User 1's products ✅

// User 2 searches
const results2 = await ragService.retrieveContext('laptop', user2_uuid);
// Should only return User 2's products ✅
```

### Test 2: Orders
```javascript
// User 1 creates order
const order1 = await createOrder(user1_uuid, '+1234567890', orderData);

// User 2 tries to access User 1's order
const orders2 = await getOrdersByUserUuid(user2_uuid);
// Should NOT include order1 ✅
```

## Common Issues & Solutions

### Issue 1: "No embeddings found"
**Cause**: Embeddings were saved without `user_uuid`

**Solution**: 
```javascript
// Always pass user_uuid when saving embeddings
await embeddingService.saveEmbeddings(
  userUuid,  // ✅ Include this!
  documentId,
  chunks,
  embeddings
);
```

### Issue 2: "User sees wrong orders"
**Cause**: Query not filtering by `user_uuid`

**Solution**:
```javascript
// Always filter by user_uuid
const orders = await supabase
  .from('orders')
  .select('*')
  .eq('user_uuid', userUuid); // ✅ Add this filter!
```

### Issue 3: "Cross-user data leak"
**Cause**: Missing user validation in API

**Solution**:
```javascript
// Validate user owns the resource
const resource = await getResourceById(id);
if (resource.user_uuid !== currentUser.id) {
  throw new Error('Unauthorized');
}
```

## Performance Considerations

All user-filtered queries use indexes:
- `idx_embeddings_user_uuid`
- `idx_orders_user_uuid`
- `idx_products_user_uuid`
- `idx_chatbot_conversations_user_uuid`
- `idx_chatbot_messages_user_uuid`

These indexes ensure fast queries even with millions of records.

## Summary

🔐 **User Isolation Guarantee**:
- ✅ Each user has their own isolated embeddings
- ✅ Each user has their own isolated orders
- ✅ Each user has their own isolated products
- ✅ Each user has their own isolated conversations
- ✅ Database triggers ensure `user_uuid` is always set
- ✅ Indexes ensure fast performance

**When a query comes in**:
1. System identifies `user_uuid` from the request/connection
2. All database queries filter by `user_uuid`
3. RAG searches only that user's embeddings
4. Orders show only that user's orders
5. No cross-user data access is possible

This ensures complete data privacy and security! 🔒
