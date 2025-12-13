# WhatsApp API Frontend Integration

This document describes how the WhatsApp API is integrated into the frontend application.

## Overview

The frontend integrates with the WhatsApp backend APIs to provide:
- WhatsApp connection management
- QR code display for WhatsApp Web.js connection
- Real-time connection status updates
- Chatbot management

## Files Structure

```
frontend/
├── src/
│   ├── lib/
│   │   └── whatsappApi.ts          # API client for WhatsApp endpoints
│   ├── components/
│   │   └── WhatsAppConnection.tsx    # WhatsApp connection UI component
│   └── app/
│       └── dashboard/
│           └── chatbot/
│               └── page.tsx         # Chatbot page with WhatsApp integration
```

## Components

### 1. WhatsApp API Client (`lib/whatsappApi.ts`)

Provides TypeScript functions to interact with the backend WhatsApp APIs:

- `getQRCode(chatbotId)` - Get QR code for WhatsApp connection
- `initializeWhatsApp(chatbotId)` - Initialize WhatsApp client
- `getChatbot(chatbotId)` - Get chatbot details
- `getChatbots(userId)` - List all chatbots for a user
- `createChatbot(name, userId)` - Create a new chatbot
- `updateChatbot(chatbotId, updates)` - Update chatbot
- `deleteChatbot(chatbotId)` - Delete chatbot

### 2. WhatsApp Connection Component (`components/WhatsAppConnection.tsx`)

A React component that handles:
- WhatsApp connection initialization
- QR code display and auto-refresh
- Connection status monitoring
- Error handling

**Props:**
- `chatbotId` (string, required) - ID of the chatbot to connect
- `onConnected` (function, optional) - Callback when connection is established
- `onDisconnected` (function, optional) - Callback when connection is lost

**Usage:**
```tsx
import WhatsAppConnection from '@/components/WhatsAppConnection'

<WhatsAppConnection
  chatbotId="your-chatbot-id"
  onConnected={() => console.log('Connected!')}
  onDisconnected={() => console.log('Disconnected!')}
/>
```

### 3. Chatbot Page (`app/dashboard/chatbot/page.tsx`)

The main chatbot management page that:
- Lists available chatbots
- Allows chatbot selection
- Displays WhatsApp connection status
- Integrates the WhatsAppConnection component

## Environment Configuration

Create a `.env.local` file in the `frontend` directory:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

For production:
```env
NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api
```

## Usage Flow

1. **User navigates to Chatbot page** (`/dashboard/chatbot`)
2. **Page loads chatbots** from the backend API
3. **User selects a chatbot** from the dropdown
4. **WhatsAppConnection component displays**:
   - If not connected: "Connect WhatsApp" button
   - If connecting: QR code for scanning
   - If connected: Success message with WhatsApp number
5. **User clicks "Connect WhatsApp"**:
   - Component calls `initializeWhatsApp()`
   - Starts polling for QR code
   - Displays QR code when available
6. **User scans QR code** with WhatsApp mobile app
7. **Component detects connection** and updates status
8. **Connection is established** and chatbot is ready

## Features

### Real-time Status Updates
- Automatically polls chatbot status every 10 seconds
- Updates connection status when WhatsApp number is linked
- Shows visual indicators (green = connected, yellow = connecting, red = error)

### QR Code Management
- Automatically refreshes QR code every 3 seconds
- Manual refresh button available
- QR code clears when connection is established

### Error Handling
- Displays error messages in a user-friendly format
- Provides retry functionality
- Handles network errors gracefully

## API Endpoints Used

The frontend communicates with these backend endpoints:

- `GET /api/chatbots` - List chatbots
- `POST /api/chatbots` - Create chatbot
- `GET /api/chatbots/:id` - Get chatbot details
- `GET /api/chatbots/:id/qr-code` - Get QR code
- `POST /api/chatbots/:id/whatsapp/initialize` - Initialize WhatsApp

## TypeScript Types

All API responses are typed for better development experience:

```typescript
interface Chatbot {
  id: string
  name: string
  user_id: number
  whatsapp_number?: string
  status?: 'disconnected' | 'connecting' | 'connected'
  created_at?: string
  updated_at?: string
}
```

## Troubleshooting

### QR Code Not Appearing
1. Check backend server is running on port 3001
2. Verify chatbot ID is correct
3. Check browser console for errors
4. Ensure backend WhatsApp service is initialized

### Connection Status Not Updating
1. Check network tab for API calls
2. Verify backend is returning correct status
3. Check browser console for errors
4. Ensure polling intervals are working

### CORS Errors
1. Verify `FRONTEND_URL` in backend `.env` matches frontend URL
2. Check backend CORS configuration
3. Ensure API URL is correct in frontend `.env.local`

## Development

### Running Locally

1. Start backend server:
   ```bash
   cd backend
   npm run dev
   ```

2. Start frontend server:
   ```bash
   cd frontend
   npm run dev
   ```

3. Navigate to `http://localhost:3000/dashboard/chatbot`

### Testing

1. Create a chatbot using the API or UI
2. Select the chatbot from dropdown
3. Click "Connect WhatsApp"
4. Scan QR code with WhatsApp mobile app
5. Verify connection status updates

## Future Enhancements

- [ ] WebSocket support for real-time updates
- [ ] Multiple chatbot management
- [ ] Connection history/logs
- [ ] Disconnect functionality
- [ ] Connection quality indicators
- [ ] Message statistics integration
