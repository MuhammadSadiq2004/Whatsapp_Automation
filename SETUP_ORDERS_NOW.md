# Orders System - Immediate Setup Instructions

## ⚠️ CRITICAL: You must run the SQL migration first!

The orders table doesn't exist in your database yet. Follow these steps:

### Step 1: Run Database Migration

1. Open **Supabase Dashboard** at https://supabase.com/dashboard
2. Select your project
3. Go to **SQL Editor** (left sidebar)
4. Click **New Query**
5. Open the file: `backend/ORDERS_TABLE_MIGRATION.sql`
6. **Copy ALL the content** from that file
7. **Paste it** into the SQL Editor
8. Click **Run** button

This will create the new orders table with the correct structure.

### Step 2: Set User UUID in Frontend

The orders page needs your user_uuid to display orders. 

**Option A: Set it manually in browser console**
1. Open browser DevTools (F12)
2. Go to Console tab
3. Run this command (replace with your actual UUID):
```javascript
localStorage.setItem('user_uuid', 'YOUR-USER-UUID-HERE')
```

**Option B: Login should set it automatically**
Make sure your login process sets the user_uuid:
```javascript
localStorage.setItem('user_uuid', user.uuid)
```

### Step 3: Verify Setup

1. Backend is running ✅ (on port 3001)
2. Frontend should be running on port 3000
3. Refresh the orders page: http://localhost:3000/dashboard/orders

### Step 4: Test Order Creation

1. Send a WhatsApp message like: "I want to order 2 laptops"
2. The bot should respond with order confirmation
3. The order should appear on the orders page
4. Click "Mark as Completed" to change status

---

## Fixed Issues:

✅ **Duplicate orders problem** - Added message deduplication
   - Each message is now processed only once
   - Duplicate messages are automatically skipped

✅ **Orders page** - Improved error messages
   - Shows clear error if backend is not running
   - Shows error if user is not authenticated
   - Shows console logs for debugging

---

## Troubleshooting

**"User not authenticated"**
→ Run this in browser console:
```javascript
localStorage.setItem('user_uuid', 'YOUR-UUID')
```

**"Cannot connect to server"**
→ Make sure backend is running:
```bash
cd backend
npm run dev
```

**Orders table doesn't exist**
→ Run the SQL migration in Supabase (Step 1 above)

**Still getting duplicate orders?**
→ Restart the backend server to apply the deduplication fix
