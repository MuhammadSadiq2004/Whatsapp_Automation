const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode');
const path = require('path');
const fs = require('fs');
const supabase = require('../config/supabase');
const chatbotService = require('./chatbotService');
const ragService = require('./ragService');
const geminiService = require('./geminiService');
const orderService = require('./orderService');

// Store active WhatsApp sockets
const activeSockets = new Map();
// Store QR code promises and resolvers for each chatbot
const qrCodeData = new Map();
// Store connection status for each chatbot
const connectionStatus = new Map();
// Store reconnection timers
const reconnectionTimers = new Map();

/**
 * Get auth state directory for a chatbot
 */
const getAuthStateDir = (chatbotId) => {
  const authDir = path.join(__dirname, '..', 'auth_states', `chatbot-${chatbotId}`);
  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }
  return authDir;
};

/**
 * Clean up auth state directory
 */
const cleanupAuthState = (chatbotId) => {
  try {
    const authStateDir = getAuthStateDir(chatbotId);
    if (fs.existsSync(authStateDir)) {
      console.log(`Cleaning up auth state for chatbot ${chatbotId}`);
      fs.rmSync(authStateDir, { recursive: true, force: true });
    }
  } catch (error) {
    console.error(`Error cleaning up auth state for chatbot ${chatbotId}:`, error);
  }
};

/**
 * Update connection status (in-memory only, no database update)
 */
const updateConnectionStatus = async (chatbotId, status) => {
  try {
    connectionStatus.set(chatbotId, status);
    console.log(`Updated connection status for chatbot ${chatbotId}: ${status}`);
  } catch (error) {
    console.error(`Error updating connection status for chatbot ${chatbotId}:`, error);
  }
};

/**
 * Check if connection is alive
 */
const isConnectionAlive = (chatbotId) => {
  const socket = activeSockets.get(chatbotId);
  const status = connectionStatus.get(chatbotId);
  return socket && socket.user && status === 'active';
};

/**
 * Setup keepalive ping to maintain connection
 */
const keepaliveTimers = new Map();

const setupKeepalive = (chatbotId, socket) => {
  // Clear any existing keepalive
  if (keepaliveTimers.has(chatbotId)) {
    clearInterval(keepaliveTimers.get(chatbotId));
  }

  console.log(`🔄 Setting up keepalive for chatbot ${chatbotId}`);

  // Send keepalive ping every 20 seconds (more frequent)
  const interval = setInterval(async () => {
    try {
      const status = connectionStatus.get(chatbotId);

      if (socket && socket.user && status === 'active') {
        // Multiple keepalive strategies
        try {
          // Strategy 1: Subscribe to presence
          await socket.presenceSubscribe(socket.user.id);

          // Strategy 2: Send available presence
          await socket.sendPresenceUpdate('available');

          console.log(`✓ Keepalive ping sent for chatbot ${chatbotId} (${socket.user.id})`);
        } catch (pingError) {
          console.error(`Keepalive ping failed for chatbot ${chatbotId}:`, pingError.message);
        }
      } else {
        console.log(`⚠️ Stopping keepalive for chatbot ${chatbotId} - connection not active (status: ${status})`);
        clearInterval(interval);
        keepaliveTimers.delete(chatbotId);
      }
    } catch (error) {
      console.error(`❌ Keepalive error for chatbot ${chatbotId}:`, error.message);
      // Don't stop keepalive on error, just log it
    }
  }, 20000); // Every 20 seconds

  keepaliveTimers.set(chatbotId, interval);
  console.log(`✓ Keepalive interval set for chatbot ${chatbotId} (every 20 seconds)`);
};

/**
 * Get connection status for a chatbot
 */
const getConnectionStatus = async (chatbotId) => {
  const socket = activeSockets.get(chatbotId);
  const status = connectionStatus.get(chatbotId) || 'inactive';

  return {
    status: status,
    isConnected: socket && socket.user && status === 'active',
    whatsappNumber: socket?.user?.id ? socket.user.id.split('@')[0] : null,
    lastUpdate: new Date().toISOString()
  };
};

/**
 * Initialize WhatsApp socket for a chatbot
 */
const initializeWhatsAppClient = async (chatbotId, forceNew = false) => {
  try {
    console.log(`Initializing WhatsApp client for chatbot ${chatbotId}, forceNew: ${forceNew}`);

    // CRITICAL: Block initialization if already active (unless forcing)
    const currentStatus = connectionStatus.get(chatbotId);
    const currentSocket = activeSockets.get(chatbotId);

    if (!forceNew && currentStatus === 'active' && currentSocket && currentSocket.user) {
      console.log(`🚫 BLOCKED initialization - chatbot ${chatbotId} already ACTIVE. Returning existing socket.`);
      return currentSocket;
    }

    // Clear any existing reconnection timer
    if (reconnectionTimers.has(chatbotId)) {
      clearTimeout(reconnectionTimers.get(chatbotId));
      reconnectionTimers.delete(chatbotId);
    }

    // Check if socket already exists and is connected
    if (!forceNew && activeSockets.has(chatbotId)) {
      const socket = activeSockets.get(chatbotId);
      if (socket && socket.user && connectionStatus.get(chatbotId) === 'active') {
        console.log(`Socket already active for chatbot ${chatbotId}`);
        return socket;
      } else {
        // Socket exists but not properly connected, clean up
        console.log(`Cleaning up stale socket for chatbot ${chatbotId}`);
        activeSockets.delete(chatbotId);
      }
    }

    // If forcing new connection, clean up old auth state
    if (forceNew) {
      console.log(`Force reconnect - cleaning auth state for chatbot ${chatbotId}`);
      cleanupAuthState(chatbotId);
    }

    // Update status to connecting
    await updateConnectionStatus(chatbotId, 'connecting');

    const authStateDir = getAuthStateDir(chatbotId);
    const { state, saveCreds } = await useMultiFileAuthState(authStateDir);

    // Fetch latest version
    const { version } = await fetchLatestBaileysVersion();

    const socket = makeWASocket({
      version,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
      auth: state,
      browser: ['WhatsApp Bot', 'Chrome', '1.0.0'],
      keepAliveIntervalMs: 30000, // Keep connection alive
      markOnlineOnConnect: true, // Mark as online
      syncFullHistory: false,
      defaultQueryTimeoutMs: 60000, // Increase timeout to 60 seconds
      connectTimeoutMs: 60000, // Connection timeout
      qrTimeout: 60000, // QR code timeout
      getMessage: async (key) => {
        return {
          conversation: ''
        };
      }
    });

    // Save credentials when updated
    socket.ev.on('creds.update', saveCreds);

    // QR Code generation and connection handling
    socket.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr, isNewLogin } = update;

      console.log(`Connection update for chatbot ${chatbotId}:`, { connection, isNewLogin });

      if (qr) {
        console.log(`QR Code generated for chatbot ${chatbotId}`);
        try {
          const qrCodeDataURL = await qrcode.toDataURL(qr);

          // Store QR code in database (metadata only, no status field)
          await supabase
            .from('chatbots')
            .update({
              metadata: { qr_code: qrCodeDataURL }
            })
            .eq('id', chatbotId);

          // Resolve any pending QR code promises
          if (qrCodeData.has(chatbotId)) {
            const { resolve, timeoutId } = qrCodeData.get(chatbotId);
            if (timeoutId) {
              clearTimeout(timeoutId);
            }
            resolve(qrCodeDataURL);
            qrCodeData.delete(chatbotId);
          }
        } catch (error) {
          console.error('Error storing QR code:', error);
          // Reject promise if there's an error
          if (qrCodeData.has(chatbotId)) {
            const { reject, timeoutId } = qrCodeData.get(chatbotId);
            if (timeoutId) {
              clearTimeout(timeoutId);
            }
            reject(error);
            qrCodeData.delete(chatbotId);
          }
        }
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        console.log(`❌ Connection closed for chatbot ${chatbotId}:`, {
          statusCode,
          reason: Object.keys(DisconnectReason).find(key => DisconnectReason[key] === statusCode) || 'unknown',
          statusCodeValue: statusCode,
          shouldReconnect,
          errorMessage: lastDisconnect?.error?.message
        });

        // Clear keepalive immediately
        if (keepaliveTimers.has(chatbotId)) {
          clearInterval(keepaliveTimers.get(chatbotId));
          keepaliveTimers.delete(chatbotId);
          console.log(`Cleared keepalive timer for chatbot ${chatbotId}`);
        }

        // Update status
        await updateConnectionStatus(chatbotId, 'inactive');

        if (shouldReconnect) {
          // Check if it's a QR timeout - don't auto-reconnect, let user manually reconnect
          if (statusCode === DisconnectReason.timedOut) {
            console.log(`⏱️ QR code timed out for chatbot ${chatbotId}. Waiting for manual reconnection.`);

            // Clean up old connection
            activeSockets.delete(chatbotId);
            cleanupAuthState(chatbotId);

            // Don't auto-reconnect on QR timeout - user needs to manually initiate
            console.log(`User must click "Connect WhatsApp" again to generate new QR code`);

          } else if (statusCode === DisconnectReason.connectionReplaced) {

            console.log(`🚫 Connection replaced for chatbot ${chatbotId} - another instance connected. NOT auto-reconnecting.`);

            // Clean up but DON'T auto-reconnect - another instance is active
            activeSockets.delete(chatbotId);

            // Keep auth state for manual reconnection if needed

          } else if (statusCode === DisconnectReason.connectionClosed ||
                     statusCode === DisconnectReason.connectionLost) {

            console.log(`🔄 Connection lost for chatbot ${chatbotId}, attempting to reconnect with preserved auth`);

            // Preserve auth and try to reconnect
            activeSockets.delete(chatbotId);

            // Schedule reconnection with preserved auth
            const timer = setTimeout(() => {
              console.log(`Reconnecting chatbot ${chatbotId} with preserved auth`);
              initializeWhatsAppClient(chatbotId, false);
            }, 5000); // Wait 5 seconds before reconnecting

            reconnectionTimers.set(chatbotId, timer);
          } else {
            // Other disconnection reasons - try reconnecting
            console.log(`🔄 Reconnecting chatbot ${chatbotId} after disconnect`);
            activeSockets.delete(chatbotId);

            const timer = setTimeout(() => {
              console.log(`Reconnecting chatbot ${chatbotId}`);
              initializeWhatsAppClient(chatbotId, false);
            }, 3000);

            reconnectionTimers.set(chatbotId, timer);
          }
        } else {
          // Logged out intentionally, clean up everything
          console.log(`🚪 Chatbot ${chatbotId} logged out intentionally, cleaning up`);
          activeSockets.delete(chatbotId);
          connectionStatus.delete(chatbotId);
          cleanupAuthState(chatbotId);

          // Clear QR code and WhatsApp number from database
          await supabase
            .from('chatbots')
            .update({
              metadata: { qr_code: null },
              whatsapp_number: null
            })
            .eq('id', chatbotId);
        }
      } else if (connection === 'connecting') {
        console.log(`🔄 Chatbot ${chatbotId} is connecting...`);
        await updateConnectionStatus(chatbotId, 'connecting');
      } else if (connection === 'open') {
        console.log(`✅ WhatsApp connection SUCCESSFULLY established for chatbot ${chatbotId}`);

        // Verify socket.user is available
        if (!socket.user || !socket.user.id) {
          console.error(`❌ Socket user not available after connection open for chatbot ${chatbotId}`);
          return;
        }

        const jid = socket.user.id;
        const whatsappNumber = jid.split('@')[0];

        console.log(`📱 WhatsApp details:`, {
          chatbotId,
          jid,
          whatsappNumber,
          userInfo: socket.user
        });

        // Update status to active
        await updateConnectionStatus(chatbotId, 'active');

        // Clear QR code since we're connected
        await supabase
          .from('chatbots')
          .update({ metadata: { qr_code: null } })
          .eq('id', chatbotId);

        // Link WhatsApp number to chatbot
        console.log(`🔗 Linking WhatsApp number ${whatsappNumber} to chatbot ${chatbotId}`);
        await chatbotService.linkWhatsAppNumber(chatbotId, whatsappNumber);

        // Set up keepalive ping to maintain connection
        setupKeepalive(chatbotId, socket);

        console.log(`✅ Connection setup complete for chatbot ${chatbotId}. Ready to send/receive messages.`);
      }
    });

    // Message handler
    socket.ev.on('messages.upsert', async (m) => {
      const messages = m.messages;
      
      for (const message of messages) {
        // Only process messages that are not from us and are text messages
        if (message.key.fromMe || !message.message || !message.message.conversation) {
          continue;
        }

        const from = message.key.remoteJid;
        const body = message.message.conversation;

        if (from && body) {
          await handleIncomingMessage(chatbotId, { from, body });
        }
      }
    });

    activeSockets.set(chatbotId, socket);
    return socket;
  } catch (error) {
    console.error('Error initializing WhatsApp client:', error);
    throw error;
  }
};

/**
 * Get QR code for chatbot
 */
const getQRCode = async (chatbotId) => {
  try {
    // CRITICAL: Check if already connected - prevent multiple connections
    const status = connectionStatus.get(chatbotId);
    const socket = activeSockets.get(chatbotId);

    if (status === 'active' && socket && socket.user) {
      console.log(`⚠️ Rejected QR request - chatbot ${chatbotId} already connected`);
      throw new Error('Client already connected, no QR code needed');
    }

    // First check if QR code is already stored in database
    const { data: chatbot } = await supabase
      .from('chatbots')
      .select('metadata')
      .eq('id', chatbotId)
      .single();

    if (chatbot?.metadata?.qr_code && status === 'connecting') {
      // QR code exists and we're still connecting, return existing QR
      console.log(`Returning existing QR code for chatbot ${chatbotId}`);
      return chatbot.metadata.qr_code;
    }

    // Check if there's already a pending QR code promise
    if (qrCodeData.has(chatbotId)) {
      console.log(`Returning pending QR promise for chatbot ${chatbotId}`);
      return qrCodeData.get(chatbotId).promise;
    }

    // Initialize client if not already initialized
    console.log(`Initializing new client for QR generation - chatbot ${chatbotId}`);
    const newSocket = await initializeWhatsAppClient(chatbotId);

    // Double check if connected during initialization
    if (newSocket.user) {
      console.log(`⚠️ Client connected during initialization - chatbot ${chatbotId}`);
      throw new Error('Client already connected, no QR code needed');
    }

    // Wait for QR code (with timeout)
    let resolvePromise, rejectPromise, timeoutId;
    const qrPromise = new Promise((resolve, reject) => {
      resolvePromise = resolve;
      rejectPromise = reject;
      
      timeoutId = setTimeout(() => {
        qrCodeData.delete(chatbotId);
        reject(new Error('QR code generation timeout'));
      }, 60000);
    });

    // Store promise and resolver so the connection.update handler can use it
    qrCodeData.set(chatbotId, { promise: qrPromise, resolve: resolvePromise, reject: rejectPromise, timeoutId });

    return qrPromise;
  } catch (error) {
    console.error('Error getting QR code:', error);
    // Clean up if there's a resolver
    if (qrCodeData.has(chatbotId)) {
      qrCodeData.delete(chatbotId);
    }
    throw error;
  }
};

/**
 * Handle incoming WhatsApp message
 */
const handleIncomingMessage = async (chatbotId, message) => {
  try {
    const from = message.from;
    const body = message.body;

    console.log(`📨 Received message from ${from}: "${body}"`);

    // Extract phone number from JID (format: 1234567890@s.whatsapp.net)
    const contactPhone = from.split('@')[0];

    // Get or create conversation
    const conversation = await getOrCreateConversation(chatbotId, contactPhone);

    // Log inbound message
    await logChatbotMessage(chatbotId, conversation.id, 'inbound', body, 'question');

    // Use RAG for ALL messages - no intent detection
    console.log(`🔍 RAG: Searching similar content for: "${body}"`);
    const response = await handleRAGQuestion(chatbotId, body);

    console.log(`📤 Sending response (${response.length} chars): "${response.substring(0, 100)}..."`);

    // Send response
    await sendMessage(chatbotId, from, response);

    // Log outbound message
    await logChatbotMessage(chatbotId, conversation.id, 'outbound', response, 'question');
  } catch (error) {
    console.error('❌ Error handling incoming message:', error);
    // Send error message to user
    try {
      await sendMessage(chatbotId, message.from, 'Sorry, I encountered an error processing your request. Please try again later.');
    } catch (sendError) {
      console.error('❌ Error sending error message:', sendError);
    }
  }
};

/**
 * Handle RAG question
 */
const handleRAGQuestion = async (chatbotId, query) => {
  try {
    // Retrieve context using RAG
    const { context, found } = await ragService.retrieveContext(chatbotId, query, 5);

    if (!found || !context) {
      return "I don't have specific information about that in my knowledge base. Could you please rephrase your question or contact support for more details?";
    }

    // Generate response using Gemini
    const response = await geminiService.generateRAGResponse(query, context);

    return response;
  } catch (error) {
    console.error('Error handling RAG question:', error);
    return "I'm having trouble processing your question right now. Please try again later.";
  }
};

/**
 * Handle order flow
 */
const handleOrderFlow = async (chatbotId, conversation, message) => {
  try {
    const state = conversation.conversation_state || 'idle';
    const orderData = conversation.order_data || {};

    // Simple state machine for order flow
    if (state === 'idle' || message.toLowerCase().includes('order') || message.toLowerCase().includes('buy')) {
      // Get available products
      const products = await orderService.getProductsByChatbotId(chatbotId);
      
      if (products.length === 0) {
        return "I don't have any products available for ordering right now. Please contact support for more information.";
      }

      // Update conversation state
      await updateConversationState(conversation.id, 'ordering', {});

      const productList = products.map((p, idx) => 
        `${idx + 1}. ${p.name} - Rs. ${p.price}`
      ).join('\n');

      return `🛒 Available Products:\n\n${productList}\n\nPlease reply with the product number and quantity (e.g., "1 x2" or "Product 1, quantity 2")`;
    }

    if (state === 'ordering') {
      // Parse product selection
      const selectedProducts = await parseProductSelection(message, chatbotId);
      
      if (selectedProducts.length === 0) {
        return "I didn't understand your selection. Please specify the product number and quantity (e.g., '1 x2').";
      }

      orderData.items = selectedProducts;
      await updateConversationState(conversation.id, 'collecting_info', orderData);

      return "Great! Now I need some details:\n\n1. Your name\n2. Phone number\n3. Delivery address\n\nPlease provide all three details.";
    }

    if (state === 'collecting_info') {
      // Parse customer info (simplified)
      const info = parseCustomerInfo(message, orderData);
      orderData.customer = info;
      await updateConversationState(conversation.id, 'confirming', orderData);

      // Show order summary
      const summary = await orderService.formatOrderSummary(orderData);
      return `📋 Order Summary:\n\n${summary}\n\nReply "confirm" or "yes" to place this order.`;
    }

    if (state === 'confirming') {
      if (message.toLowerCase().includes('confirm') || message.toLowerCase().includes('yes')) {
        // Create order
        const order = await orderService.createOrder(chatbotId, conversation.contact_phone, orderData);
        await updateConversationState(conversation.id, 'idle', {});

        return `✅ Order Confirmed!\n\n🧾 Order ID: #${order.id.slice(0, 8)}\n\n${await orderService.formatOrderSummary(orderData)}\n\n📦 Status: Pending\n\nThank you for your order!`;
      } else {
        await updateConversationState(conversation.id, 'idle', {});
        return "Order cancelled. How can I help you today?";
      }
    }

    return "I'm here to help! Would you like to place an order or ask a question?";
  } catch (error) {
    console.error('Error handling order flow:', error);
    return "I encountered an error processing your order. Please try again or contact support.";
  }
};

/**
 * Parse product selection from message
 */
const parseProductSelection = async (message, chatbotId) => {
  // Simplified parsing - you might want to use NLP here
  const products = await orderService.getProductsByChatbotId(chatbotId);
  const items = [];

  // Try to match patterns like "1 x2", "product 1, quantity 2", etc.
  const patterns = [
    /(\d+)\s*x\s*(\d+)/i,
    /product\s*(\d+).*?quantity\s*(\d+)/i,
    /(\d+).*?(\d+)/i
  ];

  for (const pattern of patterns) {
    const match = message.match(pattern);
    if (match) {
      const productIndex = parseInt(match[1]) - 1;
      const quantity = parseInt(match[2]);
      
      if (productIndex >= 0 && productIndex < products.length && quantity > 0) {
        items.push({
          product_id: products[productIndex].id,
          product_name: products[productIndex].name,
          quantity: quantity,
          price: products[productIndex].price
        });
        break;
      }
    }
  }

  return items;
};

/**
 * Parse customer info from message
 */
const parseCustomerInfo = (message, orderData) => {
  // Simplified parsing - in production, use more sophisticated NLP
  const lines = message.split('\n').filter(l => l.trim());
  
  return {
    name: lines[0] || 'Customer',
    phone: lines[1] || '',
    address: lines[2] || lines.slice(2).join(' ') || ''
  };
};

/**
 * Get or create conversation
 */
const getOrCreateConversation = async (chatbotId, contactPhone) => {
  try {
    // Check if conversation exists
    const { data: existing } = await supabase
      .from('chatbot_conversations')
      .select('*')
      .eq('chatbot_id', chatbotId)
      .eq('contact_phone', contactPhone)
      .single();

    if (existing) {
      // Update last message time
      await supabase
        .from('chatbot_conversations')
        .update({ last_message_at: new Date().toISOString() })
        .eq('id', existing.id);
      
      return existing;
    }

    // Create new conversation
    const { data, error } = await supabase
      .from('chatbot_conversations')
      .insert([
        {
          chatbot_id: chatbotId,
          contact_phone: contactPhone,
          conversation_state: 'idle',
          order_data: {}
        }
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error getting/creating conversation:', error);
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
        conversation_state: state,
        order_data: orderData,
        updated_at: new Date().toISOString()
      })
      .eq('id', conversationId);
  } catch (error) {
    console.error('Error updating conversation state:', error);
    throw error;
  }
};

/**
 * Log chatbot message
 */
const logChatbotMessage = async (chatbotId, conversationId, direction, body, intent = null) => {
  try {
    await supabase
      .from('chatbot_messages')
      .insert([
        {
          chatbot_id: chatbotId,
          conversation_id: conversationId,
          direction,
          body,
          intent,
          message_type: 'text'
        }
      ]);
  } catch (error) {
    console.error('Error logging chatbot message:', error);
  }
};

/**
 * Send WhatsApp message
 */
const sendMessage = async (chatbotId, to, message) => {
  try {
    const socket = activeSockets.get(chatbotId);
    if (!socket) {
      throw new Error('WhatsApp client not initialized. Please connect WhatsApp first.');
    }

    // Check if connection is actually established
    if (!socket.user) {
      throw new Error('WhatsApp not connected. Please scan QR code and wait for connection to establish.');
    }

    // Verify connection is active
    const status = connectionStatus.get(chatbotId);
    if (status !== 'active') {
      throw new Error(`WhatsApp connection is ${status || 'inactive'}. Please establish connection first.`);
    }

    // Ensure 'to' is a valid JID format
    let jid = to;
    if (!jid.includes('@')) {
      jid = `${jid}@s.whatsapp.net`;
    }

    console.log(`Sending message from chatbot ${chatbotId} to ${jid}`);
    await socket.sendMessage(jid, { text: message });
    console.log(`✅ Message sent successfully from chatbot ${chatbotId} to ${jid}`);
  } catch (error) {
    console.error('Error sending WhatsApp message:', error);
    throw error;
  }
};

/**
 * Disconnect WhatsApp client
 */
const disconnectClient = async (chatbotId) => {
  try {
    console.log(`Disconnecting chatbot ${chatbotId}`);

    // Clear keepalive
    if (keepaliveTimers.has(chatbotId)) {
      clearInterval(keepaliveTimers.get(chatbotId));
      keepaliveTimers.delete(chatbotId);
    }

    // Clear reconnection timer
    if (reconnectionTimers.has(chatbotId)) {
      clearTimeout(reconnectionTimers.get(chatbotId));
      reconnectionTimers.delete(chatbotId);
    }

    // End socket connection
    const socket = activeSockets.get(chatbotId);
    if (socket) {
      await socket.logout();
      activeSockets.delete(chatbotId);
    }

    // Update status
    await updateConnectionStatus(chatbotId, 'inactive');

    // Clean up auth state
    cleanupAuthState(chatbotId);

    // Clear connection status
    connectionStatus.delete(chatbotId);

    console.log(`Chatbot ${chatbotId} disconnected successfully`);
  } catch (error) {
    console.error('Error disconnecting client:', error);
    throw error;
  }
};

/**
 * Force reconnect (clean slate)
 */
const forceReconnect = async (chatbotId) => {
  try {
    console.log(`Force reconnecting chatbot ${chatbotId}`);

    // Disconnect first
    await disconnectClient(chatbotId);

    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Reinitialize with fresh auth
    return await initializeWhatsAppClient(chatbotId, true);
  } catch (error) {
    console.error('Error force reconnecting:', error);
    throw error;
  }
};

module.exports = {
  initializeWhatsAppClient,
  getQRCode,
  sendMessage,
  disconnectClient,
  handleIncomingMessage,
  getConnectionStatus,
  isConnectionAlive,
  forceReconnect
};
