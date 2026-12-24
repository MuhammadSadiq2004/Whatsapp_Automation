# WhatsApp Automation Platform with RAG Chatbot

## 🎯 New: RAG Implementation

🤖 **RAG Chatbot:** Upload CSV/JSON files and query products with AI
📚 **Full Guide:** See [RAG_IMPLEMENTATION.md](RAG_IMPLEMENTATION.md)
🚀 **Quick Start:** See [QUICK_START_RAG.md](QUICK_START_RAG.md)
📋 **Summary:** See [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md)

## Assignment 3 Documentation

📄 **Report:** See `ASSIGNMENT_3_REPORT.md` for complete assignment documentation
📸 **Screenshots:** Follow instructions in `SCREENSHOT_INSTRUCTIONS.md`

---

A full-stack WhatsApp automation platform with Next.js frontend, Express.js backend, and AI-powered RAG chatbot capabilities.

## Project Structure

```
whatsapp-automation-web-eng/
├── frontend/          # Next.js frontend application
│   ├── src/
│   ├── package.json
│   └── ...
├── backend/           # Express.js backend server
│   ├── controllers/
│   ├── services/
│   ├── routes/
│   ├── middleware/
│   ├── data/
│   ├── server.js
│   └── package.json
└── README.md
```

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Supabase account and project

## Setup Instructions

### Backend Setup

1. **Set up Supabase:**
   - Create a project at https://supabase.com
   - Go to SQL Editor and run this query to create the users table:
   ```sql
   CREATE TABLE users (
     id BIGSERIAL PRIMARY KEY,
     email TEXT UNIQUE NOT NULL,
     password_hash TEXT NOT NULL,
     display_name TEXT,
     role TEXT DEFAULT 'owner',
     created_at TIMESTAMPTZ DEFAULT now(),
     updated_at TIMESTAMPTZ DEFAULT now()
   );
   ```
   - Go to Project Settings > API and copy your:
     - Project URL (SUPABASE_URL)
     - Secret key, under API Keys (SUPABASE_SERVICE_ROLE_KEY). It's for the backend only: never put it in the frontend.

2. Navigate to the backend directory:
```bash
cd backend
```

3. Create `.env` file:
```bash
cp .env.example .env
```

4. Update `.env` with your Supabase credentials:
```
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_secret_key
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
JWT_SECRET=at_least_32_random_characters
PORT=3001
```

   `JWT_SECRET` signs login tokens and is required: the server won't start without it. Generate one with:
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

   `GEMINI_MODEL` picks the AI model. Google retires old models (for example, `gemini-2.5-flash` no longer works with new keys). If the main model is retired or overloaded, the backend tries `GEMINI_FALLBACK_MODEL` (default `gemini-flash-lite-latest`) and logs a warning.

   For a new Supabase project, create every table by running the files in `backend/migrations/` in order (`001_...` through `007_...`) in the SQL Editor. Migration 007 turns on Row Level Security and removes the public key's access to every table, so only the backend, using the secret key, can read or write data. To connect a real WhatsApp number through Meta's Cloud API, see the last section of `docs/FEATURE_PLAN.md`.

5. Install dependencies:
```bash
npm install
```

6. Start the backend server:
```bash
npm start
```

The backend server will run on `http://localhost:3001`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:3000`

## Features

### Signup Form Features

- **Form Fields:**
  - Full Name (required)
  - Email Address (required, validated)
  - Phone Number (optional, format validated)
  - Company Name (optional)
  - User Type dropdown (required)
  - Account Type radio buttons (Free, Pro, Enterprise)
  - Description textarea with character counter (optional, max 200 chars)
  - Password with show/hide toggle (required, min 8 chars)
  - Confirm Password with show/hide toggle (required)
  - Terms and Conditions checkbox (required)

- **Interactive Features:**
  1. **Show/Hide Password Toggle** - Eye icon to toggle password visibility
  2. **Toast Notifications** - Success/error notifications after form submission
  3. **Character Counter** - Real-time character count for description field
  4. **Loading Animation** - Spinner during form submission
  5. **Tooltip** - Info icon with hover tooltip for phone number format

- **Validation:**
  - Client-side validation with real-time feedback
  - Server-side validation
  - Email format validation
  - Phone number format validation
  - Password strength requirements
  - Password match validation

## API Endpoints

### POST /api/register

Register a new user account.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "confirmPassword": "password123",
  "phone": "+1234567890",
  "company": "Acme Inc.",
  "userType": "Business Owner",
  "accountType": "Pro",
  "agreeToTerms": true
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Registration successful",
  "data": {
    "id": "1234567890",
    "email": "john@example.com",
    "createdAt": "2024-12-07T10:30:00.000Z"
  }
}
```

**Error Response (400):**
```json
{
  "success": false,
  "errors": ["Name is required", "Email is invalid"]
}
```

### GET /api/register

Get all registrations (for testing/admin purposes).

**Success Response (200):**
```json
{
  "success": true,
  "count": 5,
  "data": [...]
}
```

### POST /api/login

Authenticate user and login.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "id": "1234567890",
    "name": "John Doe",
    "email": "john@example.com",
    "userType": "Business Owner",
    "accountType": "Pro",
    "company": "Acme Inc."
  }
}
```

**Error Response (401):**
```json
{
  "success": false,
  "message": "Invalid email or password"
}
```

**Error Response (400):**
```json
{
  "success": false,
  "errors": ["Email is required", "Password is required"]
}
```

## Data Storage

User data is stored in Supabase PostgreSQL database in the `users` table. Passwords are hashed using bcrypt before storage.

**Database Schema:**
- `id` - BIGSERIAL PRIMARY KEY
- `email` - TEXT UNIQUE NOT NULL
- `password_hash` - TEXT NOT NULL (bcrypt hashed)
- `display_name` - TEXT
- `role` - TEXT DEFAULT 'owner' (owner | admin | staff)
- `created_at` - TIMESTAMPTZ DEFAULT now()
- `updated_at` - TIMESTAMPTZ DEFAULT now()

## Technologies Used

### Frontend
- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- Framer Motion
- Axios

### Backend
- Node.js
- Express.js
- Supabase (PostgreSQL database)
- bcrypt (password hashing)
- CORS
- Body Parser

## Assignment 3 Requirements

✅ **Form Design & Structure**
- Proper labels, placeholders, and field naming
- Dropdown (User Type)
- Radio buttons (Account Type)
- Checkbox (Terms and Conditions)
- Organized layout consistent with design theme
- Responsive design

✅ **Validation**
- Required inputs
- Email format validation
- Phone format validation
- Password rules (min 8 characters)
- Character limits (description field)
- Clear error and success messages

✅ **User Interaction Features (Minimum 2)**
1. Show/hide password toggle
2. Toast/notification messages
3. Character counter
4. Loading animation
5. Tooltip/hover interaction

✅ **Backend Integration**
- Express.js server with proper structure (controllers, services, routes, middleware)
- POST endpoint `/api/register`
- Data saved to JSON file
- Console logging of submissions
- CORS configured for frontend communication

## Running Both Servers

To run both frontend and backend simultaneously:

1. Open two terminal windows
2. In Terminal 1: `cd backend && npm start`
3. In Terminal 2: `cd frontend && npm run dev`

## Testing

### Testing Registration

1. Fill out the signup form at `http://localhost:3000/signup`
2. Submit the form
3. Check the backend console for logged submission
4. Verify data in `backend/data/submissions.json`
5. Check toast notification on frontend

### Testing Login

1. First, register a new account using the signup form
2. Navigate to `http://localhost:3000/login`
3. Enter the email and password you used during registration
4. Submit the form
5. Check the backend console for logged login attempt
6. Verify toast notification and redirect to dashboard
7. User data is stored in localStorage/sessionStorage based on "Remember me" checkbox

## Notes

- Backend server must be running before submitting the form
- Supabase credentials must be configured in `backend/.env`
- Passwords are hashed using bcrypt before storage
- CORS is configured to allow requests from `http://localhost:3000`
- Make sure your Supabase project has the `users` table created with the correct schema
