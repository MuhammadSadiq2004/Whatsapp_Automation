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
 * recording to listen to: { mimeType, data (base64) }, `pictures` are pictures
 * to look at, each with a label: [{ label, mimeType, data }]. Returns the parsed object.
 */
const generateStructured = async ({ systemInstruction, prompt, audio, pictures = [], responseSchema, temperature = 0.4, maxTokens = 4096 }) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set in environment variables');
  }
  if (!genAI) genAI = new GoogleGenerativeAI(apiKey);

  let text;
  try {
    const result = await withFallback((name) =>
      genAI.getGenerativeModel({ model: name, systemInstruction }).generateContent({
        contents: [{ role: 'user', parts: [
          ...(audio ? [{ inlineData: audio }] : []),
          ...pictures.flatMap(({ label, mimeType, data }) => [{ text: label }, { inlineData: { mimeType, data } }]),
          { text: prompt }
        ] }],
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

// Numbers of different models can't be compared: with another model or size,
// every row of product_images has to be read again (and the column resized).
const PICTURE_MODEL = 'gemini-embedding-2';
const PICTURE_SIZE = 768;

/**
 * A JPEG or PNG as a list of numbers; pictures that look alike get numbers
 * that lie close together. `data` is base64. An error has isAiProblem set
 * unless it is the picture itself that can't be read.
 */
const embedPicture = async ({ mimeType, data }) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw Object.assign(new Error('GEMINI_API_KEY is not set in environment variables'), { isAiProblem: true });
  let status;
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${PICTURE_MODEL}:embedContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ content: { parts: [{ inline_data: { mime_type: mimeType, data } }] }, output_dimensionality: PICTURE_SIZE }),
      signal: AbortSignal.timeout(20000)
    });
    status = response.status;
    const answer = await response.json().catch(() => null);
    if (!response.ok) throw new Error(answer?.error?.message || `Gemini answered ${status}`);
    const values = answer?.embedding?.values;
    if (values?.length !== PICTURE_SIZE) throw new Error('Gemini gave no numbers for this picture');
    return values;
  } catch (error) {
    // A wrong key is a 400 too, but not the picture's fault
    const badPicture = status === 400 && !/api key/i.test(error.message);
    throw Object.assign(classifyError(Object.assign(error, { status })), { isAiProblem: !badPicture });
  }
};

module.exports = { generateStructured, embedPicture };
