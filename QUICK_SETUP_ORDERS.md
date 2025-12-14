# Quick Setup Guide - Orders System

## Step-by-Step Instructions

### 1. Update Database Schema

Open your Supabase project dashboard and run this SQL:

1. Go to **Supabase Dashboard** → **SQL Editor**
2. Click **New Query**
3. Copy and paste the entire content from `backend/ORDERS_TABLE_MIGRATION.sql`
4. Click **Run** to execute

This will:
- ✅ Drop old orders and order_items tables
- ✅ Create new simplified orders table
- ✅ Set up indexes for better performance
- ✅ Configure Row Level Security policies
- ✅ Add auto-update triggers

### 2. Verify Backend is Running

```bash
cd backend
npm run dev
```

The server should start on `http://localhost:3001`

### 3. Verify Frontend is Running

```bash
cd frontend
npm run dev
```

The frontend should start on `http://localhost:3000`

### 4. Test the System

#### A. Create a Test Order via WhatsApp
1. Connect WhatsApp to your chatbot
2. Send a message like: "I want to order 2 laptops"
3. The bot should respond with order confirmation

#### B. View Orders in Dashboard
1. Open browser: `http://localhost:3000/dashboard/orders`
2. You should see the order appear
3. Status should be "Pending"

#### C. Update Order Status
1. Click "Mark as Completed" button
2. Status should change to "Completed"
3. Statistics should update automatically

## Troubleshooting

### Orders Not Showing
**Problem:** Orders page is empty  
**Solution:** 
- Check if `user_uuid` is set in localStorage
- Verify backend is running on port 3001
- Check browser console for errors
- Ensure you're logged in

### Can't Update Status
**Problem:** "Mark as Completed" button not working  
**Solution:**
- Check browser console for errors
- Verify API endpoint is accessible
- Check network tab for failed requests

### Database Errors
**Problem:** SQL migration fails  
**Solution:**
- Make sure you have proper permissions in Supabase
- Check if `uuid-ossp` extension is enabled: `CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`
- Try running migration in smaller chunks

## API Testing with cURL

Test the orders endpoint:

```bash
# Get orders for a user
curl http://localhost:3001/api/chatbot/orders/YOUR_USER_UUID

# Update order status
curl -X PATCH http://localhost:3001/api/chatbot/orders/ORDER_ID/status \
  -H "Content-Type: application/json" \
  -d '{"status": "completed"}'
```

## What Changed?

### Before:
```json
{
  "items": [{"name": "Laptop", "quantity": 2, "price": 1000}],
  "customer": {"name": "John", "phone": "123", "address": "123 St"}
}
```

### After:
```json
{
  "quantity": 2,
  "total_price": 2000,
  "description": "2x Laptop - HP i5 8GB RAM"
}
```

Much simpler! 🎉

## Need Help?

Check these files for reference:
- **Database Schema:** `backend/ORDERS_TABLE_MIGRATION.sql`
- **Full Documentation:** `ORDERS_RESTRUCTURING_SUMMARY.md`
- **Backend API:** `backend/controllers/chatbotController.js`
- **Frontend Page:** `frontend/src/app/dashboard/orders/page.tsx`
