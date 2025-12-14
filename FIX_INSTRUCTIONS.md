# Fix Instructions - UUID to Email Migration

## Issues to Fix:
1. ✅ Database UUID type error - columns are UUID but storing email strings
2. ✅ Orders not showing in frontend
3. ✅ WhatsApp messages not sending after order placement

---

## STEP 1: Run Database Migration (CRITICAL - Do This First!)

### Go to Supabase Dashboard → SQL Editor and run:

```sql
-- Change all user_uuid columns from UUID to TEXT
ALTER TABLE chatbot_conversations ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;
ALTER TABLE chatbot_messages ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;
ALTER TABLE orders ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;
ALTER TABLE embeddings ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;
ALTER TABLE products ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;
ALTER TABLE documents ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;
```

### Verify the migration worked:
```sql
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE column_name = 'user_uuid' AND table_schema = 'public'
ORDER BY table_name;
```

**Expected result:** All `user_uuid` columns should show `data_type = 'text'`

---

## STEP 2: Clear Old WhatsApp Sessions

Since WhatsApp sockets were initialized with old UUIDs, you need to reconnect:

### Option A: Restart Backend
```bash
# Stop your backend (Ctrl+C)
# Delete auth session folder
rm -rf backend/.wwebjs_auth  # or manually delete the folder

# Start backend again
npm run dev
```

### Option B: Force Reconnect via API
- Go to dashboard → Chatbot page
- Click "Disconnect" (if available)
- Scan QR code again with your WhatsApp

---

## STEP 3: Test the Flow

### Test 1: Login
1. Login with your email
2. Check browser console - should see: `User email from storage: your@email.com`

### Test 2: File Upload
1. Go to Upload page
2. Upload a CSV/JSON file
3. Check backend logs - should see: `Saving to user_uuid: your@email.com`

### Test 3: Order Placement
1. Send message via WhatsApp: "I want 2 headphones"
2. Backend should:
   - Create order with `user_uuid = your@email.com`
   - Send confirmation message back

### Test 4: View Orders
1. Go to Orders page in dashboard
2. Should see your orders
3. Check browser console: `Fetching orders for user: your@email.com`

---

## STEP 4: Verify Database

Check that orders are being saved with email:

```sql
SELECT user_uuid, contact, description, total_price, created_at
FROM orders
ORDER BY created_at DESC
LIMIT 10;
```

**Expected:** `user_uuid` column should show email addresses like `user@example.com`

---

## Common Errors After Migration:

### Error: "WhatsApp client not ready"
**Solution:**
- Clear auth sessions folder: `backend/.wwebjs_auth`
- Restart backend
- Reconnect WhatsApp by scanning QR code

### Error: "No orders found"
**Solution:**
- Check database - old orders might have UUID in `user_uuid`
- New orders will use email
- You can manually update old orders:
```sql
-- Example: Update old orders to use email
UPDATE orders
SET user_uuid = 'your@email.com'
WHERE user_uuid = 'old-uuid-here';
```

### Error: "invalid input syntax for type uuid"
**Solution:**
- Migration wasn't run successfully
- Re-run STEP 1 SQL commands
- Make sure you're in the correct Supabase project

---

## File Changes Summary:

### Frontend (Already Done ✅):
- `login/page.tsx` - Removed user_uuid localStorage
- `dashboard/orders/page.tsx` - Uses email from user object
- `dashboard/upload/page.tsx` - Uses email for file uploads
- `dashboard/chatbot/page.tsx` - Uses email for products
- `dashboard/products/page.tsx` - Uses email
- `dashboard/chat-demo/page.tsx` - Uses email

### Backend (Already Done ✅):
- `services/orderService.js` - Queries by email
- `services/whatsappService.js` - Stores orders with email
- `services/embeddingService.js` - Stores embeddings with email

---

## Testing Checklist:

- [ ] Run SQL migration in Supabase
- [ ] Verify column types changed to TEXT
- [ ] Clear WhatsApp auth sessions
- [ ] Restart backend server
- [ ] Login and check localStorage has user with email
- [ ] Upload file and verify embeddings saved with email
- [ ] Send WhatsApp order and verify it's saved with email
- [ ] Check Orders page shows orders for logged-in user
- [ ] Verify WhatsApp confirmation message is sent

---

## Need Help?

If issues persist:
1. Check backend console logs for errors
2. Check browser console for frontend errors
3. Verify Supabase tables have TEXT columns for user_uuid
4. Ensure WhatsApp is properly connected (scan QR code)

