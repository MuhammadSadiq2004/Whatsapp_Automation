const express = require('express');
const router = express.Router();
const supportChat = require('../services/supportChatService');
const { limit, visitorIp } = require('../middleware/security');

const MAX_MESSAGES = 11;
const MAX_QUESTION = 500;
const MAX_ANSWER = 2000;

const isMessage = (m) => (m?.from === 'visitor' || m?.from === 'assistant') && typeof m.text === 'string' && m.text.trim() &&
  m.text.length <= (m.from === 'visitor' ? MAX_QUESTION : MAX_ANSWER);

const validate = (req, res, next) => {
  const { messages } = req.body;
  if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES || !messages.every(isMessage) || messages.at(-1).from !== 'visitor') {
    return res.status(400).json({ success: false, message: `Write a question of up to ${MAX_QUESTION} characters` });
  }
  next();
};

// Anyone can use this chat and each answer uses the AI key, so there is a limit per visitor and one for everybody together
const HOUR = 60 * 60 * 1000;
const perMinute = limit({ max: 8, windowMs: 60 * 1000, keyOf: visitorIp });
const perDay = limit({ max: 60, windowMs: 24 * HOUR, keyOf: visitorIp });
// The shops' WhatsApp bots use the same AI key, and a free key allows 15 answers a minute: leave most of them to the bots
const everybodyPerMinute = limit({ max: Number(process.env.SUPPORT_CHAT_PER_MINUTE) || 5, windowMs: 60 * 1000, keyOf: () => 'all' });
const everybodyPerDay = limit({ max: Number(process.env.SUPPORT_CHAT_DAILY_MAX) || 200, windowMs: 24 * HOUR, keyOf: () => 'all' });

router.post('/support-chat', validate, perMinute, perDay, everybodyPerMinute, everybodyPerDay, async (req, res) => {
  try {
    res.json({ success: true, data: await supportChat.answer(req.body.messages) });
  } catch (error) {
    console.error('❌ Support chat:', error.message);
    res.status(503).json({ success: false, message: 'The assistant can’t answer right now. Try again in a minute, or contact us.' });
  }
});

module.exports = router;
