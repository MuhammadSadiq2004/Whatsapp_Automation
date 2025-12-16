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

/**
 * Save embeddings to database
 * If same content already exists for the user, REPLACE it instead of creating duplicate
 */
const saveEmbeddings = async (userUuid, documentId, chunks, embeddings, metadata = {}) => {
  try {
    const savedEmbeddings = [];
    let replacedCount = 0;
    let newCount = 0;
    
    for (let index = 0; index < chunks.length; index++) {
      const chunk = chunks[index];
      const embedding = embeddings[index];
      
      // Supabase expects vector as array string format: '[1,2,3]'
      const embeddingString = `[${embedding.join(',')}]`;
      
      // =========================================================
      // CHECK IF SAME CONTENT ALREADY EXISTS FOR THIS USER
      // =========================================================
      const { data: existing, error: searchError } = await supabase
        .from('embeddings')
        .select('id, content')
        .eq('user_uuid', userUuid)
        .eq('content', chunk)
        .single();
      
      if (existing && !searchError) {
        // REPLACE existing embedding
        console.log(`🔄 Replacing existing embedding: "${chunk.substring(0, 50)}..."`);
        
        const { data, error } = await supabase
          .from('embeddings')
          .update({
            document_id: documentId,
            chunk_index: index,
            embedding: embeddingString,
            metadata: metadata[index] || {},
            updated_at: new Date().toISOString()
          })
          .eq('id', existing.id)
          .select()
          .single();

        if (error) {
          console.error(`Error updating embedding ${index}:`, error);
          continue;
        }

        if (data) {
          savedEmbeddings.push({ ...data, action: 'replaced' });
          replacedCount++;
        }
      } else {
        // INSERT new embedding
        const { data, error } = await supabase
          .from('embeddings')
          .insert([
            {
              user_uuid: userUuid,
              document_id: documentId,
              content: chunk,
              chunk_index: index,
              embedding: embeddingString,
              metadata: metadata[index] || {}
            }
          ])
          .select()
          .single();

        if (error) {
          console.error(`Error saving embedding ${index}:`, error);
          continue;
        }

        if (data) {
          savedEmbeddings.push({ ...data, action: 'created' });
          newCount++;
        }
      }
    }

    console.log(`📊 Embeddings saved: ${newCount} new, ${replacedCount} replaced (total: ${savedEmbeddings.length})`);
    return savedEmbeddings;
  } catch (error) {
    console.error('Error in saveEmbeddings:', error);
    throw error;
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

/**
 * Delete all embeddings for a user
 */
const deleteAllEmbeddings = async (userUuid) => {
  try {
    const { data, error } = await supabase
      .from('embeddings')
      .delete()
      .eq('user_uuid', userUuid);

    if (error) {
      console.error('Error deleting embeddings:', error);
      throw new Error(error.message || 'Failed to delete embeddings');
    }

    console.log(`Deleted all embeddings for user: ${userUuid}`);
    return { success: true, message: 'All embeddings deleted successfully' };
  } catch (error) {
    console.error('Error in deleteAllEmbeddings:', error);
    throw error;
  }
};

module.exports = {
  initializeEmbedder,
  generateEmbedding,
  generateEmbeddings,
  saveEmbeddings,
  generateQueryEmbedding,
  deleteAllEmbeddings
};
