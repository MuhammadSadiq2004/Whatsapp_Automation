# Example Controller Implementation

## Complete Example: chatbotController.js (Refactored)

```javascript
const whatsappService = require('../services/whatsappService');

/**
 * Initialize WhatsApp connection for a user
 * POST /api/whatsapp/connect
 * Body: { user_uuid: "..." }
 */
const connectWhatsApp = async (req, res) => {
  try {
    const { user_uuid } = req.body;

    if (!user_uuid) {
      return res.status(400).json({ error: 'user_uuid is required' });
    }

    console.log(`📱 Connection request for user ${user_uuid}`);

    // Check current status
    const status = whatsappService.getConnectionStatus(user_uuid);
    
    if (status.isConnected) {
      return res.json({
        success: true,
        message: 'Already connected',
        status: 'active',
        hasAuthState: status.hasAuthState
      });
    }

    // Initialize connection (will auto-generate QR if needed)
    await whatsappService.initializeWhatsAppClient(user_uuid);

    res.json({
      success: true,
      message: 'Connection initialized. Check /qr endpoint for QR code if needed.',
      status: 'initializing'
    });
  } catch (error) {
    console.error('Error connecting WhatsApp:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Get QR code for WhatsApp connection
 * GET /api/whatsapp/qr/:user_uuid
 */
const getQRCode = async (req, res) => {
  try {
    const { user_uuid } = req.params;

    if (!user_uuid) {
      return res.status(400).json({ error: 'user_uuid is required' });
    }

    console.log(`📱 QR code request for user ${user_uuid}`);

    // Get QR code (will wait for it to be generated)
    const qrCode = await whatsappService.getQRCode(user_uuid);

    res.json({
      success: true,
      qrCode: qrCode,
      message: 'Scan this QR code with WhatsApp'
    });
  } catch (error) {
    console.error('Error getting QR code:', error);
    
    if (error.message.includes('already connected')) {
      return res.status(400).json({ 
        error: 'Client already connected',
        message: 'WhatsApp is already connected for this user'
      });
    }
    
    res.status(500).json({ error: error.message });
  }
};

/**
 * Disconnect WhatsApp for a user
 * POST /api/whatsapp/disconnect
 * Body: { user_uuid: "..." }
 */
const disconnectWhatsApp = async (req, res) => {
  try {
    const { user_uuid } = req.body;

    if (!user_uuid) {
      return res.status(400).json({ error: 'user_uuid is required' });
    }

    console.log(`🔌 Disconnect request for user ${user_uuid}`);

    await whatsappService.disconnectWhatsApp(user_uuid);

    res.json({
      success: true,
      message: 'WhatsApp disconnected successfully'
    });
  } catch (error) {
    console.error('Error disconnecting WhatsApp:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Get connection status for a user
 * GET /api/whatsapp/status/:user_uuid
 */
const getConnectionStatus = async (req, res) => {
  try {
    const { user_uuid } = req.params;

    if (!user_uuid) {
      return res.status(400).json({ error: 'user_uuid is required' });
    }

    const status = whatsappService.getConnectionStatus(user_uuid);

    res.json({
      success: true,
      user_uuid: user_uuid,
      ...status
    });
  } catch (error) {
    console.error('Error getting connection status:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Send a WhatsApp message
 * POST /api/whatsapp/send
 * Body: { user_uuid: "...", to: "923001234567", message: "Hello!" }
 */
const sendMessage = async (req, res) => {
  try {
    const { user_uuid, to, message } = req.body;

    if (!user_uuid || !to || !message) {
      return res.status(400).json({ 
        error: 'user_uuid, to, and message are required' 
      });
    }

    console.log(`📤 Send message request from user ${user_uuid} to ${to}`);

    await whatsappService.sendMessage(user_uuid, to, message);

    res.json({
      success: true,
      message: 'Message sent successfully'
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Reset auth state for a user (force new QR)
 * POST /api/whatsapp/reset
 * Body: { user_uuid: "..." }
 */
const resetAuthState = async (req, res) => {
  try {
    const { user_uuid } = req.body;

    if (!user_uuid) {
      return res.status(400).json({ error: 'user_uuid is required' });
    }

    console.log(`🔄 Reset auth state request for user ${user_uuid}`);

    // Disconnect first
    try {
      await whatsappService.disconnectWhatsApp(user_uuid);
    } catch (err) {
      console.log('User not connected, proceeding with reset');
    }

    // Reset auth state
    await whatsappService.resetAuthState(user_uuid);

    res.json({
      success: true,
      message: 'Auth state reset. Call /connect to generate new QR code.'
    });
  } catch (error) {
    console.error('Error resetting auth state:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  connectWhatsApp,
  getQRCode,
  disconnectWhatsApp,
  getConnectionStatus,
  sendMessage,
  resetAuthState
};
```

## Example Routes: whatsappRoutes.js

```javascript
const express = require('express');
const router = express.Router();
const whatsappController = require('../controllers/whatsappController');

// Connect WhatsApp
router.post('/whatsapp/connect', whatsappController.connectWhatsApp);

// Get QR code
router.get('/whatsapp/qr/:user_uuid', whatsappController.getQRCode);

// Disconnect WhatsApp
router.post('/whatsapp/disconnect', whatsappController.disconnectWhatsApp);

// Get connection status
router.get('/whatsapp/status/:user_uuid', whatsappController.getConnectionStatus);

// Send message
router.post('/whatsapp/send', whatsappController.sendMessage);

// Reset auth state
router.post('/whatsapp/reset', whatsappController.resetAuthState);

module.exports = router;
```

## Frontend Usage Examples

### 1. Connect WhatsApp
```javascript
const connectWhatsApp = async (userUuid) => {
  try {
    const response = await fetch('/api/whatsapp/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_uuid: userUuid })
    });
    
    const data = await response.json();
    
    if (data.status === 'active') {
      console.log('Already connected!');
    } else {
      // Need to get QR code
      await getQRCode(userUuid);
    }
  } catch (error) {
    console.error('Connection error:', error);
  }
};
```

### 2. Get and Display QR Code
```javascript
const getQRCode = async (userUuid) => {
  try {
    const response = await fetch(`/api/whatsapp/qr/${userUuid}`);
    const data = await response.json();
    
    if (data.success) {
      // Display QR code image
      const qrImage = document.getElementById('qr-code');
      qrImage.src = data.qrCode;
      qrImage.style.display = 'block';
      
      // Start polling for connection status
      pollConnectionStatus(userUuid);
    }
  } catch (error) {
    console.error('QR code error:', error);
  }
};
```

### 3. Poll Connection Status
```javascript
const pollConnectionStatus = async (userUuid) => {
  const interval = setInterval(async () => {
    try {
      const response = await fetch(`/api/whatsapp/status/${userUuid}`);
      const data = await response.json();
      
      if (data.status === 'active') {
        console.log('Connected!');
        // Hide QR code
        document.getElementById('qr-code').style.display = 'none';
        clearInterval(interval);
      } else if (data.status === 'timeout_reset') {
        console.log('Connection timeout - getting new QR code');
        clearInterval(interval);
        // Get new QR code
        await getQRCode(userUuid);
      }
    } catch (error) {
      console.error('Status check error:', error);
    }
  }, 2000); // Check every 2 seconds
};
```

### 4. Send Message
```javascript
const sendWhatsAppMessage = async (userUuid, toNumber, message) => {
  try {
    const response = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_uuid: userUuid,
        to: toNumber,
        message: message
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      console.log('Message sent!');
    }
  } catch (error) {
    console.error('Send error:', error);
  }
};
```

### 5. Disconnect WhatsApp
```javascript
const disconnectWhatsApp = async (userUuid) => {
  try {
    const response = await fetch('/api/whatsapp/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_uuid: userUuid })
    });
    
    const data = await response.json();
    
    if (data.success) {
      console.log('Disconnected!');
    }
  } catch (error) {
    console.error('Disconnect error:', error);
  }
};
```

### 6. Reset Auth (Force New QR)
```javascript
const resetAuth = async (userUuid) => {
  try {
    const response = await fetch('/api/whatsapp/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_uuid: userUuid })
    });
    
    const data = await response.json();
    
    if (data.success) {
      console.log('Auth reset - reconnecting...');
      await connectWhatsApp(userUuid);
    }
  } catch (error) {
    console.error('Reset error:', error);
  }
};
```

## Complete Flow Example

```javascript
// 1. User clicks "Connect WhatsApp"
const user_uuid = "123e4567-e89b-12d3-a456-426614174000";

// 2. Initialize connection
await connectWhatsApp(user_uuid);

// 3. Get QR code (if not already connected)
await getQRCode(user_uuid);

// 4. User scans QR code on their phone
// ... scanning ...

// 5. Frontend polls status every 2 seconds
// Status changes from 'connecting' → 'active'

// 6. Send messages
await sendWhatsAppMessage(user_uuid, "923001234567", "Hello from automated system!");

// 7. If connection fails/times out
// Backend automatically resets auth and generates new QR
// Frontend detects status === 'timeout_reset'
// Frontend gets new QR code automatically

// 8. User disconnects
await disconnectWhatsApp(user_uuid);
```

## Error Handling

```javascript
const handleConnectionError = async (userUuid, error) => {
  console.error('Connection error:', error);
  
  if (error.message.includes('timeout')) {
    // Connection timeout - backend will auto-reset
    console.log('Connection timeout detected. Getting new QR code...');
    await getQRCode(userUuid);
  } else if (error.message.includes('already connected')) {
    // Already connected
    console.log('Already connected!');
  } else {
    // Other error - try reset
    console.log('Unknown error - resetting auth...');
    await resetAuth(userUuid);
  }
};
```
