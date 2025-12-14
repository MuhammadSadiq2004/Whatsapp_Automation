const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode');
const path = require('path');
const fs = require('fs');
const supabase = require('../config/supabase');
const ragService = require('./ragService');
const geminiService = require('./geminiService');
const orderService = require('./orderService');

// Retry handler for quota errors with exponential backoff
const retryWithBackoff = async (fn, maxRetries = 3, initialDelayMs = 1000) => {
  let lastError;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      // Only retry quota errors, not other errors
      if (!error.isQuotaError) {
        throw error;
      }
      
      if (attempt < maxRetries - 1) {
        const delayMs = initialDelayMs * Math.pow(2, attempt); // Exponential backoff
        console.log(`⏳ Quota limit hit. Retry ${attempt + 1}/${maxRetries - 1} in ${delayMs}ms...`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }
  }
  throw lastError;
};

// Store active WhatsApp sockets by user_uuid
const activeSockets = new Map();
// Store QR code promises and resolvers for each user
const qrCodeData = new Map();
// Store connection status for each user
const connectionStatus = new Map();
// Store connection timeout timers
const connectionTimeouts = new Map();
// Store keepalive timers
const keepaliveTimers = new Map();
// Map WhatsApp numbers to user UUIDs
const whatsappToUuidMap = new Map();
// Store reconnection attempts
const reconnectionAttempts = new Map();
// Store auth state retry attempts
const authStateRetries = new Map();

const CONNECTION_TIMEOUT_MS = 90000; // 90 seconds - increased for better stability
const KEEPALIVE_INTERVAL_MS = 45000; // 45 seconds - WhatsApp needs longer intervals
const RECONNECTION_DELAY_MS = 3000; // 3 seconds between reconnection attempts
const MAX_RECONNECTION_ATTEMPTS = 10; // Max reconnection attempts before requiring new QR
const AUTH_DELETE_TIMEOUT_MS = 30000; // 30 seconds - only delete auth if init fails for 30+ seconds
// Store processed message IDs to prevent duplicates
const processedMessages = new Map(); // Map<messageId, timestamp>
const MESSAGE_EXPIRY_MS = 300000; // 5 minutes
const MAX_AUTH_STATE_RETRIES = 3; // Retry count before deleting auth state
// Store message queue for quota errors
const messageQueue = new Map(); // Map<userUuid, Array<messages>>
let quotaResetTime = null; // Track when quota will reset
// Track when connection initialization started for each user
const connectionInitStartTime = new Map(); // Map<userUuid, timestamp>

/**
 * Get auth state directory for a user UUID
 */
const getAuthStateDir = (userUuid) => {
  const authDir = path.join(__dirname, '..', 'auth_states', userUuid);
  return authDir;
};

/**
 * Check if auth state exists for a user
 */
const authStateExists = (userUuid) => {
  const authDir = getAuthStateDir(userUuid);
  return fs.existsSync(authDir) && fs.readdirSync(authDir).length > 0;
};

/**
 * Create auth state directory
 */
const createAuthStateDir = (userUuid) => {
  const authDir = getAuthStateDir(userUuid);
  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }
  return authDir;
};

/**
 * Delete auth state directory completely with retry mechanism
 */
const deleteAuthState = (userUuid, retryCount = 0) => {
  try {
    const authDir = getAuthStateDir(userUuid);
    if (fs.existsSync(authDir)) {
      // Check retry attempts before deleting
      const currentRetries = authStateRetries.get(userUuid) || 0;
      
      if (currentRetries < MAX_AUTH_STATE_RETRIES) {
        console.log(`⚠️ Connection issue for user ${userUuid}. Retry ${currentRetries + 1}/${MAX_AUTH_STATE_RETRIES} - keeping auth state`);
        authStateRetries.set(userUuid, currentRetries + 1);
        return false; // Don't delete yet
      }
      
      console.log(`🗑️ Max retries reached. Deleting auth state for user ${userUuid}`);
      fs.rmSync(authDir, { recursive: true, force: true });
      authStateRetries.delete(userUuid);
      console.log(`✅ Auth state deleted for user ${userUuid}`);
      return true;
    }
    return false;
  } catch (error) {
    console.error(`❌ Error deleting auth state for user ${userUuid}:`, error);
    if (retryCount < 2) {
      console.log(`Retrying auth state deletion...`);
      setTimeout(() => deleteAuthState(userUuid, retryCount + 1), 1000);
      return false;
    }
    throw error;
  }
};

/**
 * Reset auth state retry counter
 */
const resetAuthStateRetries = (userUuid) => {
  authStateRetries.delete(userUuid);
  console.log(`✅ Reset auth state retry counter for user ${userUuid}`);
};

/**
 * Reset auth state (delete and recreate)
 */
const resetAuthState = async (userUuid, forceDelete = false) => {
  console.log(`🔄 Resetting auth state for user ${userUuid}`);
  if (forceDelete) {
    const authDir = getAuthStateDir(userUuid);
    if (fs.existsSync(authDir)) {
      fs.rmSync(authDir, { recursive: true, force: true });
      authStateRetries.delete(userUuid);
    }
  } else {
    deleteAuthState(userUuid);
  }
  createAuthStateDir(userUuid);
  console.log(`✅ Auth state reset complete for user ${userUuid}`);
};

/**
 * Update connection status (in-memory only)
 */
const updateConnectionStatus = (userUuid, status) => {
  connectionStatus.set(userUuid, status);
  console.log(`📊 Connection status for user ${userUuid}: ${status}`);
};

/**
 * Clear connection timeout
 */
const clearConnectionTimeout = (userUuid) => {
  if (connectionTimeouts.has(userUuid)) {
    clearTimeout(connectionTimeouts.get(userUuid));
    connectionTimeouts.delete(userUuid);
    console.log(`⏰ Cleared connection timeout for user ${userUuid}`);
  }
};

/**
 * Clear keepalive timer
 */
const clearKeepalive = (userUuid) => {
  if (keepaliveTimers.has(userUuid)) {
    clearInterval(keepaliveTimers.get(userUuid));
    keepaliveTimers.delete(userUuid);
    console.log(`🔄 Cleared keepalive for user ${userUuid}`);
  }
};

/**
 * Setup keepalive ping to maintain connection
 */
const setupKeepalive = (userUuid, socket) => {
  clearKeepalive(userUuid);

  console.log(`🔄 Setting up keepalive for user ${userUuid} (every ${KEEPALIVE_INTERVAL_MS / 1000}s)`);

  const interval = setInterval(async () => {
    try {
      const status = connectionStatus.get(userUuid);

      if (socket && socket.user && status === 'active') {
        try {
          const presencePromise = socket.sendPresenceUpdate('available');
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Presence update timeout')), 20000)
          );
          
          await Promise.race([presencePromise, timeoutPromise]);
          console.log(`✓ Keepalive ping sent for user ${userUuid}`);
          // Reset reconnection attempts on successful keepalive
          if (reconnectionAttempts.get(userUuid) > 0) {
            console.log(`✅ Reconnection successful for user ${userUuid}`);
          }
          reconnectionAttempts.delete(userUuid);
        } catch (pingError) {
          if (pingError.message === 'Timed Out' || pingError.message === 'Presence update timeout' || pingError.output?.statusCode === 408) {
            console.warn(`⚠️ Keepalive slow for user ${userUuid} - will retry in next interval`);
          } else {
            console.error(`❌ Keepalive error for user ${userUuid}:`, pingError.message);
          }
        }
      } else if (!socket?.user && status !== 'active' && authStateExists(userUuid)) {
        // Connection lost but auth state exists - try to reconnect
        const attempts = reconnectionAttempts.get(userUuid) || 0;
        if (attempts < MAX_RECONNECTION_ATTEMPTS) {
          console.log(`🔄 Auto-reconnect: Attempt ${attempts + 1}/${MAX_RECONNECTION_ATTEMPTS} for user ${userUuid}`);
          await attemptReconnection(userUuid);
        }
      }
    } catch (error) {
      console.error(`❌ Keepalive error for user ${userUuid}:`, error.message);
    }
  }, KEEPALIVE_INTERVAL_MS);

  keepaliveTimers.set(userUuid, interval);
  console.log(`✓ Keepalive interval set for user ${userUuid} (every ${KEEPALIVE_INTERVAL_MS / 1000} seconds)`);
};

/**
 * Attempt to reconnect with exponential backoff
 */
const attemptReconnection = async (userUuid) => {
  try {
    const attempts = reconnectionAttempts.get(userUuid) || 0;
    
    if (attempts >= MAX_RECONNECTION_ATTEMPTS) {
      console.log(`❌ Max reconnection attempts reached for user ${userUuid}. Requiring new QR code.`);
      const deleted = deleteAuthState(userUuid);
      if (deleted) {
        reconnectionAttempts.delete(userUuid);
      }
      return;
    }
    
    const delay = RECONNECTION_DELAY_MS * Math.pow(2, attempts); // Exponential backoff
    console.log(`🔄 Reconnection attempt ${attempts + 1}/${MAX_RECONNECTION_ATTEMPTS} for user ${userUuid} in ${delay}ms...`);
    
    reconnectionAttempts.set(userUuid, attempts + 1);
    
    await new Promise(resolve => setTimeout(resolve, delay));
    
    // Check if already reconnected
    const status = connectionStatus.get(userUuid);
    if (status === 'active') {
      console.log(`✅ User ${userUuid} already reconnected`);
      reconnectionAttempts.delete(userUuid);
      return;
    }
    
    // Try to initialize connection
    console.log(`📡 Attempting to restore connection for user ${userUuid}...`);
    await initializeWhatsAppClient(userUuid, false);
  } catch (error) {
    console.error(`❌ Reconnection failed for user ${userUuid}:`, error.message);
  }
};

/**
 * Handle connection timeout - Only delete auth if it took 30+ seconds to fail
 */
const handleConnectionTimeout = async (userUuid) => {
  console.log(`⏱️ Connection timeout for user ${userUuid}`);
  
  // Clear timeout
  clearConnectionTimeout(userUuid);
  
  // Check how long initialization has been running
  const initStartTime = connectionInitStartTime.get(userUuid);
  const elapsed = initStartTime ? Date.now() - initStartTime : 0;
  const shouldDeleteAuth = elapsed >= AUTH_DELETE_TIMEOUT_MS; // Only delete if 30+ seconds elapsed
  
  console.log(`📊 Connection init elapsed time: ${elapsed}ms. Should delete auth: ${shouldDeleteAuth}`);
  
  // Close existing socket
  const socket = activeSockets.get(userUuid);
  if (socket) {
    try {
      await socket.logout();
    } catch (error) {
      console.log(`ℹ️ Socket already closed for user ${userUuid}`);
    }
    activeSockets.delete(userUuid);
  }
  
  // Only delete auth if it was trying to connect for 30+ seconds
  if (shouldDeleteAuth) {
    console.log(`❌ Connection failed after ${elapsed}ms - deleting auth state for user ${userUuid}`);
    deleteAuthState(userUuid);
    connectionInitStartTime.delete(userUuid);
    reconnectionAttempts.delete(userUuid);
  } else {
    // Short timeout - preserve auth state for quick reconnection
    console.log(`✅ Quick timeout after ${elapsed}ms - preserving auth state for user ${userUuid}`);
    connectionInitStartTime.delete(userUuid);
  }
  
  updateConnectionStatus(userUuid, 'disconnected');
  
  // Attempt automatic reconnection with existing auth
  setTimeout(() => attemptReconnection(userUuid), RECONNECTION_DELAY_MS);
};

/**
 * Initialize WhatsApp client for a user UUID
 */
const initializeWhatsAppClient = async (userUuid, startTimeout = true) => {
  try {
    console.log(`\n🚀 Initializing WhatsApp client for user ${userUuid}`);
    
    // Track initialization start time
    connectionInitStartTime.set(userUuid, Date.now());
    
    // Check if already connected
    const existingSocket = activeSockets.get(userUuid);
    const existingStatus = connectionStatus.get(userUuid);
    
    if (existingSocket && existingSocket.user && existingStatus === 'active') {
      console.log(`✅ Client already connected for user ${userUuid}`);
      connectionInitStartTime.delete(userUuid);
      return existingSocket;
    }

    // Check if auth state exists
    const hasAuthState = authStateExists(userUuid);
    console.log(`📂 Auth state exists for user ${userUuid}: ${hasAuthState}`);

    // Create or use existing auth dir
    const authDir = createAuthStateDir(userUuid);
    
    // Load auth state
    const { state, saveCreds } = await useMultiFileAuthState(authDir);

    // Get latest Baileys version
    const { version } = await fetchLatestBaileysVersion();

    // Create socket with improved connection settings
    const socket = makeWASocket({
      version,
      printQRInTerminal: false,
      auth: state,
      logger: pino({ level: 'silent' }),
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: undefined,
      keepAliveIntervalMs: 25000, // Enable built-in keepalive
      retryRequestDelayMs: 250,
      markOnlineOnConnect: true,
      syncFullHistory: false,
      getMessage: async (key) => {
        return undefined;
      }
    });

    // Save credentials when updated
    socket.ev.on('creds.update', saveCreds);

    // Global error handler
    socket.ev.on('error', (error) => {
      console.error(`❌ Socket error for user ${userUuid}:`, error.message || error);
      
      if (error.message === 'Timed Out' || error.output?.statusCode === 408) {
        console.warn(`⚠️ Timeout error for user ${userUuid} - connection may be slow`);
        return;
      }
    });

    // Start connection timeout if this is a new connection attempt
    if (startTimeout && hasAuthState) {
      clearConnectionTimeout(userUuid);
      
      const timeoutId = setTimeout(() => {
        handleConnectionTimeout(userUuid);
      }, CONNECTION_TIMEOUT_MS);
      
      connectionTimeouts.set(userUuid, timeoutId);
      console.log(`⏰ Connection timeout started (${CONNECTION_TIMEOUT_MS / 1000}s) for user ${userUuid}`);
    }

    // Connection update handler
    socket.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      console.log(`🔔 Connection update for user ${userUuid}:`, { connection, hasQR: !!qr });

      // Handle QR code
      if (qr) {
        console.log(`📱 QR Code generated for user ${userUuid}`);
        try {
          const qrCodeDataURL = await qrcode.toDataURL(qr);

          // Resolve any pending QR code requests
          if (qrCodeData.has(userUuid)) {
            const { resolve, timeoutId } = qrCodeData.get(userUuid);
            if (timeoutId) clearTimeout(timeoutId);
            resolve(qrCodeDataURL);
            qrCodeData.delete(userUuid);
          }
        } catch (error) {
          console.error('Error generating QR code:', error);
          if (qrCodeData.has(userUuid)) {
            const { reject, timeoutId } = qrCodeData.get(userUuid);
            if (timeoutId) clearTimeout(timeoutId);
            reject(error);
            qrCodeData.delete(userUuid);
          }
        }
      }

      // Handle connection close
      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        console.log(`❌ Connection closed for user ${userUuid}:`, {
          statusCode,
          reason: Object.keys(DisconnectReason).find(key => DisconnectReason[key] === statusCode) || 'unknown',
          shouldReconnect,
          errorMessage: lastDisconnect?.error?.message
        });

        clearConnectionTimeout(userUuid);
        updateConnectionStatus(userUuid, 'disconnected');
        activeSockets.delete(userUuid);

        if (statusCode === DisconnectReason.loggedOut) {
          console.log(`🚪 User ${userUuid} logged out - deleting auth state`);
          clearKeepalive(userUuid);
          const authDir = getAuthStateDir(userUuid);
          if (fs.existsSync(authDir)) {
            fs.rmSync(authDir, { recursive: true, force: true });
          }
          authStateRetries.delete(userUuid);
          reconnectionAttempts.delete(userUuid);
        } else if (statusCode === DisconnectReason.connectionReplaced) {
          console.log(`🚫 Connection replaced for user ${userUuid} - another instance connected`);
          clearKeepalive(userUuid);
          const authDir = getAuthStateDir(userUuid);
          if (fs.existsSync(authDir)) {
            fs.rmSync(authDir, { recursive: true, force: true });
          }
          authStateRetries.delete(userUuid);
          reconnectionAttempts.delete(userUuid);
        } else if (shouldReconnect) {
          console.log(`🔄 Connection lost for user ${userUuid} - preserving auth state and attempting reconnect`);
          // Preserve auth state - only delete on explicit logout
          // Don't clear keepalive - let it handle reconnection
          setTimeout(() => attemptReconnection(userUuid), RECONNECTION_DELAY_MS);
        } else {
          clearKeepalive(userUuid);
        }
      }

      // Handle connecting state
      if (connection === 'connecting') {
        console.log(`🔄 User ${userUuid} is connecting...`);
        updateConnectionStatus(userUuid, 'connecting');
      }

      // Handle connection open
      if (connection === 'open') {
        console.log(`✅ WhatsApp connection SUCCESSFULLY established for user ${userUuid}`);

        // Clear connection timeout and init tracking
        clearConnectionTimeout(userUuid);
        connectionInitStartTime.delete(userUuid); // Clear init timer since connection succeeded

        if (!socket.user || !socket.user.id) {
          console.error(`❌ Socket user not available after connection open for user ${userUuid}`);
          return;
        }

        const jid = socket.user.id;
        const whatsappNumber = jid.split('@')[0];

        console.log(`📱 WhatsApp details:`, {
          userUuid,
          jid,
          whatsappNumber,
          userInfo: socket.user
        });

        // Update socket in activeSockets
        activeSockets.set(userUuid, socket);
        
        // Map WhatsApp number to user UUID
        whatsappToUuidMap.set(whatsappNumber, userUuid);

        // Update status
        updateConnectionStatus(userUuid, 'active');

        // Reset reconnection and retry counters on successful connection
        reconnectionAttempts.delete(userUuid);
        resetAuthStateRetries(userUuid);

        // Setup keepalive
        setupKeepalive(userUuid, socket);

        console.log(`✅ Connection setup complete for user ${userUuid}. Ready to send/receive messages.`);
      }
    });

    // Message handler
    socket.ev.on('messages.upsert', async (m) => {
      const messages = m.messages;

      for (const message of messages) {
        if (message.key.fromMe || !message.message) {
          continue;
        }

        // Create unique message ID
        const messageId = `${message.key.remoteJid}_${message.key.id}`;
        
        // Check if already processed
        if (processedMessages.has(messageId)) {
          console.log(`⏭️ Skipping duplicate message: ${messageId}`);
          continue;
        }
        
        // Mark as processed
        processedMessages.set(messageId, Date.now());
        
        // Clean up old processed messages (older than 5 minutes)
        const now = Date.now();
        for (const [id, timestamp] of processedMessages.entries()) {
          if (now - timestamp > MESSAGE_EXPIRY_MS) {
            processedMessages.delete(id);
          }
        }

        const from = message.key.remoteJid;
        const body = message.message.conversation || 
                     message.message.extendedTextMessage?.text ||
                     '';

        if (from && body) {
          await handleIncomingMessage(userUuid, { from, body });
        }
      }
    });

    activeSockets.set(userUuid, socket);
    updateConnectionStatus(userUuid, 'initializing');
    
    return socket;
  } catch (error) {
    console.error(`❌ Error initializing WhatsApp client for user ${userUuid}:`, error);
    clearConnectionTimeout(userUuid);
    throw error;
  }
};

/**
 * Get QR code for a user UUID
 */
const getQRCode = async (userUuid, timeout = 30000) => {
  try {
    console.log(`📱 Getting QR code for user ${userUuid}`);

    // Check if already connected
    const socket = activeSockets.get(userUuid);
    const status = connectionStatus.get(userUuid);

    // If socket exists AND user is authenticated AND connection is active, return existing status
    if (socket && socket.user && status === 'active') {
      console.log(`✅ User ${userUuid} already connected - skipping QR generation`);
      return {
        success: true,
        alreadyConnected: true,
        whatsappNumber: socket.user.id.split(':')[0],
        userId: socket.user.id
      };
    }

    // Only initialize if NOT already active
    if (status !== 'active') {
      console.log(`🔄 Starting new connection for user ${userUuid}`);
      await initializeWhatsAppClient(userUuid);
    }

    // Wait for QR code (20 second timeout for network delays)
    return new Promise((resolve, reject) => {
      const qrTimeout = Math.max(timeout, 20000); // Minimum 20 seconds
      const timeoutId = setTimeout(() => {
        qrCodeData.delete(userUuid);
        console.warn(`⚠️ QR code timeout after ${qrTimeout}ms for user ${userUuid}`);
        const timeoutError = new Error(`QR code generation timeout after ${qrTimeout}ms`);
        timeoutError.isTimeoutError = true;
        reject(timeoutError);
      }, qrTimeout);

      qrCodeData.set(userUuid, { resolve, reject, timeoutId });
    });
  } catch (error) {
    console.error(`❌ Error getting QR code for user ${userUuid}:`, error);
    throw error;
  }
};

/**
 * Disconnect WhatsApp client for a user
 */
const disconnectWhatsApp = async (userUuid) => {
  try {
    console.log(`🔌 Disconnecting WhatsApp for user ${userUuid}`);

    const socket = activeSockets.get(userUuid);
    if (socket) {
      await socket.logout();
      activeSockets.delete(userUuid);
    }

    clearKeepalive(userUuid);
    clearConnectionTimeout(userUuid);
    
    // Force delete auth state
    const authDir = getAuthStateDir(userUuid);
    if (fs.existsSync(authDir)) {
      fs.rmSync(authDir, { recursive: true, force: true });
    }
    
    updateConnectionStatus(userUuid, 'disconnected');

    // Clean up all tracking
    reconnectionAttempts.delete(userUuid);
    authStateRetries.delete(userUuid);

    // Remove WhatsApp number mapping
    for (const [number, uuid] of whatsappToUuidMap.entries()) {
      if (uuid === userUuid) {
        whatsappToUuidMap.delete(number);
      }
    }

    console.log(`✅ WhatsApp disconnected for user ${userUuid}`);
  } catch (error) {
    console.error(`❌ Error disconnecting WhatsApp for user ${userUuid}:`, error);
    throw error;
  }
};

/**
 * Get connection status for a user
 */
const getConnectionStatus = (userUuid) => {
  const status = connectionStatus.get(userUuid);
  const socket = activeSockets.get(userUuid);
  const hasAuth = authStateExists(userUuid);

  return {
    status: status || 'disconnected',
    isConnected: !!(socket && socket.user && status === 'active'),
    hasAuthState: hasAuth
  };
};

/**
 * Handle incoming WhatsApp message - SIMPLIFIED FLOW
 * All messages go through RAG + Gemini
 * Gemini decides if it's an order (returns JSON) or answer (returns text)
 */
const handleIncomingMessage = async (userUuid, { from, body }) => {
  try {
    console.log(`📨 Received message for user ${userUuid} from ${from}: "${body}"`);

    const contactPhone = from.split('@')[0];

    // Get or create conversation
    const conversation = await getOrCreateConversation(userUuid, contactPhone);

    // Log the incoming message
    await logMessage(userUuid, conversation.id, from, body, 'incoming', null);

    // Step 1: Get RAG context
    const ragResult = await ragService.retrieveContext(body, userUuid);
    
    // Step 2: Build prompt that tells Gemini to detect orders
    const prompt = buildOrderDetectionPrompt(body, ragResult.context);
    
    // Step 3: Get response from Gemini (with quota retry)
    let geminiResult;
    try {
      geminiResult = await retryWithBackoff(
        () => geminiService.generateResponse(prompt, { maxTokens: 2048 }),
        3,  // max retries
        2000 // initial delay 2s
      );
    } catch (error) {
      if (error.isQuotaError) {
        console.warn(`❌ Gemini quota still exceeded after retries for user ${userUuid}`);
        throw new Error('API temporarily overloaded - your message will be processed soon');
      }
      throw error;
    }
    let responseText = geminiResult.text;
    
    console.log(`🤖 Gemini response length: ${responseText.length} characters`);
    console.log(`🤖 Full Gemini response: ${responseText}`);

    // Step 4: Check if response is an order JSON
    const orderData = tryParseOrderJSON(responseText);
    
    if (orderData) {
      // It's an order - save to database
      console.log(`🛒 Order detected! Processing order...`);
      await saveOrderFromJSON(userUuid, contactPhone, orderData);
      responseText = `✅ Order placed successfully!\n\n${formatOrderMessage(orderData)}\n\nWe'll process your order shortly!`;
    } else {
      // It's a regular response
      console.log(`💬 Regular answer from Gemini`);
    }

    // Ensure response is a string
    if (typeof responseText !== 'string') {
      responseText = String(responseText);
    }

    // Log and send response
    await logMessage(userUuid, conversation.id, from, responseText, 'outgoing', 'general');
    console.log(`📤 Sending response (${responseText.length} chars): "${responseText.substring(0, 100)}${responseText.length > 100 ? '...' : ''}"`);
    
    await sendMessage(userUuid, contactPhone, responseText);
  } catch (error) {
    console.error(`❌ Error handling incoming message for user ${userUuid}:`, error);
    
    // Handle quota errors gracefully
    if (error.isQuotaError) {
      console.warn(`⏱️ Gemini API quota exceeded for user ${userUuid}`);
      
      // Extract retry-after from error if available
      const retryAfter = error.retryAfter || 60; // Default 60 seconds
      quotaResetTime = new Date(Date.now() + retryAfter * 1000);
      
      // Queue the message for later processing
      if (!messageQueue.has(userUuid)) {
        messageQueue.set(userUuid, []);
      }
      messageQueue.get(userUuid).push({
        from,
        body,
        timestamp: new Date(),
        contactPhone
      });
      
      console.log(`📋 Message queued for user ${userUuid}. Queue size: ${messageQueue.get(userUuid).length}`);
      
      try {
        await sendMessage(userUuid, from.split('@')[0], 
          `⏳ I'm currently at my request limit. Your message has been saved and I'll respond as soon as my quota resets (in ~${retryAfter} seconds).`);
      } catch (sendError) {
        console.error(`❌ Failed to send quota message for user ${userUuid}:`, sendError);
      }
    } else {
      // Other errors
      try {
        await sendMessage(userUuid, from.split('@')[0], "I'm having trouble processing your message right now. Please try again later.");
      } catch (sendError) {
        console.error(`❌ Failed to send error message for user ${userUuid}:`, sendError);
      }
    }
  }
};

/**
 * Build prompt that instructs Gemini to detect orders
 */
const buildOrderDetectionPrompt = (userMessage, ragContext) => {
  return `You are a helpful product support assistant. Here's what we offer:

${ragContext}

User message: "${userMessage}"

**IMPORTANT INSTRUCTIONS:**
1. If the user wants to ORDER/BUY/PURCHASE products, respond with ONLY a raw JSON object (no markdown, no code blocks):
   {"order": {"quantity": 2, "total_price": 11.98, "description": "2x Product Name - detailed specifications"}}

2. If the user is asking a QUESTION or wants INFO about products, respond with helpful text (no JSON).

3. For orders: 
   - Calculate total_price as quantity * unit price
   - Include product name and specific details in description
   - Return ONLY the JSON object, nothing else
   - Do not wrap in markdown code blocks or backticks

4. For questions: Return ONLY helpful text, no JSON.

Answer based only on the products shown above.`;
};

/**
 * Try to parse order JSON from Gemini response
 */
const tryParseOrderJSON = (responseText) => {
  try {
    console.log(`🔍 Attempting to parse order JSON from response...`);
    console.log(`📄 Response length: ${responseText.length} chars`);
    
    let cleanText = responseText.trim();
    
    // Remove markdown code blocks if present (```json ... ``` or ``` ... ```)
    const markdownJsonMatch = cleanText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (markdownJsonMatch) {
      console.log(`📋 Found markdown code block, extracting JSON...`);
      cleanText = markdownJsonMatch[1].trim();
    }
    
    // Find the first { and properly match its closing }
    const jsonStartIndex = cleanText.indexOf('{');
    if (jsonStartIndex === -1) {
      console.log(`📝 No JSON object found in response`);
      return null;
    }
    
    // Find matching closing brace
    let braceCount = 0;
    let jsonEndIndex = -1;
    
    for (let i = jsonStartIndex; i < cleanText.length; i++) {
      if (cleanText[i] === '{') braceCount++;
      if (cleanText[i] === '}') braceCount--;
      
      if (braceCount === 0) {
        jsonEndIndex = i;
        break;
      }
    }
    
    if (jsonEndIndex === -1) {
      console.log(`❌ No valid JSON structure found - unmatched braces (braceCount: ${braceCount})`);
      console.log(`📄 Partial text: ${cleanText}`);
      console.warn(`⚠️ Response may be truncated - try increasing maxOutputTokens`);
      return null;
    }
    
    // Extract the JSON string
    const jsonString = cleanText.substring(jsonStartIndex, jsonEndIndex + 1);
    console.log(`🔎 Extracted JSON (${jsonString.length} chars)`);
    
    // Try to parse it
    const parsed = JSON.parse(jsonString);
    
    // Check if it has 'order' key
    if (parsed.order) {
      console.log(`✅ Valid order JSON detected with ${parsed.order.items?.length || 0} items!`);
      return parsed.order;
    }
    
    console.log(`📝 JSON parsed but no 'order' key found. Keys: ${Object.keys(parsed).join(', ')}`);
    return null;
  } catch (error) {
    // Not JSON, regular response
    console.log(`❌ Failed to parse JSON: ${error.message}`);
    return null;
  }
};

/**
 * Save order from JSON data
 */
const saveOrderFromJSON = async (userEmail, contactPhone, orderData) => {
  try {
    if (!userEmail) {
      throw new Error('user email is required');
    }

    console.log(`💾 Saving order for user email: ${userEmail}`);

    // Store order with user_uuid (email) in the main column for easy querying
    const { data: order, error } = await supabase
      .from('orders')
      .insert([
        {
          user_uuid: userEmail,  // Store email in user_uuid column
          contact: contactPhone,
          quantity: orderData.quantity || 1,
          description: orderData.description || 'No description',
          total_price: orderData.total_price || 0,
          status: 'pending'
        }
      ])
      .select()
      .single();

    if (error) throw error;

    console.log(`✅ Order saved: ${order.id} for user: ${userEmail}`);
    return order;
  } catch (error) {
    console.error('Error saving order:', error);
    throw error;
  }
};

/**
 * Format order message for WhatsApp
 */
const formatOrderMessage = (orderData) => {
  return `📦 Order Summary:
${orderData.description}

📊 Quantity: ${orderData.quantity}
💰 Total: Rs. ${orderData.total_price.toFixed(2)}`;
};



/**
 * Get or create conversation (using user_uuid)
 */
const getOrCreateConversation = async (userUuid, contactPhone) => {
  try {
    const { data: existing } = await supabase
      .from('chatbot_conversations')
      .select('*')
      .eq('user_uuid', userUuid)
      .eq('contact_phone', contactPhone)
      .single();

    if (existing) {
      await supabase
        .from('chatbot_conversations')
        .update({ last_message_at: new Date().toISOString() })
        .eq('id', existing.id);

      return existing;
    }

    const { data: newConversation, error } = await supabase
      .from('chatbot_conversations')
      .insert([
        {
          user_uuid: userUuid,
          contact_phone: contactPhone,
          state: 'idle',
          order_data: {},
          last_message_at: new Date().toISOString()
        }
      ])
      .select()
      .single();

    if (error) throw error;
    return newConversation;
  } catch (error) {
    console.error(`❌ Error getting/creating conversation for user ${userUuid}:`, error);
    throw error;
  }
};

/**
 * Update conversation state
 */
const updateConversationState = async (conversationId, state, orderData) => {
  try {
    await supabase
      .from('chatbot_conversations')
      .update({
        state,
        order_data: orderData,
        last_message_at: new Date().toISOString()
      })
      .eq('id', conversationId);
  } catch (error) {
    console.error('❌ Error updating conversation state:', error);
  }
};

/**
 * Log message to database (using user_uuid)
 */
const logMessage = async (userUuid, conversationId, from, body, direction, intent) => {
  try {
    await supabase.from('chatbot_messages').insert([
      {
        conversation_id: conversationId,
        user_uuid: userUuid,
        sender: from,
        direction,
        body,
        intent,
        message_type: 'text'
      }
    ]);
  } catch (error) {
    console.error(`❌ Error logging message for user ${userUuid}:`, error);
  }
};

/**
 * Send WhatsApp message with retry logic
 */
const sendMessage = async (userUuid, to, message, retryCount = 0) => {
  const MAX_RETRIES = 6;
  const RETRY_DELAY = 2000;

  try {
    // First try exact match
    let socket = activeSockets.get(userUuid);
    let status = connectionStatus.get(userUuid);

    // If not found, try to find socket by checking all keys
    if (!socket) {
      console.log(`🔍 Socket not found for ${userUuid}, checking all active sockets...`);
      console.log(`🔑 Available socket keys:`, Array.from(activeSockets.keys()));

      // Try to find socket by WhatsApp number mapping
      for (const [key, sock] of activeSockets.entries()) {
        if (sock && sock.user) {
          const whatsappNumber = sock.user.id?.split('@')[0];
          if (whatsappToUuidMap.get(whatsappNumber) === userUuid) {
            console.log(`✅ Found socket by WhatsApp mapping: ${key} -> ${userUuid}`);
            socket = sock;
            status = connectionStatus.get(key);
            break;
          }
        }
      }

      // Last resort: if only one socket exists, use it
      if (!socket && activeSockets.size === 1) {
        const [firstKey, firstSocket] = Array.from(activeSockets.entries())[0];
        console.log(`⚠️ Using single available socket (key: ${firstKey}) for user: ${userUuid}`);
        socket = firstSocket;
        status = connectionStatus.get(firstKey);
      }
    }

    console.log(`🔍 Socket check for user ${userUuid}:`, {
      hasSocket: !!socket,
      hasUser: !!(socket && socket.user),
      userId: socket?.user?.id,
      status: status,
      attempt: retryCount + 1
    });

    if (!socket || !socket.user || status !== 'active') {
      if (retryCount < MAX_RETRIES) {
        console.warn(`⚠️ Socket not ready for user ${userUuid} (attempt ${retryCount + 1}/${MAX_RETRIES}). Status: ${status}. Retrying in ${RETRY_DELAY}ms...`);
        
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
        
        return sendMessage(userUuid, to, message, retryCount + 1);
      } else {
        throw new Error(`WhatsApp client not ready for user ${userUuid} after ${MAX_RETRIES} attempts`);
      }
    }

    let jid = to;
    if (!jid.includes('@')) {
      jid = `${jid}@s.whatsapp.net`;
    }

    console.log(`📤 Sending message from user ${userUuid} to ${jid}`);
    
    const sendPromise = socket.sendMessage(jid, { text: message });
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Message send timeout')), 30000)
    );
    
    try {
      await Promise.race([sendPromise, timeoutPromise]);
      console.log(`✅ Message sent successfully from user ${userUuid} to ${jid}`);
      return;
    } catch (sendError) {
      if (sendError.message === 'Timed Out' || sendError.message === 'Message send timeout' || sendError.output?.statusCode === 408) {
        console.warn(`⚠️ Message send timeout for user ${userUuid}`);
        
        if (retryCount < MAX_RETRIES) {
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
          return sendMessage(userUuid, to, message, retryCount + 1);
        } else {
          console.warn(`⚠️ Message may still be delivered for user ${userUuid}`);
          return;
        }
      }
      
      throw sendError;
    }
  } catch (error) {
    console.error(`❌ Error sending message for user ${userUuid}:`, error.message);
    throw error;
  }
};

/**
 * Process queued messages when quota resets
 */
const processQueuedMessages = async () => {
  if (messageQueue.size === 0 || !quotaResetTime) {
    return;
  }

  const now = new Date();
  if (now < quotaResetTime) {
    console.log(`⏳ Quota still on cooldown. Retry in ${Math.ceil((quotaResetTime - now) / 1000)}s`);
    return;
  }

  console.log(`✅ Quota reset! Processing ${Array.from(messageQueue.values()).reduce((sum, arr) => sum + arr.length, 0)} queued messages...`);
  quotaResetTime = null;

  for (const [userUuid, messages] of messageQueue.entries()) {
    for (const msg of messages) {
      try {
        console.log(`📨 Processing queued message for user ${userUuid}: "${msg.body.substring(0, 50)}..."`);
        await handleIncomingMessage(userUuid, msg.from, msg.body, msg.contactPhone);
      } catch (error) {
        if (error.isQuotaError) {
          console.warn(`⏱️ Quota hit again during queue processing`);
          return; // Stop processing, quota hit again
        }
        console.error(`❌ Error processing queued message:`, error.message);
      }
    }
    messageQueue.delete(userUuid);
  }

  console.log(`✅ Finished processing queued messages`);
};

/**
 * Setup periodic queue processor
 */
const setupQueueProcessor = () => {
  setInterval(processQueuedMessages, 10000); // Check every 10 seconds
};

/**
 * Get user UUID by WhatsApp number
 */
const getUserUuidByWhatsAppNumber = (whatsappNumber) => {
  const cleanNumber = whatsappNumber.split('@')[0];
  return whatsappToUuidMap.get(cleanNumber);
};

module.exports = {
  initializeWhatsAppClient,
  getQRCode,
  disconnectWhatsApp,
  getConnectionStatus,
  sendMessage,
  getUserUuidByWhatsAppNumber,
  deleteAuthState,
  resetAuthState,
  authStateExists,
  resetAuthStateRetries,
  setupQueueProcessor, // Export queue processor
  activeSockets  // Export the Map so controller can access it
};
