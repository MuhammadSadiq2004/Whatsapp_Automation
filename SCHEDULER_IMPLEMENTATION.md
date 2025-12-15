# Scheduler Module Implementation Guide

## Summary of Changes

### Files Created:
1. `backend/SCHEDULER_MIGRATION.sql` - SQL migrations for users and schedules tables
2. `backend/services/schedulerService.js` - Business logic for scheduling
3. `backend/controllers/schedulerController.js` - API handlers
4. `backend/routes/schedulerRoutes.js` - API routes
5. `frontend/src/app/dashboard/scheduler/page.tsx` - Main scheduler dashboard
6. `frontend/src/app/dashboard/scheduler/create/page.tsx` - Create schedule page
7. `frontend/src/app/dashboard/scheduler/messages/page.tsx` - View/manage scheduled messages

### Files Modified:
1. `backend/server.js` - Added scheduler routes and scheduler job
2. `backend/controllers/registerController.js` - Added moduleType support
3. `backend/services/registerService.js` - Save module_type to database
4. `backend/controllers/loginController.js` - Return moduleType on login
5. `backend/services/whatsappService.js` - Handle "get jid" command for groups
6. `frontend/src/app/signup/page.tsx` - Added module type selection (Chatbot/Scheduler)
7. `frontend/src/app/login/page.tsx` - Redirect based on moduleType
8. `frontend/src/components/dashboard/DashboardLayout.tsx` - Dynamic sidebar based on moduleType
9. `frontend/src/components/Icons.tsx` - Added ArrowLeft, Send, Paperclip icons

---

## Part 1 — Signup Change (Users Table)

### What Column to Add

| Column Name | Data Type | Default | Nullable |
|-------------|-----------|---------|----------|
| `module_type` | `VARCHAR(20)` | `'chatbot'` | `NO` |

### Why We Are Adding This Column

**Simple Explanation:** We need to know what feature each user wants to use. When a user signs up, they choose either "Chatbot" (automated WhatsApp responses) or "Scheduler" (schedule messages to send later). We store this choice in `module_type` so we know which dashboard/UI to show them every time they log in.

### SQL ALTER TABLE Query

```sql
-- Add module_type column to users table
ALTER TABLE users 
ADD COLUMN module_type VARCHAR(20) NOT NULL DEFAULT 'chatbot';

-- Add constraint to allow only valid values
ALTER TABLE users 
ADD CONSTRAINT check_module_type 
CHECK (module_type IN ('chatbot', 'scheduler'));

-- Create index for faster filtering
CREATE INDEX idx_users_module_type ON users(module_type);
```

### Example Users Table Rows

| id | email | display_name | module_type |
|----|-------|--------------|-------------|
| 1 | john@example.com | John Doe | chatbot |
| 2 | sarah@business.com | Sarah Smith | scheduler |
| 3 | mike@company.com | Mike Johnson | chatbot |
| 4 | lisa@shop.com | Lisa Brown | scheduler |

### Frontend Logic Rule (Simple Explanation)

```
RULE:
┌─────────────────────────────────────────────────────────────┐
│ When user logs in:                                          │
│                                                             │
│ IF user.module_type = 'chatbot'                             │
│    → Show Chatbot Dashboard (current dashboard)             │
│    → User sees: Products, Auto-responses, Orders            │
│                                                             │
│ IF user.module_type = 'scheduler'                           │
│    → Show Scheduler Dashboard (new pages)                   │
│    → User sees: QR Page → Schedule Page → Messages List     │
└─────────────────────────────────────────────────────────────┘
```

**How it works:**
1. User signs up and picks "Chatbot" or "Scheduler"
2. We save this choice in `module_type`
3. When user logs in, backend sends `module_type` in response
4. Frontend checks `module_type` and shows correct UI
5. User ALWAYS sees their chosen module - they cannot switch

---

## Part 2 — Scheduler Module Flow

### Page 1: QR Page
- Shows QR code for WhatsApp scanning (same as chatbot)
- Once connected, shows "Connected" status
- "Next" button to go to Schedule page

### Page 2: Set Schedule Page

**Fields:**

1. **Message** (text area)
   - What message to send

2. **Send To Type** (radio buttons)
   - Group
   - Individual

3. **Group Flow** (if "Group" selected):
   - Button: "Start Noting Message"
   - User sends "get jid" to any WhatsApp group
   - System reads that group's JID from incoming message
   - Shows captured group name/JID
   - User can capture multiple groups

4. **Individual Flow** (if "Individual" selected):
   - Input field for phone number
   - Backend converts number to JID format: `923001234567@s.whatsapp.net`

5. **Time to Send** (datetime picker)
   - When to send the message

6. **Attachment** (file upload - optional)
   - User uploads file (image, PDF, etc.)
   - File saved to Supabase Storage bucket
   - Public URL saved in schedule table

---

## Part 3 — Schedule Table (Database)

### SQL Create Table

```sql
-- Create schedule table for scheduled messages
CREATE TABLE schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_email VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    attachment_url TEXT NULL,
    send_time TIMESTAMP WITH TIME ZONE NOT NULL,
    send_to_type VARCHAR(20) NOT NULL,
    send_to_jid VARCHAR(100) NOT NULL,
    send_to_name VARCHAR(255) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Foreign key to users table
    CONSTRAINT fk_user_email 
        FOREIGN KEY (user_email) 
        REFERENCES users(email) 
        ON DELETE CASCADE,
    
    -- Constraints
    CONSTRAINT check_send_to_type 
        CHECK (send_to_type IN ('group', 'individual')),
    CONSTRAINT check_status 
        CHECK (status IN ('pending', 'sent', 'failed'))
);

-- Indexes for better performance
CREATE INDEX idx_schedules_user_email ON schedules(user_email);
CREATE INDEX idx_schedules_send_time ON schedules(send_time);
CREATE INDEX idx_schedules_status ON schedules(status);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_schedules_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_schedules_updated_at
    BEFORE UPDATE ON schedules
    FOR EACH ROW
    EXECUTE FUNCTION update_schedules_updated_at();
```

### Sample Rows

| id | user_email | message | attachment_url | send_time | send_to_type | send_to_jid | send_to_name | status |
|----|------------|---------|----------------|-----------|--------------|-------------|--------------|--------|
| uuid-1 | sarah@business.com | Hello! New products available this week. | https://bucket.../promo.jpg | 2024-12-15 09:00:00+00 | group | 120363123456789012@g.us | Sales Team | pending |
| uuid-2 | sarah@business.com | Your appointment is tomorrow at 3 PM. | NULL | 2024-12-14 18:00:00+00 | individual | 923001234567@s.whatsapp.net | Customer Ali | pending |
| uuid-3 | lisa@shop.com | Weekend sale starts now! 50% off all items. | https://bucket.../sale.pdf | 2024-12-16 10:00:00+00 | group | 120363987654321098@g.us | VIP Customers | pending |

---

## Part 4 — Scheduled Messages List Page

### Features:
1. Shows all scheduled messages for logged-in user
2. Each message shows:
   - Message preview
   - Send to (group/individual name)
   - Scheduled time
   - Status (pending/sent/failed)
   - Attachment indicator
3. **Edit** button - opens edit modal
4. **Delete** button - removes from table

### After Message Sent Successfully:
- Background job checks every minute for pending messages
- When `send_time` is reached:
  1. Send message via WhatsApp
  2. If success → DELETE row from schedules table
  3. If failed → Update status to 'failed'

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         SIGNUP                                   │
│  ┌─────────────┐                       ┌─────────────┐          │
│  │   CHATBOT   │         OR            │  SCHEDULER  │          │
│  └──────┬──────┘                       └──────┬──────┘          │
│         │                                      │                 │
│         ▼                                      ▼                 │
│  module_type='chatbot'               module_type='scheduler'     │
└─────────────────────────────────────────────────────────────────┘
                    │                            │
                    ▼                            ▼
         ┌─────────────────┐         ┌─────────────────────────┐
         │ Chatbot Dashboard│         │ Scheduler Dashboard     │
         │ (existing)       │         │ (new)                   │
         │                  │         │                         │
         │ • Products       │         │ Page 1: QR Connection   │
         │ • Auto-responses │         │          ↓              │
         │ • Orders         │         │ Page 2: Create Schedule │
         │                  │         │          ↓              │
         └─────────────────┘         │ Page 3: View Schedules  │
                                     └─────────────────────────┘
```
