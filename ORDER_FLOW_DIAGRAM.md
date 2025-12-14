# Order Flow Diagram

## New Simplified Order Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                     WHATSAPP ORDER FLOW                          │
└─────────────────────────────────────────────────────────────────┘

1. CUSTOMER PLACES ORDER
   ┌──────────────┐
   │  Customer    │  "I want to order 2 laptops"
   │  (WhatsApp)  │─────────────────────────────┐
   └──────────────┘                             │
                                                ▼
2. GEMINI AI PROCESSES                 ┌─────────────────┐
                                       │  WhatsApp       │
                                       │  Service        │
                                       └────────┬────────┘
                                                │
                                                ▼
                                       ┌─────────────────┐
                                       │  Gemini AI      │
                                       │  Analyzes       │
                                       └────────┬────────┘
                                                │
                                                ▼
3. ORDER DETECTION                     ┌─────────────────┐
                                       │  Returns JSON:  │
                                       │  {              │
                                       │   quantity: 2   │
                                       │   total: 2000   │
                                       │   desc: "2x..." │
                                       │  }              │
                                       └────────┬────────┘
                                                │
                                                ▼
4. SAVE TO DATABASE                    ┌─────────────────┐
                                       │  Supabase       │
                                       │  orders table   │
                                       │  status:pending │
                                       └────────┬────────┘
                                                │
                                                ▼
5. CONFIRMATION                        ┌─────────────────┐
   ┌──────────────┐                    │  WhatsApp sends │
   │  Customer    │◄───────────────────│  confirmation   │
   │  receives    │  "Order placed!"   └─────────────────┘
   │  message     │
   └──────────────┘


┌─────────────────────────────────────────────────────────────────┐
│                   DASHBOARD ORDER MANAGEMENT                     │
└─────────────────────────────────────────────────────────────────┘

6. BUSINESS OWNER CHECKS ORDERS
   ┌──────────────┐
   │  Dashboard   │
   │  /orders     │
   └──────┬───────┘
          │
          ▼
   ┌─────────────────┐
   │  API Request    │
   │  GET /orders/   │
   │  {user_uuid}    │
   └────────┬────────┘
            │
            ▼
   ┌─────────────────┐
   │  Fetch from DB  │
   │  WHERE user_uuid│
   │  = ...          │
   └────────┬────────┘
            │
            ▼
   ┌─────────────────────────────────┐
   │  Display Orders:                │
   │  ┌────────────────────────────┐ │
   │  │ Order #abc123              │ │
   │  │ Contact: +92xxx            │ │
   │  │ Desc: 2x Laptop...         │ │
   │  │ Qty: 2  |  Rs. 2000        │ │
   │  │ Status: [Pending]          │ │
   │  │ [Mark as Completed]        │ │
   │  └────────────────────────────┘ │
   └─────────────────────────────────┘


7. UPDATE ORDER STATUS
   ┌──────────────┐
   │  User clicks │
   │  "Mark as    │
   │  Completed"  │
   └──────┬───────┘
          │
          ▼
   ┌─────────────────┐
   │  API Request    │
   │  PATCH /orders/ │
   │  {order_id}/    │
   │  status         │
   └────────┬────────┘
            │
            ▼
   ┌─────────────────┐
   │  Update DB      │
   │  SET status =   │
   │  'completed'    │
   └────────┬────────┘
            │
            ▼
   ┌─────────────────┐
   │  UI Updates     │
   │  Status badge   │
   │  → Completed    │
   └─────────────────┘
```

## Database Schema

```sql
┌─────────────────────────────────────┐
│           orders TABLE              │
├─────────────────────────────────────┤
│ id            UUID       [PK]       │
│ user_uuid     UUID       [FK]       │ ← Business owner
│ contact       VARCHAR    [NOT NULL] │ ← Customer phone
│ quantity      INTEGER    [NOT NULL] │ ← Total items
│ total_price   DECIMAL    [NOT NULL] │ ← Total amount
│ description   TEXT       [NOT NULL] │ ← Product details
│ status        VARCHAR    [NOT NULL] │ ← pending/completed
│ created_at    TIMESTAMP             │
│ updated_at    TIMESTAMP             │
└─────────────────────────────────────┘

Indexes:
  - idx_orders_user_uuid (user_uuid)
  - idx_orders_status (status)
  - idx_orders_created_at (created_at DESC)
  - idx_orders_contact (contact)
```

## Order Status States

```
┌─────────┐                ┌───────────┐
│ pending │──────────────► │ completed │
└─────────┘                └───────────┘
   (New order)              (Fulfilled)
   
   Yellow badge             Green badge
```

## API Endpoints

```
┌──────────────────────────────────────────────────┐
│                  API Routes                      │
├──────────────────────────────────────────────────┤
│                                                  │
│  GET  /api/chatbot/orders/:user_uuid             │
│       → Fetch all orders for user                │
│       ← { success, count, data: [...] }          │
│                                                  │
│  PATCH /api/chatbot/orders/:order_id/status      │
│       → { status: "completed" }                  │
│       ← { success, message, data: {...} }        │
│                                                  │
└──────────────────────────────────────────────────┘
```

## Order JSON Structure

### Gemini AI Returns:
```json
{
  "order": {
    "quantity": 2,
    "total_price": 2000.00,
    "description": "2x Laptop - HP Pavilion i5 8GB RAM 256GB SSD"
  }
}
```

### Database Stores:
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "user_uuid": "123e4567-e89b-12d3-a456-426614174000",
  "contact": "+923001234567",
  "quantity": 2,
  "total_price": 2000.00,
  "description": "2x Laptop - HP Pavilion i5 8GB RAM 256GB SSD",
  "status": "pending",
  "created_at": "2025-12-14T10:30:00Z",
  "updated_at": "2025-12-14T10:30:00Z"
}
```

### Frontend Displays:
```
┌────────────────────────────────────────┐
│ 📦 Order #550e8400                     │
│ 📞 Contact: +923001234567              │
│ 📝 2x Laptop - HP Pavilion i5 8GB...  │
│ 📊 Quantity: 2                         │
│ 💰 Total: Rs. 2000.00                  │
│ 🔖 Status: [Pending]                   │
│                                        │
│ [✓ Mark as Completed]                  │
└────────────────────────────────────────┘
```

## Component Interaction

```
Frontend (React)
    │
    ├─ useEffect() → fetchOrders()
    │                     │
    │                     ▼
    │              GET /api/chatbot/orders/:user_uuid
    │                     │
    │                     ▼
    │              Backend Controller
    │                     │
    │                     ▼
    │              Order Service
    │                     │
    │                     ▼
    │              Supabase Query
    │                     │
    │                     ▼
    │              Returns Order Array
    │                     │
    │◄────────────────────┘
    │
    ├─ Display orders in UI
    │
    ├─ User clicks button
    │
    ├─ updateOrderStatus(id, 'completed')
    │                     │
    │                     ▼
    │              PATCH /api/chatbot/orders/:id/status
    │                     │
    │                     ▼
    │              Backend Controller
    │                     │
    │                     ▼
    │              Order Service
    │                     │
    │                     ▼
    │              Supabase UPDATE
    │                     │
    │                     ▼
    │              Returns Updated Order
    │                     │
    │◄────────────────────┘
    │
    └─ Update local state → Re-render
```
