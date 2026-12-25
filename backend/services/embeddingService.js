const { pipeline } = require('@xenova/transformers');
const supabase = require('../config/supabase');

let embedder = null;

/**
 * Initialize the embedding model
 */
const initializeEmbedder = async () => {
  if (embedder) {
    return embedder;
  }

  try {
    console.log('Loading embedding model...');
    embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
    console.log('Embedding model loaded successfully');
    return embedder;
  } catch (error) {
    console.error('Error initializing embedder:', error);
    throw new Error('Failed to initialize embedding model');
  }
};

/**
 * Generate embedding for a text chunk
 */
const generateEmbedding = async (text) => {
  try {
    if (!embedder) {
      await initializeEmbedder();
    }

    const output = await embedder(text, {
      pooling: 'mean',
      normalize: true
    });

    // Convert tensor to array
    const embedding = Array.from(output.data);
    return embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    throw new Error('Failed to generate embedding');
  }
};

/**
 * Generate embeddings for multiple chunks
 */
const generateEmbeddings = async (chunks) => {
  try {
    if (!embedder) {
      await initializeEmbedder();
    }

    const embeddings = [];
    for (const chunk of chunks) {
      const embedding = await generateEmbedding(chunk);
      embeddings.push(embedding);
    }

    return embeddings;
  } catch (error) {
    console.error('Error generating embeddings:', error);
    throw error;
  }
};

const SAVE_BATCH = 100;

/** Save the passages of a document. Throws if any can't be saved, so a document is never half learned. */
const saveEmbeddings = async (userUuid, documentId, chunks, embeddings) => {
  const rows = chunks.map((content, index) => ({
    user_uuid: userUuid,
    document_id: documentId,
    content,
    chunk_index: index,
    embedding: `[${embeddings[index].join(',')}]`, // how pgvector takes a vector
    metadata: {}
  }));
  for (let i = 0; i < rows.length; i += SAVE_BATCH) {
    const { error } = await supabase.from('embeddings').insert(rows.slice(i, i + SAVE_BATCH));
    if (error) throw new Error(error.message || 'Failed to save what was read');
  }
};

/**
 * Generate query embedding for RAG search
 */
const generateQueryEmbedding = async (query) => {
  try {
    return await generateEmbedding(query);
  } catch (error) {
    console.error('Error generating query embedding:', error);
    throw error;
  }
};

module.exports = {
  initializeEmbedder,
  generateEmbedding,
  generateEmbeddings,
  saveEmbeddings,
  generateQueryEmbedding
};
