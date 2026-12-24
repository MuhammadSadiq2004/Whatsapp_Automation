# Backend Setup with Supabase

## Prerequisites

1. A Supabase account and project
2. Node.js installed

## Supabase Setup

1. Create a new project in Supabase (https://supabase.com)
2. Go to Project Settings > API
3. Copy your:
   - Project URL (SUPABASE_URL)
   - Anon/Public Key (SUPABASE_ANON_KEY)

## Database Schema

Make sure you have created the `users` table in your Supabase database:

```sql
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  role TEXT DEFAULT 'owner', -- owner | admin | staff
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

## Environment Variables

1. Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

2. Update `.env` with your Supabase credentials:
```
SUPABASE_URL=your_supabase_project_url
SUPABASE_ANON_KEY=your_supabase_anon_key
PORT=3001
```

## Installation

```bash
npm install
```

## Running the Server

**Development mode (with auto-reload):**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

The server will run on `http://localhost:3001`

**Note:** Use `npm run dev` during development as it uses nodemon to automatically restart the server when you make code changes.

## Running the Tests

```bash
npm test
```

Takes about a minute. The tests use a temporary in-memory database and a fake WhatsApp API,
so they need no `.env`, never touch your real data and send no real messages.

## API Endpoints

### POST /api/register
Register a new user. Passwords are automatically hashed using bcrypt.

### POST /api/login
Authenticate user and return user data.

### GET /api/register
Get all registered users (for testing/admin).

