const supabase = require('../config/supabase');
const embeddingService = require('./embeddingService');

/**
 * Search for relevant chunks using cosine similarity
 */
const searchSimilarChunks = async (userUuid, queryEmbedding, topK = 5) => {
  try {
    // Convert embedding array to PostgreSQL vector format
    const embeddingString = `[${queryEmbedding.join(',')}]`;

    // Use Supabase RPC for vector similarity search
    // Note: This requires a PostgreSQL function to be created in Supabase
    // For now, we'll use a workaround with filtering and manual similarity calculation
    
    // Get all embeddings for this user
    const { data: allEmbeddings, error } = await supabase
      .from('embeddings')
      .select('id, user_uuid, document_id, content, embedding, metadata')
      .eq('user_uuid', userUuid);

    if (error) {
      console.error('Error fetching embeddings:', error);
      throw new Error(error.message || 'Failed to fetch embeddings');
    }

    if (!allEmbeddings || allEmbeddings.length === 0) {
      return [];
    }

    // Calculate cosine similarity for each embedding
    const similarities = allEmbeddings.map(item => {
      // Parse embedding vector (assuming it's stored as array string)
      let embeddingVector;
      if (typeof item.embedding === 'string') {
        embeddingVector = JSON.parse(item.embedding);
      } else if (Array.isArray(item.embedding)) {
        embeddingVector = item.embedding;
      } else {
        return { ...item, similarity: 0 };
      }

      // Calculate cosine similarity
      const similarity = cosineSimilarity(queryEmbedding, embeddingVector);
      return {
        ...item,
        similarity
      };
    });

    // Sort by similarity and get top K
    const topChunks = similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK)
      .filter(item => item.similarity > 0.3); // Minimum similarity threshold

    return topChunks;
  } catch (error) {
    console.error('Error in searchSimilarChunks:', error);
    throw error;
  }
};

/**
 * Calculate cosine similarity between two vectors
 */
const cosineSimilarity = (vecA, vecB) => {
  if (vecA.length !== vecB.length) {
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) {
    return 0;
  }

  return dotProduct / denominator;
};

/**
 * Retrieve context for a query using RAG
 */
const retrieveContext = async (query, userUuid, topK = 5) => {
  try {
    // Generate query embedding
    const queryEmbedding = await embeddingService.generateQueryEmbedding(query);

    // Search for similar chunks
    const similarChunks = await searchSimilarChunks(userUuid, queryEmbedding, topK);

    // Format context
    const context = similarChunks.map((chunk, index) => {
      return `[Context ${index + 1}]\n${chunk.content}`;
    }).join('\n\n');

    return {
      context,
      chunks: similarChunks,
      found: similarChunks.length > 0
    };
  } catch (error) {
    console.error('Error in retrieveContext:', error);
    throw error;
  }
};

/**
 * Build RAG prompt with context
 */
const buildRAGPrompt = (query, context, systemPrompt = null) => {
  const defaultSystemPrompt = `You are a helpful product support assistant for our store. IMPORTANT: ONLY answer questions using the products and information provided in the context below. Do NOT use general knowledge about products. If the user asks about something not in the context, say you only have information about the products listed.`;

  const system = systemPrompt || defaultSystemPrompt;

  return `${system}

=== PRODUCT INFORMATION (ONLY USE THIS) ===
${context}
=== END PRODUCT INFORMATION ===

User Question:
${query}

Rules:
1. ONLY answer based on the products shown above
2. Include specific prices, quantities, and descriptions from above
3. Do NOT add information not in the context
4. Use bullet points and emojis for WhatsApp format
5. If asking about products not listed, say you only stock the items shown above`;
};

module.exports = {
  searchSimilarChunks,
  retrieveContext,
  buildRAGPrompt,
  cosineSimilarity
};
