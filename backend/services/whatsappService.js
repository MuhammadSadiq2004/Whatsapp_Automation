const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode');
const path = require('path');
const fs = require('fs');
const supabase = require('../config/supabase');
const ragService = require('./ragService');
const geminiService = require('./geminiService');
const orderService = require('./orderService');
// DSL (Little Language) imports for structured intent parsing
const { parseAndInterpret, IntentType, ActionType, needsGemini } = require('../dsl');
// Note: sharedState is used for noting mode to avoid circular dependency with schedulerService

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
// Map user UUIDs to their WhatsApp numbers (reverse lookup)
const uuidToWhatsappMap = new Map();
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

// Simple log level control for WhatsApp service
// Levels: none < error < warn < info < debug
const LOG_LEVELS = { none: 0, error: 1, warn: 2, info: 3, debug: 4 };
const CURRENT_LOG_LEVEL = LOG_LEVELS[(process.env.WHATSAPP_LOG_LEVEL || 'warn').toLowerCase()] ?? LOG_LEVELS.warn;

const logDebug = (...args) => {
  if (CURRENT_LOG_LEVEL >= LOG_LEVELS.debug) console.log(...args);
};

const logInfo = (...args) => {
  if (CURRENT_LOG_LEVEL >= LOG_LEVELS.info) console.log(...args);
};

const logWarn = (...args) => {
  if (CURRENT_LOG_LEVEL >= LOG_LEVELS.warn) console.warn(...args);
};

const logError = (...args) => {
  if (CURRENT_LOG_LEVEL >= LOG_LEVELS.error) console.error(...args);
};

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
        logWarn(`⚠️ Connection issue for user ${userUuid}. Retry ${currentRetries + 1}/${MAX_AUTH_STATE_RETRIES} - keeping auth state`);
        authStateRetries.set(userUuid, currentRetries + 1);
        return false; // Don't delete yet
      }
      
      logWarn(`🗑️ Max retries reached. Deleting auth state for user ${userUuid}`);
      fs.rmSync(authDir, { recursive: true, force: true });
      authStateRetries.delete(userUuid);
      logInfo(`✅ Auth state deleted for user ${userUuid}`);
      return true;
    }
    return false;
  } catch (error) {
    logError(`❌ Error deleting auth state for user ${userUuid}:`, error);
    if (retryCount < 2) {
      logWarn('Retrying auth state deletion...');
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
  logDebug(`✅ Reset auth state retry counter for user ${userUuid}`);
};

/**
 * Reset auth state (delete and recreate)
 */
const resetAuthState = async (userUuid, forceDelete = false) => {
  logInfo(`🔄 Resetting auth state for user ${userUuid}`);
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
  logInfo(`✅ Auth state reset complete for user ${userUuid}`);
};

/**
 * Update connection status (in-memory only)
 */
const updateConnectionStatus = (userUuid, status) => {
  connectionStatus.set(userUuid, status);
  logInfo(`📊 Connection status for user ${userUuid}: ${status}`);
};

/**
 * Clear connection timeout
 */
const clearConnectionTimeout = (userUuid) => {
  if (connectionTimeouts.has(userUuid)) {
    clearTimeout(connectionTimeouts.get(userUuid));
    connectionTimeouts.delete(userUuid);
    logDebug(`⏰ Cleared connection timeout for user ${userUuid}`);
  }
};

/**
 * Clear keepalive timer
 */
const clearKeepalive = (userUuid) => {
  if (keepaliveTimers.has(userUuid)) {
    clearInterval(keepaliveTimers.get(userUuid));
    keepaliveTimers.delete(userUuid);
    logDebug(`🔄 Cleared keepalive for user ${userUuid}`);
  }
};

/**
 * Setup keepalive ping to maintain connection
 */
const setupKeepalive = (userUuid, socket) => {
  clearKeepalive(userUuid);

  logInfo(`🔄 Setting up keepalive for user ${userUuid} (every ${KEEPALIVE_INTERVAL_MS / 1000}s)`);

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
          // Reset reconnection attempts on successful keepalive
          if (reconnectionAttempts.get(userUuid) > 0) {
            logInfo(`✅ Reconnection successful for user ${userUuid}`);
          }
          reconnectionAttempts.delete(userUuid);
        } catch (pingError) {
          if (pingError.message === 'Timed Out' || pingError.message === 'Presence update timeout' || pingError.output?.statusCode === 408) {
            logWarn(`⚠️ Keepalive slow for user ${userUuid} - will retry in next interval`);
          } else {
            logError(`❌ Keepalive error for user ${userUuid}: ${pingError.message}`);
          }
        }
      } else if (!socket?.user && status !== 'active' && authStateExists(userUuid)) {
        // Connection lost but auth state exists - try to reconnect
        const attempts = reconnectionAttempts.get(userUuid) || 0;
        if (attempts < MAX_RECONNECTION_ATTEMPTS) {
          logInfo(`🔄 Auto-reconnect: Attempt ${attempts + 1}/${MAX_RECONNECTION_ATTEMPTS} for user ${userUuid}`);
          await attemptReconnection(userUuid);
        }
      }
    } catch (error) {
      logError(`❌ Keepalive error for user ${userUuid}: ${error.message}`);
    }
  }, KEEPALIVE_INTERVAL_MS);

  keepaliveTimers.set(userUuid, interval);
  logDebug(`✓ Keepalive interval set for user ${userUuid} (every ${KEEPALIVE_INTERVAL_MS / 1000} seconds)`);
};

/**
 * Attempt to reconnect with exponential backoff
 */
const attemptReconnection = async (userUuid) => {
  try {
    const attempts = reconnectionAttempts.get(userUuid) || 0;
    
    if (attempts >= MAX_RECONNECTION_ATTEMPTS) {
      logWarn(`❌ Max reconnection attempts reached for user ${userUuid}. Keeping auth state for manual recovery.`);
      reconnectionAttempts.delete(userUuid);
      return;
    }
    
    const delay = RECONNECTION_DELAY_MS * Math.pow(2, attempts); // Exponential backoff
    logInfo(`🔄 Reconnection attempt ${attempts + 1}/${MAX_RECONNECTION_ATTEMPTS} for user ${userUuid} in ${delay}ms...`);
    
    reconnectionAttempts.set(userUuid, attempts + 1);
    
    await new Promise(resolve => setTimeout(resolve, delay));
    
    // Check if already reconnected
    const status = connectionStatus.get(userUuid);
    if (status === 'active') {
      logInfo(`✅ User ${userUuid} already reconnected`);
      reconnectionAttempts.delete(userUuid);
      return;
    }
    
    // Try to initialize connection
    logInfo(`📡 Attempting to restore connection for user ${userUuid}...`);
    await initializeWhatsAppClient(userUuid, false);
  } catch (error) {
    logError(`❌ Reconnection failed for user ${userUuid}: ${error.message}`);
  }
};

/**
 * Handle connection timeout - Only delete auth if it took 30+ seconds to fail
 */
const handleConnectionTimeout = async (userUuid) => {
  logWarn(`⏱️ Connection timeout for user ${userUuid}`);
  
  // Clear timeout
  clearConnectionTimeout(userUuid);
  
  // Check how long initialization has been running
  const initStartTime = connectionInitStartTime.get(userUuid);
  const elapsed = initStartTime ? Date.now() - initStartTime : 0;
  
  logInfo(`📊 Connection init elapsed time: ${elapsed}ms. Preserving auth state on timeout.`);
  
  // Close existing socket
  const socket = activeSockets.get(userUuid);
  if (socket) {
    try {
      await socket.logout();
    } catch (error) {
      logDebug(`ℹ️ Socket already closed for user ${userUuid}`);
    }
    activeSockets.delete(userUuid);
  }
  
  // Preserve auth state on timeout; rely on explicit logged-out events to clear invalid sessions
  connectionInitStartTime.delete(userUuid);
  
  updateConnectionStatus(userUuid, 'disconnected');
  
  // Attempt automatic reconnection with existing auth
  setTimeout(() => attemptReconnection(userUuid), RECONNECTION_DELAY_MS);
};

/**
 * Initialize WhatsApp client for a user UUID
 */
const initializeWhatsAppClient = async (userUuid, startTimeout = true) => {
  try {
    logInfo(`\n🚀 Initializing WhatsApp client for user ${userUuid}`);
    
    // Track initialization start time
    connectionInitStartTime.set(userUuid, Date.now());
    
    // Check if already connected
    const existingSocket = activeSockets.get(userUuid);
    const existingStatus = connectionStatus.get(userUuid);
    
    if (existingSocket && existingSocket.user && existingStatus === 'active') {
      logInfo(`✅ Client already connected for user ${userUuid}`);
      connectionInitStartTime.delete(userUuid);
      return existingSocket;
    }

    // Check if auth state exists
    const hasAuthState = authStateExists(userUuid);
    logInfo(`📂 Auth state exists for user ${userUuid}: ${hasAuthState}`);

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
      logError(`❌ Socket error for user ${userUuid}: ${error.message || error}`);
      
      if (error.message === 'Timed Out' || error.output?.statusCode === 408) {
        logWarn(`⚠️ Timeout error for user ${userUuid} - connection may be slow`);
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
      logDebug(`⏰ Connection timeout started (${CONNECTION_TIMEOUT_MS / 1000}s) for user ${userUuid}`);
    }

    // Connection update handler
    socket.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      logDebug(`🔔 Connection update for user ${userUuid}:`, { connection, hasQR: !!qr });

      // Handle QR code
      if (qr) {
        logInfo(`📱 QR Code generated for user ${userUuid}`);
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
          logError('Error generating QR code:', error);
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
        const reasonKey = Object.keys(DisconnectReason).find(key => DisconnectReason[key] === statusCode) || 'unknown';
        let shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        // Avoid noisy auto-reconnect loops for QR timeouts
        if (
          statusCode === DisconnectReason.connectionLost &&
          lastDisconnect?.error?.message === 'QR refs attempts ended'
        ) {
          shouldReconnect = false;
        }

        // Do not auto-reconnect when another instance took over
        if (statusCode === DisconnectReason.connectionReplaced) {
          shouldReconnect = false;
        }

        const closeInfo = {
          statusCode,
          reason: reasonKey,
          shouldReconnect,
          errorMessage: lastDisconnect?.error?.message
        };

        if (
          statusCode === DisconnectReason.connectionLost &&
          lastDisconnect?.error?.message === 'QR refs attempts ended'
        ) {
          // QR not scanned in time – noisy but not critical
          logDebug('❌ Connection closed after QR timeout:', closeInfo);
        } else {
          logWarn(`❌ Connection closed for user ${userUuid}:`, closeInfo);
        }

        clearConnectionTimeout(userUuid);
        updateConnectionStatus(userUuid, 'disconnected');
        activeSockets.delete(userUuid);

        if (statusCode === DisconnectReason.loggedOut) {
          logInfo(`🚪 User ${userUuid} logged out - deleting auth state`);
          clearKeepalive(userUuid);
          const authDir = getAuthStateDir(userUuid);
          if (fs.existsSync(authDir)) {
            fs.rmSync(authDir, { recursive: true, force: true });
          }
          authStateRetries.delete(userUuid);
          reconnectionAttempts.delete(userUuid);
        } else if (statusCode === DisconnectReason.connectionReplaced) {
          // Another Baileys instance took over; keep auth on disk so we can recover later
          logWarn(`🚫 Connection replaced for user ${userUuid} - another instance connected`);
          clearKeepalive(userUuid);
          authStateRetries.delete(userUuid);
          reconnectionAttempts.delete(userUuid);
        } else if (shouldReconnect) {
          logInfo(`🔄 Connection lost for user ${userUuid} - preserving auth state and attempting reconnect`);
          // Preserve auth state - only delete on explicit logout
          // Don't clear keepalive - let it handle reconnection
          setTimeout(() => attemptReconnection(userUuid), RECONNECTION_DELAY_MS);
        } else {
          clearKeepalive(userUuid);
        }
      }

      // Handle connecting state
      if (connection === 'connecting') {
        logInfo(`🔄 User ${userUuid} is connecting...`);
        updateConnectionStatus(userUuid, 'connecting');
      }

      // Handle connection open
      if (connection === 'open') {
        logInfo(`✅ WhatsApp connection SUCCESSFULLY established for user ${userUuid}`);

        // Clear connection timeout and init tracking
        clearConnectionTimeout(userUuid);
        connectionInitStartTime.delete(userUuid); // Clear init timer since connection succeeded

        if (!socket.user || !socket.user.id) {
          logError(`❌ Socket user not available after connection open for user ${userUuid}`);
          return;
        }

        const jid = socket.user.id;
        const rawWhatsappNumber = jid.split('@')[0];
        // Clean the number - remove any suffix like :16, :17 etc
        const whatsappNumber = rawWhatsappNumber.split(':')[0];

        logDebug(`📱 WhatsApp details:`, {
          userUuid,
          jid,
          rawWhatsappNumber,
          whatsappNumber,
          userInfo: socket.user
        });

        // Update socket in activeSockets
        activeSockets.set(userUuid, socket);
        
        // Map WhatsApp number to user UUID (both directions for quick lookup)
        whatsappToUuidMap.set(whatsappNumber, userUuid);
        uuidToWhatsappMap.set(userUuid, whatsappNumber);
        
        logInfo(`📱 WhatsApp connected: ${whatsappNumber} for user ${userUuid}`);

        // Update status
        updateConnectionStatus(userUuid, 'active');

        // Reset reconnection and retry counters on successful connection
        reconnectionAttempts.delete(userUuid);
        resetAuthStateRetries(userUuid);

        // Setup keepalive
        setupKeepalive(userUuid, socket);

        logInfo(`✅ Connection setup complete for user ${userUuid}. Ready to send/receive messages.`);
      }
    });

    // Message handler
    socket.ev.on('messages.upsert', async (m) => {
      const messages = m.messages;

      for (const message of messages) {
        if (message.key.fromMe || !message.message) {
          continue;
        }

        // Create unique message ID PER USER to handle multi-user scenarios
        // This ensures each user processes messages on their own connection independently
        const messageId = `${userUuid}_${message.key.remoteJid}_${message.key.id}`;
        
        // Check if already processed by THIS user
        if (processedMessages.has(messageId)) {
          logDebug(`⏭️ Skipping duplicate message for ${userUuid}: ${messageId}`);
          continue;
        }
        
        // Mark as processed by THIS user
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
          console.log(`📩 [${userUuid}] Processing message from ${from}: "${body.substring(0, 50)}..."`);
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
    logInfo(`📱 Getting QR code for user ${userUuid}`);

    // Check if already connected
    const socket = activeSockets.get(userUuid);
    const status = connectionStatus.get(userUuid);

    // If socket exists AND user is authenticated AND connection is active, return existing status
    if (socket && socket.user && status === 'active') {
      logInfo(`✅ User ${userUuid} already connected - skipping QR generation`);
      return {
        success: true,
        alreadyConnected: true,
        whatsappNumber: socket.user.id.split(':')[0],
        userId: socket.user.id
      };
    }

    // Only initialize if NOT already active
    if (status !== 'active') {
      logInfo(`🔄 Starting new connection for user ${userUuid}`);
      await initializeWhatsAppClient(userUuid);
    }

    // Wait for QR code (20 second timeout for network delays)
    return new Promise((resolve, reject) => {
      const qrTimeout = Math.max(timeout, 20000); // Minimum 20 seconds
      const timeoutId = setTimeout(() => {
        qrCodeData.delete(userUuid);
        logWarn(`⚠️ QR code timeout after ${qrTimeout}ms for user ${userUuid}`);
        const timeoutError = new Error(`QR code generation timeout after ${qrTimeout}ms`);
        timeoutError.isTimeoutError = true;
        reject(timeoutError);
      }, qrTimeout);

      qrCodeData.set(userUuid, { resolve, reject, timeoutId });
    });
  } catch (error) {
    logError(`❌ Error getting QR code for user ${userUuid}:`, error);
    throw error;
  }
};

/**
 * Disconnect WhatsApp client for a user
 */
const disconnectWhatsApp = async (userUuid) => {
  try {
    logInfo(`🔌 Disconnecting WhatsApp for user ${userUuid}`);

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

    logInfo(`✅ WhatsApp disconnected for user ${userUuid}`);
  } catch (error) {
    logError(`❌ Error disconnecting WhatsApp for user ${userUuid}:`, error);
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
 * Clean WhatsApp number - remove device suffix like :16, :17
 */
const cleanWhatsappNumber = (rawNumber) => {
  if (!rawNumber) return null;
  // Remove @s.whatsapp.net or @g.us suffix first
  let number = rawNumber.split('@')[0];
  // Remove device suffix like :16, :17
  number = number.split(':')[0];
  return number;
};

/**
 * Handle incoming WhatsApp message - DSL-POWERED FLOW
 * 
 * This implements the "DSL first, Gemini second" pattern:
 * 1. First, parse the message using the DSL (little language)
 * 2. If DSL recognizes a clear intent (order, cancel, track, help, greeting, thanks):
 *    - Use the DSL response directly (deterministic)
 * 3. If DSL returns needsGemini=true (genericQuestion or unknown):
 *    - Forward to RAG/Gemini for intelligent response
 * 
 * Uses stored WhatsApp number from connection to lookup user by phone
 */
const handleIncomingMessage = async (userUuid, { from, body }) => {
  try {
    // Get the WhatsApp number that received this message (stored when connection opened)
    const receivingNumber = uuidToWhatsappMap.get(userUuid);
    
    console.log(`📨 Message received | WhatsApp: ${receivingNumber} | From: ${from} | Body: "${body.substring(0, 50)}"`);

    if (!receivingNumber) {
      console.log(`❌ Could not determine receiving WhatsApp number for ${userUuid}, skipping`);
      return;
    }

    // LOOKUP: Find user by their WhatsApp number (phone column)
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('email, module_type, phone')
      .eq('phone', receivingNumber)
      .single();

    if (userError || !userData) {
      console.log(`⚠️ No user found for WhatsApp number ${receivingNumber}: ${userError?.message}`);
      return;
    }

    const ownerEmail = userData.email;
    const moduleType = userData.module_type || 'chatbot';
    
    console.log(`✅ Found user: ${ownerEmail} | phone: ${receivingNumber} | module: ${moduleType}`);

    // SCHEDULER USER: Skip all processing (scheduler sends messages, doesn't reply)
    if (moduleType === 'scheduler') {
      console.log(`📅 SKIP: ${receivingNumber} is scheduler - no auto-reply`);
      
      // Only handle "get jid" command for capturing groups
      const sharedState = require('./sharedState');
      if (body.toLowerCase().trim() === 'get jid' && from.endsWith('@g.us')) {
        if (sharedState.isInNotingMode(ownerEmail)) {
          let groupName = from;
          try {
            if (socket) {
              const groupMetadata = await socket.groupMetadata(from);
              if (groupMetadata?.subject) groupName = groupMetadata.subject;
            }
          } catch (err) {
            logWarn(`⚠️ Could not get group metadata: ${err.message}`);
          }
          const result = sharedState.addCapturedGroupJid(ownerEmail, from, groupName);
          if (result.success) {
            await sendMessage(ownerEmail, from, `✅ Group JID captured!\n\nName: ${groupName}\nJID: ${from}`);
          }
        }
      }
      return; // EXIT - scheduler doesn't auto-reply
    }

    // CHATBOT USER: Process with DSL + AI
    console.log(`🤖 CHATBOT: Processing message for ${receivingNumber} (${ownerEmail})`);
    
    const contactPhone = from.split('@')[0];
    const sharedState = require('./sharedState');

    // Handle "get jid" command
    if (body.toLowerCase().trim() === 'get jid' && from.endsWith('@g.us')) {
      if (sharedState.isInNotingMode(ownerEmail)) {
        let groupName = from;
        try {
          if (socket) {
            const groupMetadata = await socket.groupMetadata(from);
            if (groupMetadata?.subject) groupName = groupMetadata.subject;
          }
        } catch (err) {
          logWarn(`⚠️ Could not get group metadata: ${err.message}`);
        }
        const result = sharedState.addCapturedGroupJid(ownerEmail, from, groupName);
        if (result.success) {
          await sendMessage(ownerEmail, from, `✅ Group JID captured!\n\nName: ${groupName}\nJID: ${from}`);
        }
        return;
      }
    }

    // Get or create conversation
    const conversation = await getOrCreateConversation(ownerEmail, contactPhone);

    // Log the incoming message
    await logMessage(ownerEmail, conversation.id, from, body, 'incoming', null);

    // =====================================================
    // STEP 1: Parse message using DSL (little language)
    // =====================================================
    // This uses regex tokenization + recursive-descent parser
    // to extract structured intents from user messages
    const dslContext = {
      userId: ownerEmail,
      phoneNumber: contactPhone,
      services: {
        orderService: {
          createOrder: async (userId, phone, orderData) => {
            return await orderService.createOrder(userId, phone, orderData);
          },
          getOrderById: orderService.getOrderById,
          updateOrderStatus: orderService.updateOrderStatus,
          getOrdersByUserUuid: orderService.getOrdersByUserUuid,
          // Product validation - check if product exists before creating order
          getProductsByUserUuid: orderService.getProductsByUserUuid,
          // Stock management - deduct stock when order is placed
          updateProductStock: orderService.updateProductStock
        }
      }
    };

    const dslResult = await parseAndInterpret(body, dslContext);
    
    console.log(`📝 DSL Result for "${body.substring(0, 30)}...":`, {
      intent: dslResult.intent.type,
      action: dslResult.action,
      needsGemini: dslResult.needsGemini
    });

    let responseText;
    let intentType = dslResult.intent.type;

    // =====================================================
    // STEP 2: Route based on DSL result
    // =====================================================
    if (!dslResult.needsGemini) {
      // DSL handled this intent directly (order, cancel, track, help, greeting, thanks)
      // Use the deterministic response from the DSL
      responseText = dslResult.replySuggestion;
      
      console.log(`✅ DSL handled intent: ${intentType} -> ${dslResult.action}`);
      
      // Log the intent type for analytics
      await logMessage(ownerEmail, conversation.id, from, responseText, 'outgoing', intentType);
    } else {
      // DSL returned needsGemini=true (genericQuestion or unknown)
      // Forward to RAG/Gemini for intelligent response
      console.log(`🤖 Forwarding to Gemini: ${intentType}`);

    // Get RAG context
    const ragResult = await ragService.retrieveContext(body, ownerEmail);
    
    let geminiResult;
    try {
        // Get available products for context
        let availableProducts = [];
        try {
          availableProducts = await orderService.getProductsByUserUuid(ownerEmail) || [];
        } catch (e) {
          console.log('Could not fetch products for context:', e.message);
        }
        
        const productContext = availableProducts.length > 0
          ? `\n\nAVAILABLE PRODUCTS IN CATALOG:\n${availableProducts.slice(0, 10).map(p => `- ${p.name}${p.price ? ` (Rs. ${p.price})` : ''}: ${p.description || 'No description'}`).join('\n')}`
          : '\n\nNOTE: No products have been added to the catalog yet.';
        
        if (ragResult.found) {
          // RAG found relevant documents - use them to generate response
          const prompt = buildOrderDetectionPrompt(body, ragResult.context);
      geminiResult = await retryWithBackoff(
        () => geminiService.generateResponse(prompt, { maxTokens: 2048 }),
        3, 2000
      );
        } else {
          // No relevant documents - use general Gemini response WITH product context
          geminiResult = await retryWithBackoff(
            () => geminiService.generateResponse(
              `You are a helpful customer service assistant for a business.
               
               The user said: "${body}"
               ${productContext}
               
               INSTRUCTIONS:
               1. If user is asking about a product that EXISTS in the catalog above:
                  - Tell them about the product
                  - Show them how to order: "To order, say: ORDER: <quantity> x <product name>"
                  - Example: "ORDER: 2 x Paracetamol 500mg"
               
               2. If user is asking about a product NOT in the catalog:
                  - Politely say we don't have that specific product
                  - Suggest similar products if available
                  - Ask them to check our available products
               
               3. If no products exist in catalog:
                  - Tell them the catalog is being set up
                  - Ask them to check back later or contact support
               
               4. For general questions, be helpful and friendly.
               
               IMPORTANT: 
               - Do NOT mention "WhatsApp automation system" - just act as a helpful assistant
               - Be specific about products if they exist
               - Keep response concise (2-3 sentences max)
               
               Respond naturally:`,
              { maxTokens: 1024 }
            ),
            3, 2000
          );
        }
    } catch (error) {
      if (error.isQuotaError) {
        console.warn(`❌ Gemini quota exceeded for ${ownerEmail}`);
        await sendMessage(ownerEmail, contactPhone, `⏳ I'm temporarily unavailable. Please try again in a few minutes.`);
        return;
      }
      throw error;
    }
    
      responseText = geminiResult.text;

      // Check if Gemini response is an order (for backward compatibility)
    const orderData = tryParseOrderJSON(responseText);
    if (orderData) {
        logInfo('🛒 Order detected from Gemini response!');
      await saveOrderFromJSON(ownerEmail, contactPhone, orderData);
      responseText = `✅ Order placed successfully!\n\n${formatOrderMessage(orderData)}`;
        intentType = 'order';
      }

      // Log the response
      await logMessage(ownerEmail, conversation.id, from, responseText, 'outgoing', intentType);
    }

    // Send response
    await sendMessage(ownerEmail, contactPhone, responseText);
    
    console.log(`✅ Response sent to ${contactPhone} (intent: ${intentType}, dslHandled: ${!dslResult.needsGemini})`);
    
  } catch (error) {
    logError(`❌ Error handling message:`, error);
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

3. For orders - CRITICAL RULES: 
   - **QUANTITY**: Extract from user message. If user says "3 paracetamol" then quantity=3. If not specified, use quantity=1
   - **PRICE**: Extract ONLY from the product information above (RAG context). DO NOT make up prices. Use the exact price shown.
   - **TOTAL_PRICE**: Calculate as quantity * unit price from RAG context
   - **DESCRIPTION**: Include quantity, product name and specific details from RAG context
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
    logDebug('🔍 Attempting to parse order JSON from response...');
    logDebug(`📄 Response length: ${responseText.length} chars`);
    
    let cleanText = responseText.trim();
    
    // Remove markdown code blocks if present (```json ... ``` or ``` ... ```)
    const markdownJsonMatch = cleanText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (markdownJsonMatch) {
      logDebug('📋 Found markdown code block, extracting JSON...');
      cleanText = markdownJsonMatch[1].trim();
    }
    
    // Find the first { and properly match its closing }
    const jsonStartIndex = cleanText.indexOf('{');
    if (jsonStartIndex === -1) {
      logDebug('📝 No JSON object found in response');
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
      logDebug(`❌ No valid JSON structure found - unmatched braces (braceCount: ${braceCount})`);
      logDebug(`📄 Partial text: ${cleanText}`);
      logWarn('⚠️ Response may be truncated - try increasing maxOutputTokens');
      return null;
    }
    
    // Extract the JSON string
    const jsonString = cleanText.substring(jsonStartIndex, jsonEndIndex + 1);
    logDebug(`🔎 Extracted JSON (${jsonString.length} chars)`);
    
    // Try to parse it
    const parsed = JSON.parse(jsonString);
    
    // Check if it has 'order' key
    if (parsed.order) {
      logInfo(`✅ Valid order JSON detected with ${parsed.order.items?.length || 0} items!`);
      return parsed.order;
    }
    
    logDebug(`📝 JSON parsed but no 'order' key found. Keys: ${Object.keys(parsed).join(', ')}`);
    return null;
  } catch (error) {
    // Not JSON, regular response
    logDebug(`❌ Failed to parse JSON: ${error.message}`);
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

    logInfo(`💾 Saving order for user email: ${userEmail}`);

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

    logInfo(`✅ Order saved: ${order.id} for user: ${userEmail}`);
    return order;
  } catch (error) {
    logError('Error saving order:', error);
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
    logError(`❌ Error getting/creating conversation for user ${userUuid}:`, error);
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
    logError('❌ Error updating conversation state:', error);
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
    logError(`❌ Error logging message for user ${userUuid}:`, error);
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
      logDebug(`🔍 Socket not found for ${userUuid}, checking all active sockets...`);
      logDebug('🔑 Available socket keys:', Array.from(activeSockets.keys()));

      // Try to find socket by WhatsApp number mapping
      for (const [key, sock] of activeSockets.entries()) {
        if (sock && sock.user) {
          const whatsappNumber = sock.user.id?.split('@')[0];
          if (whatsappToUuidMap.get(whatsappNumber) === userUuid) {
            logDebug(`✅ Found socket by WhatsApp mapping: ${key} -> ${userUuid}`);
            socket = sock;
            status = connectionStatus.get(key);
            break;
          }
        }
      }

      // Last resort: if only one socket exists, use it
      if (!socket && activeSockets.size === 1) {
        const [firstKey, firstSocket] = Array.from(activeSockets.entries())[0];
        logWarn(`⚠️ Using single available socket (key: ${firstKey}) for user: ${userUuid}`);
        socket = firstSocket;
        status = connectionStatus.get(firstKey);
      }
    }

    logDebug(`🔍 Socket check for user ${userUuid}:`, {
      hasSocket: !!socket,
      hasUser: !!(socket && socket.user),
      userId: socket?.user?.id,
      status: status,
      attempt: retryCount + 1
    });

    if (!socket || !socket.user || status !== 'active') {
      if (retryCount < MAX_RETRIES) {
        logWarn(`⚠️ Socket not ready for user ${userUuid} (attempt ${retryCount + 1}/${MAX_RETRIES}). Status: ${status}. Retrying in ${RETRY_DELAY}ms...`);
        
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

    logDebug(`📤 Sending message from user ${userUuid} to ${jid}`);
    
    const sendPromise = socket.sendMessage(jid, { text: message });
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Message send timeout')), 30000)
    );
    
    try {
      await Promise.race([sendPromise, timeoutPromise]);
      logInfo(`✅ Message sent successfully from user ${userUuid} to ${jid}`);
      return;
    } catch (sendError) {
      if (sendError.message === 'Timed Out' || sendError.message === 'Message send timeout' || sendError.output?.statusCode === 408) {
        logWarn(`⚠️ Message send timeout for user ${userUuid}`);
        
        if (retryCount < MAX_RETRIES) {
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
          return sendMessage(userUuid, to, message, retryCount + 1);
        } else {
          logWarn(`⚠️ Message may still be delivered for user ${userUuid}`);
          return;
        }
      }
      
      throw sendError;
    }
  } catch (error) {
    logError(`❌ Error sending message for user ${userUuid}: ${error.message}`);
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
    logDebug(`⏳ Quota still on cooldown. Retry in ${Math.ceil((quotaResetTime - now) / 1000)}s`);
    return;
  }

  logInfo(`✅ Quota reset! Processing ${Array.from(messageQueue.values()).reduce((sum, arr) => sum + arr.length, 0)} queued messages...`);
  quotaResetTime = null;

  for (const [userUuid, messages] of messageQueue.entries()) {
    for (const msg of messages) {
      try {
        logDebug(`📨 Processing queued message for user ${userUuid}: "${msg.body.substring(0, 50)}..."`);
        await handleIncomingMessage(userUuid, msg.from, msg.body, msg.contactPhone);
      } catch (error) {
        if (error.isQuotaError) {
          logWarn('⏱️ Quota hit again during queue processing');
          return; // Stop processing, quota hit again
        }
        logError(`❌ Error processing queued message: ${error.message}`);
      }
    }
    messageQueue.delete(userUuid);
  }

  logInfo('✅ Finished processing queued messages');
};

/**
 * Setup periodic queue processor
 */
const setupQueueProcessor = () => {
  setInterval(processQueuedMessages, 10000); // Check every 10 seconds
};

/**
 * Send scheduled message with optional attachment support
 * Returns {success: boolean, error?: string}
 */
const sendScheduledMessage = async (userUuid, to, message, attachmentUrl = null) => {
  try {
    // First try exact match
    let socket = activeSockets.get(userUuid);
    let status = connectionStatus.get(userUuid);

    // If not found, try to find socket by checking all keys
    if (!socket) {
      logDebug(`🔍 Scheduler: Socket not found for ${userUuid}, checking all active sockets...`);

      // Try to find socket by WhatsApp number mapping
      for (const [key, sock] of activeSockets.entries()) {
        if (sock && sock.user) {
          const whatsappNumber = sock.user.id?.split('@')[0];
          if (whatsappToUuidMap.get(whatsappNumber) === userUuid) {
            logDebug(`✅ Scheduler: Found socket by WhatsApp mapping: ${key} -> ${userUuid}`);
            socket = sock;
            status = connectionStatus.get(key);
            break;
          }
        }
      }

      // Last resort: if only one socket exists, use it
      if (!socket && activeSockets.size === 1) {
        const [firstKey, firstSocket] = Array.from(activeSockets.entries())[0];
        logWarn(`⚠️ Scheduler: Using single available socket (key: ${firstKey}) for user: ${userUuid}`);
        socket = firstSocket;
        status = connectionStatus.get(firstKey);
      }
    }

    if (!socket || !socket.user || status !== 'active') {
      return { success: false, error: `WhatsApp not connected for user ${userUuid}` };
    }

    let jid = to;
    if (!jid.includes('@')) {
      jid = `${jid}@s.whatsapp.net`;
    }

    logDebug(`📤 Scheduler: Sending message from user ${userUuid} to ${jid}`);

    // Send attachment if provided
    if (attachmentUrl) {
      try {
        const fs = require('fs');
        const path = require('path');
        
        // Extract the file path from URL
        const urlPath = new URL(attachmentUrl).pathname;
        const filePath = path.join(__dirname, '..', urlPath);
        
        if (fs.existsSync(filePath)) {
          const fileBuffer = fs.readFileSync(filePath);
          const fileName = path.basename(filePath);
          const ext = path.extname(fileName).toLowerCase();
          
          // Determine message type based on extension
          let mediaMessage;
          if (['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext)) {
            mediaMessage = {
              image: fileBuffer,
              caption: message
            };
          } else if (['.mp4', '.avi', '.mov', '.mkv'].includes(ext)) {
            mediaMessage = {
              video: fileBuffer,
              caption: message
            };
          } else if (['.mp3', '.wav', '.ogg', '.m4a'].includes(ext)) {
            mediaMessage = {
              audio: fileBuffer,
              mimetype: 'audio/mp4'
            };
            // Send text separately for audio
            if (message) {
              await socket.sendMessage(jid, { text: message });
            }
          } else {
            // Send as document
            mediaMessage = {
              document: fileBuffer,
              fileName: fileName,
              caption: message
            };
          }
          
          await socket.sendMessage(jid, mediaMessage);
          logInfo(`✅ Scheduler: Message with attachment sent to ${jid}`);
          return { success: true };
        } else {
          logWarn(`⚠️ Scheduler: Attachment file not found: ${filePath}, sending text only`);
        }
      } catch (attachError) {
        logWarn(`⚠️ Scheduler: Error sending attachment: ${attachError.message}, sending text only`);
      }
    }
    
    // Send text message
    await socket.sendMessage(jid, { text: message });
    logInfo(`✅ Scheduler: Message sent successfully to ${jid}`);
    
    return { success: true };
  } catch (error) {
    logError(`❌ Scheduler: Error sending message to ${to}: ${error.message}`);
    return { success: false, error: error.message };
  }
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
  sendScheduledMessage,
  getUserUuidByWhatsAppNumber,
  deleteAuthState,
  resetAuthState,
  authStateExists,
  resetAuthStateRetries,
  setupQueueProcessor, // Export queue processor
  activeSockets  // Export the Map so controller can access it
};
