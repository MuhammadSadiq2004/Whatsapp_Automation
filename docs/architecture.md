# WhatsApp Automation System Architecture

## Q3: High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (Next.js + TypeScript)                      │
│  ┌─────────────────────────────────────────────────────────────────────────┐│
│  │                         Dashboard Pages                                  ││
│  │  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐   ││
│  │  │  /scheduler  │ │  /scheduler  │ │  /scheduler  │ │   /chatbot   │   ││
│  │  │   (main)     │ │   /create    │ │  /messages   │ │              │   ││
│  │  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └──────┬───────┘   ││
│  │         │                │                │                │           ││
│  │         └────────────────┴────────────────┴────────────────┘           ││
│  │                                   │                                     ││
│  │                     ┌─────────────▼─────────────┐                       ││
│  │                     │   WhatsAppConnection      │                       ││
│  │                     │      Component            │                       ││
│  │                     └─────────────┬─────────────┘                       ││
│  │                                   │                                     ││
│  │                     ┌─────────────▼─────────────┐                       ││
│  │                     │      API Client           │                       ││
│  │                     │    (axios/fetch)          │                       ││
│  │                     └─────────────┬─────────────┘                       ││
│  └───────────────────────────────────┼─────────────────────────────────────┘│
└──────────────────────────────────────┼──────────────────────────────────────┘
                                       │ HTTP/REST
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        BACKEND API (Node.js + Express)                       │
│  ┌─────────────────────────────────────────────────────────────────────────┐│
│  │                              Routes                                      ││
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐       ││
│  │  │/api/schedules│ │/api/scheduler│ │/api/chatbot │ │/api/webhook │       ││
│  │  └──────┬──────┘ └──────┬──────┘ └──────┬──────┘ └──────┬──────┘       ││
│  └─────────┼───────────────┼───────────────┼───────────────┼───────────────┘│
│            │               │               │               │                │
│  ┌─────────▼───────────────▼───────────────▼───────────────▼───────────────┐│
│  │                            Controllers                                   ││
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐       ││
│  │  │  Scheduler  │ │   Chatbot   │ │   Webhook   │ │    Login    │       ││
│  │  │ Controller  │ │ Controller  │ │ Controller  │ │ Controller  │       ││
│  │  └──────┬──────┘ └──────┬──────┘ └──────┬──────┘ └──────┬──────┘       ││
│  └─────────┼───────────────┼───────────────┼───────────────┼───────────────┘│
│            │               │               │               │                │
│  ┌─────────▼───────────────▼───────────────▼───────────────▼───────────────┐│
│  │                             Services                                     ││
│  │  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐           ││
│  │  │schedulerService │ │ chatbotService  │ │  orderService   │           ││
│  │  │- createSchedule │ │- handleMessage  │ │- createOrder    │           ││
│  │  │- getSchedules   │ │- DSL parsing    │ │- getOrders      │           ││
│  │  │- processJobs    │ │                 │ │                 │           ││
│  │  └────────┬────────┘ └────────┬────────┘ └─────────────────┘           ││
│  │           │                   │                                         ││
│  │  ┌────────▼────────┐ ┌────────▼────────┐ ┌─────────────────┐           ││
│  │  │whatsappService  │ │   DSL Parser    │ │  geminiService  │           ││
│  │  │- Baileys lib    │ │- tokenizer.js   │ │- AI responses   │           ││
│  │  │- sendMessage    │ │- parser.js      │ │                 │           ││
│  │  │- WebSocket      │ │- interpreter.js │ │                 │           ││
│  │  └────────┬────────┘ └─────────────────┘ └─────────────────┘           ││
│  └───────────┼──────────────────────────────────────────────────────────────┘│
└──────────────┼──────────────────────────────────────────────────────────────┘
               │
    ┌──────────┴──────────┬─────────────────────────┐
    │                     │                         │
    ▼                     ▼                         ▼
┌────────────────┐ ┌────────────────┐ ┌────────────────────────┐
│  WhatsApp API  │ │    Database    │ │   Queue/Scheduler      │
│                │ │                │ │                        │
│ ┌────────────┐ │ │ ┌────────────┐ │ │ ┌────────────────────┐ │
│ │  Baileys   │ │ │ │  Supabase  │ │ │ │ Node.js Scheduler  │ │
│ │  Library   │ │ │ │ PostgreSQL │ │ │ │  (setInterval)     │ │
│ └─────┬──────┘ │ │ └────────────┘ │ │ └────────────────────┘ │
│       │        │ │                │ │                        │
│ ┌─────▼──────┐ │ │ Tables:        │ │ Features:              │
│ │ WebSocket  │ │ │ - users        │ │ - 60s polling          │
│ │ Connection │ │ │ - schedules    │ │ - processScheduled()   │
│ │ (Real-time)│ │ │ - products     │ │ - Retry logic          │
│ └────────────┘ │ │ - orders       │ │ - Status updates       │
│                │ │ - embeddings   │ │                        │
└────────────────┘ └────────────────┘ └────────────────────────┘
```

## Data Flow for Scheduled Messages

```
┌──────────────┐      ┌──────────────┐      ┌──────────────┐
│    User      │      │   Frontend   │      │   Backend    │
│   Browser    │      │   Next.js    │      │   Express    │
└──────┬───────┘      └──────┬───────┘      └──────┬───────┘
       │                     │                     │
       │  1. Fill form       │                     │
       │─────────────────────>                     │
       │                     │                     │
       │                     │  2. POST /api/schedules
       │                     │─────────────────────>
       │                     │                     │
       │                     │                     │  3. Validate & Save
       │                     │                     │  to Supabase
       │                     │                     │
       │                     │  4. Return schedule │
       │                     │<─────────────────────
       │                     │                     │
       │  5. Show success    │                     │
       │<─────────────────────                     │
       │                     │                     │
       │                     │                     │
                      [ Background Job Every 60s ]
       │                     │                     │
       │                     │                     │  6. Query pending
       │                     │                     │  schedules
       │                     │                     │
       │                     │                     │  7. Send via WhatsApp
       │                     │                     │  (Baileys)
       │                     │                     │
       │                     │                     │  8. Update status
       │                     │                     │  to 'sent'
```

## Component Details

### Frontend (Next.js + TypeScript)

| Component | Description |
|-----------|-------------|
| `/dashboard/scheduler` | Main scheduler dashboard with stats and WhatsApp connection |
| `/dashboard/scheduler/create` | Form to create new scheduled messages |
| `/dashboard/scheduler/messages` | List view of all scheduled messages |
| `WhatsAppConnection` | QR code display and connection status |

### Backend API (Node.js + Express)

| Service | Responsibility |
|---------|----------------|
| `schedulerService` | CRUD operations for schedules, background job processing |
| `whatsappService` | Baileys-based WhatsApp connection, message sending |
| `chatbotService` | DSL parsing, AI-powered responses |
| `orderService` | Order management and processing |

### Database Schema (Supabase/PostgreSQL)

```sql
-- Schedules Table
CREATE TABLE schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_email TEXT NOT NULL,
  message TEXT NOT NULL,
  attachment_url TEXT,
  send_time TIMESTAMP WITH TIME ZONE NOT NULL,
  send_to_type TEXT CHECK (send_to_type IN ('group', 'individual')),
  send_to_jid TEXT NOT NULL,
  send_to_name TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Users Table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Products Table
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  user_email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Orders Table
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id TEXT NOT NULL,
  items JSONB NOT NULL,
  total_price DECIMAL(10,2) NOT NULL,
  status TEXT DEFAULT 'pending',
  user_email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## SOLID Principles Applied

### 1. Single Responsibility Principle (SRP)
- `Schedule` class: Only holds schedule data
- `ScheduleStorage`: Only handles persistence
- `ScheduleProcessor`: Only handles scheduling logic

### 2. Open/Closed Principle (OCP)
- `Contact` class can be extended to `PremiumContact`, `WholesaleContact`
- New contact types can be added without modifying existing code

### 3. Liskov Substitution Principle (LSP)
- Any `PremiumContact` or `WholesaleContact` can be used where `Contact` is expected

### 4. Interface Segregation Principle (ISP)
- `ScheduleStorage` exposes only storage methods
- `ScheduleProcessor` exposes only scheduling methods

### 5. Dependency Inversion Principle (DIP)
- Services depend on abstractions (interfaces), not concrete implementations
- Database operations abstracted through service layer

## Key Design Decisions

1. **User Isolation**: Each user's data is isolated by `user_email`
2. **Polling vs WebSocket**: 60-second polling for simplicity and reliability
3. **Baileys Library**: Direct WhatsApp Web connection without official API
4. **Supabase**: Managed PostgreSQL for easy deployment
5. **TypeScript Frontend**: Type safety for complex data structures

---

*Generated for WhatsApp Automation System - Architecture Documentation*
