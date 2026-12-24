const { GoogleGenerativeAI } = require('@google/generative-ai');

const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
// Tried when the main model is retired (404) or overloaded (503). Set to
// "none" to turn the backup off.
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL === 'none'
  ? null
  : process.env.GEMINI_FALLBACK_MODEL || 'gemini-flash-lite-latest';

const isModelUnavailable = (error) =>
  error?.status === 404 || error?.status === 503 ||
  /\[(404|503)[^\]]*\]|no longer available|not found for API version|high demand/i.test(error?.message || '');

const warnedModels = new Set();

/**
 * Run `call(modelName)` on the main model, and once more on the backup model
 * if the main one is retired or overloaded.
 */
const withFallback = async (call) => {
  try {
    return await call(MODEL_NAME);
  } catch (error) {
    if (!FALLBACK_MODEL || FALLBACK_MODEL === MODEL_NAME || !isModelUnavailable(error)) throw error;
    if (!warnedModels.has(MODEL_NAME)) {
      warnedModels.add(MODEL_NAME);
      console.warn(`⚠️ Gemini model ${MODEL_NAME} is unavailable (${error.status || 'error'}); using ${FALLBACK_MODEL}. Set GEMINI_MODEL in backend/.env to a current model.`);
    }
    return call(FALLBACK_MODEL);
  }
};

let genAI = null;
let model = null;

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

  return model;
};

/**
 * Generate response using Gemini
 */
const generateResponse = async (prompt, options = {}) => {
  try {
    initializeGemini();

    const generationConfig = {
      temperature: options.temperature || 0.7,
      topP: options.topP || 0.95,
      topK: options.topK || 40,
      maxOutputTokens: options.maxTokens || 2048,
    };

    const result = await withFallback((name) =>
      genAI.getGenerativeModel({ model: name }).generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig,
      })
    );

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
 * Turn an SDK error into our error types (quota / unavailable / other).
 */
const classifyError = (error) => {
  if (error.status === 429 || error.message?.includes('quota') || error.message?.includes('Too Many Requests')) {
    const quotaError = new Error('API quota exceeded - please try again in a few moments');
    quotaError.isQuotaError = true;
    quotaError.status = 429;
    return quotaError;
  }
  if (error.status === 503 || error.message?.includes('unavailable')) {
    const serviceError = new Error('Service temporarily unavailable - please try again');
    serviceError.isServiceError = true;
    serviceError.status = 503;
    return serviceError;
  }
  return new Error(`Failed to generate response: ${error.message}`);
};

/**
 * Ask Gemini for JSON matching `responseSchema`, with instructions kept
 * separate from the (untrusted) conversation text. `audio` is an optional
 * recording to listen to: { mimeType, data (base64) }. Returns the parsed object.
 */
const generateStructured = async ({ systemInstruction, prompt, audio, responseSchema, temperature = 0.4, maxTokens = 4096 }) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set in environment variables');
  }
  if (!genAI) genAI = new GoogleGenerativeAI(apiKey);

  let text;
  try {
    const result = await withFallback((name) =>
      genAI.getGenerativeModel({ model: name, systemInstruction }).generateContent({
        contents: [{ role: 'user', parts: [...(audio ? [{ inlineData: audio }] : []), { text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
          responseMimeType: 'application/json',
          responseSchema
        }
      })
    );
    text = result.response.text();
  } catch (error) {
    console.error('Error generating structured Gemini response:', error.message);
    throw classifyError(error);
  }

  try {
    return JSON.parse(text);
  } catch {
    const parseError = new Error('Gemini returned malformed JSON');
    parseError.rawText = text;
    throw parseError;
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
  generateStructured,
  generateRAGResponse,
  detectIntent
};
