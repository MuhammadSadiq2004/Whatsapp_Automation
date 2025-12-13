const whatsappService = require('../services/whatsappService');
const chatbotService = require('../services/chatbotService');

/**
 * Handle WhatsApp webhook (for Cloud API)
 * This is a placeholder - actual implementation depends on your WhatsApp provider
 */
const handleWebhook = async (req, res) => {
  try {
    const { body } = req;

    // Extract message data (format depends on WhatsApp provider)
    const messageData = body.entry?.[0]?.changes?.[0]?.value;
    
    if (!messageData) {
      return res.status(200).json({ status: 'ok' });
    }

    // Extract WhatsApp number and message
    const from = messageData.messages?.[0]?.from;
    const messageBody = messageData.messages?.[0]?.text?.body;
    const whatsappNumber = messageData.metadata?.phone_number_id;

    if (!from || !messageBody) {
      return res.status(200).json({ status: 'ok' });
    }

    // Find chatbot by WhatsApp number
    const chatbot = await chatbotService.getChatbotByWhatsAppNumber(whatsappNumber || from);

    if (!chatbot) {
      console.log(`No chatbot found for WhatsApp number: ${from}`);
      return res.status(200).json({ status: 'ok' });
    }

    // Handle message (this will be handled by the WhatsApp service)
    // For Cloud API, you might need to send messages differently
    // await whatsappService.handleIncomingMessage(chatbot.id, { from, body: messageBody });

    res.status(200).json({ status: 'ok' });
  } catch (error) {
    console.error('Error handling webhook:', error);
    res.status(200).json({ status: 'error', message: error.message });
  }
};

/**
 * Verify webhook (for WhatsApp Cloud API)
 */
const verifyWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === 'subscribe' && token === verifyToken) {
    console.log('Webhook verified');
    res.status(200).send(challenge);
  } else {
    res.status(403).send('Forbidden');
  }
};

module.exports = {
  handleWebhook,
  verifyWebhook
};
