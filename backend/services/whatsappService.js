const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, downloadMediaMessage, normalizeMessageContent } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode');
const path = require('path');
const fs = require('fs');

// Store active WhatsApp sockets by user_uuid
const activeSockets = new Map();
// Requests waiting for the next QR code, per user (several dashboard polls can wait at once)
const qrWaiters = new Map(); // Map<userUuid, Set<{ resolve, reject, timeoutId }>>
// Current QR code per user, for polls that arrive after it was generated. It stays valid until
// WhatsApp sends the next one (60 seconds for the first, then every 20) or the connection closes.
const latestQr = new Map(); // Map<userUuid, dataUrl>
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
// Users who disconnected on purpose: a reconnect that was already planned must not bring the link back
const unlinked = new Set();

const CONNECTION_TIMEOUT_MS = 60000; // 60 seconds - increased for better stability
const KEEPALIVE_INTERVAL_MS = 25000; // 25 seconds
const MAX_RECONNECTION_ATTEMPTS = 5; // Max reconnection attempts before requiring new QR
// Store processed message IDs to prevent duplicates
const processedMessages = new Map(); // Map<messageId, timestamp>
const MESSAGE_EXPIRY_MS = 300000; // 5 minutes
const LOGOUT_TIMEOUT_MS = 10000;
const RECONNECTION_DELAY_MS = 3000; // Initial delay before reconnection
const MAX_AUTH_STATE_RETRIES = 3; // Retry count before deleting auth state

/**
 * Phone number from a WhatsApp JID. A linked device's id looks like
 * "923001234567:12@s.whatsapp.net"; the number is the part before ':' and '@'.
 */
const numberFromJid = (jid) => (jid ? String(jid).split('@')[0].split(':')[0] : null);

/** True for a one-to-one chat (a phone-number or LID contact), not a group, status or channel. */
const isPersonalChat = (jid) => /@(s\.whatsapp\.net|lid)$/.test(String(jid));

/**
 * Settle every request waiting for this user's QR code
 */
const settleQrWaiters = (userUuid, { value, error }) => {
  const waiters = qrWaiters.get(userUuid);
  if (!waiters) return;
  qrWaiters.delete(userUuid);
  for (const { resolve, reject, timeoutId } of waiters) {
    clearTimeout(timeoutId);
    if (error) reject(error);
    else resolve(value);
  }
};

/**
 * Get auth state directory for a user UUID
 */
const getAuthStateDir = (userUuid) => {
  const authDir = path.join(process.env.WHATSAPP_AUTH_DIR || path.join(__dirname, '..', 'auth_states'), userUuid);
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

  console.log(`🔄 Setting up keepalive for user ${userUuid}`);

  const interval = setInterval(async () => {
    try {
      const status = connectionStatus.get(userUuid);

      if (socket && socket.user && status === 'active') {
        try {
          const presencePromise = socket.sendPresenceUpdate('available');
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Presence update timeout')), 15000)
          );
          
          await Promise.race([presencePromise, timeoutPromise]);
          console.log(`✓ Keepalive ping sent for user ${userUuid}`);
          // Reset reconnection attempts on successful keepalive
          reconnectionAttempts.delete(userUuid);
        } catch (pingError) {
          if (pingError.message === 'Timed Out' || pingError.message === 'Presence update timeout' || pingError.output?.statusCode === 408) {
            console.warn(`⚠️ Keepalive timeout for user ${userUuid} - connection may be slow, continuing...`);
          } else {
            console.error(`❌ Keepalive error for user ${userUuid}:`, pingError.message);
            // Connection issue detected, may need reconnection
          }
        }
      } else if (status !== 'active' && authStateExists(userUuid)) {
        // Connection lost but auth state exists - try to reconnect
        console.log(`🔄 Connection lost for user ${userUuid}, attempting auto-reconnect...`);
        await attemptReconnection(userUuid);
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
    
    if (unlinked.has(userUuid)) return;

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
 * Handle connection timeout - reset auth and generate new QR
 */
const handleConnectionTimeout = async (userUuid) => {
  console.log(`⏱️ Connection timeout for user ${userUuid} - resetting auth state`);
  
  // Clear timeout
  clearConnectionTimeout(userUuid);
  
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
  
  // Reset auth state
  await resetAuthState(userUuid);
  
  // Update status
  updateConnectionStatus(userUuid, 'timeout_reset');
  
  // Start fresh session with new QR
  console.log(`🔄 Starting fresh session for user ${userUuid} after timeout`);
  await initializeWhatsAppClient(userUuid);
};

/**
 * Initialize WhatsApp client for a user UUID
 */
// Set-ups in progress, so two requests arriving together share one socket
// instead of opening two competing connections (and two QR codes)
const initializing = new Map();

const initializeWhatsAppClient = (userUuid, startTimeout = true) => {
  unlinked.delete(userUuid);
  const existingSocket = activeSockets.get(userUuid);
  const existingStatus = connectionStatus.get(userUuid);

  if (existingSocket && existingSocket.user && existingStatus === 'active') {
    return Promise.resolve(existingSocket);
  }
  // Already connecting or showing a QR code: keep using that socket
  if (existingSocket && (existingStatus === 'initializing' || existingStatus === 'connecting')) {
    return Promise.resolve(existingSocket);
  }
  if (initializing.has(userUuid)) return initializing.get(userUuid);

  const setup = createWhatsAppClient(userUuid, startTimeout).finally(() => initializing.delete(userUuid));
  initializing.set(userUuid, setup);
  return setup;
};

const createWhatsAppClient = async (userUuid, startTimeout) => {
  try {
    console.log(`\n🚀 Initializing WhatsApp client for user ${userUuid}`);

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
          latestQr.set(userUuid, qrCodeDataURL);
          settleQrWaiters(userUuid, { value: qrCodeDataURL });
        } catch (error) {
          console.error('Error generating QR code:', error);
          settleQrWaiters(userUuid, { error });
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
        latestQr.delete(userUuid);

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
          console.log(`🔄 Connection lost for user ${userUuid} - will auto-reconnect`);
          // Don't clear keepalive - it will handle reconnection
          // Attempt immediate reconnection
          setTimeout(() => attemptReconnection(userUuid), 2000);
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

        // Clear connection timeout
        clearConnectionTimeout(userUuid);

        if (!socket.user || !socket.user.id) {
          console.error(`❌ Socket user not available after connection open for user ${userUuid}`);
          return;
        }

        const jid = socket.user.id;
        const whatsappNumber = numberFromJid(jid);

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

        // Anyone still waiting for a QR code is told the account is connected
        latestQr.delete(userUuid);
        settleQrWaiters(userUuid, { value: { success: true, alreadyConnected: true, whatsappNumber } });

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
        // Unwraps messages from chats with disappearing messages
        const content = normalizeMessageContent(message.message) || {};
        const media = readMedia(message, content, socket);
        const body = content.conversation ||
                     content.extendedTextMessage?.text ||
                     content.imageMessage?.caption ||
                     '';

        // Only one-to-one chats: skip groups, status updates and channels
        if (!from || !isPersonalChat(from) || (!body && !media)) {
          continue;
        }

        // Loaded here, not at the top: messagingService also requires this file
        const messagingService = require('./messagingService');
        await messagingService.handleInbound({
          tenant: userUuid,
          provider: 'baileys',
          contactPhone: numberFromJid(from),
          contactName: message.pushName || null,
          replyTo: from,
          body: body || `[${media.kind} message]`,
          media,
          unsupported: !body,
          externalId: message.key.id
        });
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

/** A voice message or picture to download, or null. */
const readMedia = (message, content, socket) => {
  const file = content.audioMessage || content.imageMessage;
  if (!file) return null;
  return {
    kind: content.audioMessage ? 'audio' : 'image',
    mimeType: file.mimetype,
    download: (maxBytes) => {
      if (Number(file.fileLength) > maxBytes) throw new Error('The file is too large');
      return downloadMediaMessage(message, 'buffer', {}, { logger: pino({ level: 'silent' }), reuploadRequest: socket.updateMediaMessage });
    }
  };
};

/**
 * Get QR code for a user UUID.
 * Resolves to a QR data URL, or to { alreadyConnected: true, whatsappNumber } once linked.
 */
const getQRCode = async (userUuid, timeout = 30000) => {
  try {
    const socket = activeSockets.get(userUuid);
    const status = connectionStatus.get(userUuid);

    if (socket && socket.user && status === 'active') {
      return {
        success: true,
        alreadyConnected: true,
        whatsappNumber: numberFromJid(socket.user.id)
      };
    }

    if (latestQr.has(userUuid)) return latestQr.get(userUuid);

    // Initialize client if not already initializing
    if (!socket || status === 'disconnected') {
      await initializeWhatsAppClient(userUuid);
    }

    // Wait for the next QR code
    return await new Promise((resolve, reject) => {
      const waiter = { resolve, reject, timeoutId: null };
      waiter.timeoutId = setTimeout(() => {
        const waiters = qrWaiters.get(userUuid);
        if (waiters) {
          waiters.delete(waiter);
          if (waiters.size === 0) qrWaiters.delete(userUuid);
        }
        const timeoutError = new Error('QR code generation timeout - client initialization may have failed');
        timeoutError.isTimeoutError = true;
        reject(timeoutError);
      }, Math.max(timeout, 15000));

      if (!qrWaiters.has(userUuid)) qrWaiters.set(userUuid, new Set());
      qrWaiters.get(userUuid).add(waiter);
    });
  } catch (error) {
    console.error(`❌ Error getting QR code for user ${userUuid}:`, error);
    throw error;
  }
};

/**
 * Unlink a user's number, at their request. Resolves to false when nothing was linked, otherwise to
 * { removedFromPhone }: false means WhatsApp couldn't be told, so the phone still lists this device.
 */
const disconnectWhatsApp = async (userUuid) => {
  const socket = activeSockets.get(userUuid);
  if (!socket && !authStateExists(userUuid)) return false;
  console.log(`🔌 Disconnecting WhatsApp for user ${userUuid}`);

  // First, so nothing brings the link back while we wait for WhatsApp
  unlinked.add(userUuid);
  clearKeepalive(userUuid);
  clearConnectionTimeout(userUuid);

  let removedFromPhone = false;
  if (socket) {
    let timer;
    try {
      await Promise.race([
        socket.logout(),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('WhatsApp did not answer')), LOGOUT_TIMEOUT_MS); })
      ]);
      removedFromPhone = true;
    } catch (error) {
      console.warn(`⚠️ WhatsApp could not be told that user ${userUuid} disconnected: ${error.message}`);
      try { socket.end(); } catch { /* already closed */ }
    }
    clearTimeout(timer);
  }

  activeSockets.delete(userUuid);
  latestQr.delete(userUuid);
  reconnectionAttempts.delete(userUuid);
  authStateRetries.delete(userUuid);
  for (const [number, uuid] of whatsappToUuidMap) if (uuid === userUuid) whatsappToUuidMap.delete(number);
  // Without these keys the link can't be used again, not even after a restart
  fs.rmSync(getAuthStateDir(userUuid), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  updateConnectionStatus(userUuid, 'disconnected');
  return { removedFromPhone };
};

/**
 * Get connection status for a user
 */
const getConnectionStatus = (userUuid) => {
  const status = connectionStatus.get(userUuid);
  const socket = activeSockets.get(userUuid);
  const hasAuth = authStateExists(userUuid);

  const isConnected = !!(socket && socket.user && status === 'active');

  return {
    status: status || 'disconnected',
    isConnected,
    hasAuthState: hasAuth,
    whatsappNumber: isConnected ? numberFromJid(socket.user.id) : null
  };
};

/**
 * Send WhatsApp message with retry logic
 */
const sendMessage = async (userUuid, to, message, retryCount = 0) => {
  const MAX_RETRIES = 6;
  const RETRY_DELAY = 2000;

  try {
    const socket = activeSockets.get(userUuid);
    const status = connectionStatus.get(userUuid);

    // Only this account's own socket may send. (An earlier fallback borrowed any
    // open socket, which could reply from another business's WhatsApp number.)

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
    
    const sendPromise = socket.sendMessage(jid, typeof message === 'string' ? { text: message } : message);
    let sent;
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Message send timeout')), 30000)
    );
    
    try {
      sent = await Promise.race([sendPromise, timeoutPromise]);
      console.log(`✅ Message sent successfully from user ${userUuid} to ${jid}`);
      return { externalId: sent?.key?.id || null };
    } catch (sendError) {
      if (sendError.message === 'Timed Out' || sendError.message === 'Message send timeout' || sendError.output?.statusCode === 408) {
        console.warn(`⚠️ Message send timeout for user ${userUuid}`);
        
        if (retryCount < MAX_RETRIES) {
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
          return sendMessage(userUuid, to, message, retryCount + 1);
        } else {
          console.warn(`⚠️ Message may still be delivered for user ${userUuid}`);
          return { externalId: null };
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
  numberFromJid,
  isPersonalChat
};
