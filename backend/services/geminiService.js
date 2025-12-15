const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI = null;
let model = null;

// Model to use
const MODEL_NAME = 'gemini-2.5-flash';

/**
 * Initialize Gemini AI
 */
const initializeGemini = () => {
  if (genAI && model) {
    return model;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set in environment variables');
  }

  genAI = new GoogleGenerativeAI(apiKey);
  model = genAI.getGenerativeModel({ model: MODEL_NAME });
  console.log(`🤖 Gemini initialized with model: ${MODEL_NAME}`);

  return model;
};

/**
 * Generate response using Gemini
 */
const generateResponse = async (prompt, options = {}) => {
  try {
    const geminiModel = initializeGemini();

    const generationConfig = {
      temperature: options.temperature || 0.7,
      topP: options.topP || 0.95,
      topK: options.topK || 40,
      maxOutputTokens: options.maxTokens || 2048,
    };

    const result = await geminiModel.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig,
    });

    const response = result.response;
    const text = response.text();

    return {
      text,
      fullResponse: response
    };
  } catch (error) {
    console.error('Error generating Gemini response:', error.message);
    
    // Handle quota errors specifically
    if (error.status === 429 || error.message?.includes('quota') || error.message?.includes('Too Many Requests')) {
      console.warn('⚠️ Gemini API quota exceeded - waiting before retry');
      const quotaError = new Error('API quota exceeded - please try again in a few moments');
      quotaError.isQuotaError = true;
      quotaError.status = 429;
      throw quotaError;
    }
    
    // Handle service unavailable
    if (error.status === 503 || error.message?.includes('unavailable')) {
      console.warn('⚠️ Gemini API temporarily unavailable');
      const serviceError = new Error('Service temporarily unavailable - please try again');
      serviceError.isServiceError = true;
      serviceError.status = 503;
      throw serviceError;
    }
    
    throw new Error(`Failed to generate response: ${error.message}`);
  }
};

/**
 * Generate RAG response (combines RAG context with Gemini)
 */
const generateRAGResponse = async (query, context, systemPrompt = null) => {
  try {
    const ragService = require('./ragService');
    const prompt = ragService.buildRAGPrompt(query, context, systemPrompt);
    
    const response = await generateResponse(prompt, {
      temperature: 0.7,
      maxTokens: 1024
    });

    return response.text;
  } catch (error) {
    console.error('Error generating RAG response:', error);
    throw error;
  }
};

/**
 * Detect intent from user message
 */
const detectIntent = async (message) => {
  try {
    const geminiModel = initializeGemini();

    const intentPrompt = `Analyze the following message and determine the user's intent. Respond with ONLY one word: "order", "question", or "general".

Message: "${message}"

Intent:`;

    const result = await geminiModel.generateContent({
      contents: [{ role: 'user', parts: [{ text: intentPrompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 10
      }
    });

    const intent = result.response.text().toLowerCase().trim();
    
    // Normalize intent
    if (intent.includes('order') || intent.includes('buy') || intent.includes('purchase')) {
      return 'order';
    } else if (intent.includes('question') || intent.includes('ask') || intent.includes('what') || intent.includes('how')) {
      return 'question';
    } else {
      return 'general';
    }
  } catch (error) {
    console.error('Error detecting intent:', error);
    // Default to question if detection fails
    return 'question';
  }
};

module.exports = {
  initializeGemini,
  generateResponse,
  generateRAGResponse,
  detectIntent
};
