const supabase = require('../config/supabase');
const embeddingService = require('./embeddingService');
const { fetchAll } = require('./dbUtil');

/** Finds the passages of a brand's documents that fit a customer's message. */

const TOP = 5;
const MIN_SIMILARITY = 0.3;

const cosineSimilarity = (a, b) => {
  if (a.length !== b.length) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return normA && normB ? dot / Math.sqrt(normA * normB) : 0;
};

/** The same search here instead of in the database: every passage is loaded. Only until migration 014 has been run. */
const searchHere = async (tenant, query) => {
  const rows = await fetchAll(() => supabase.from('embeddings').select('content, embedding').eq('user_uuid', tenant).order('id', { ascending: true }), { what: 'documents' });
  return rows
    .map(({ content, embedding }) => ({ content, similarity: embedding ? cosineSimilarity(query, typeof embedding === 'string' ? JSON.parse(embedding) : embedding) : 0 }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, TOP);
};

const search = async (tenant, query) => {
  const { data, error } = await supabase.rpc('match_embeddings', { tenant, query: `[${query.join(',')}]`, top: TOP });
  if (['PGRST202', '42883'].includes(error?.code)) return searchHere(tenant, query);
  if (error) throw new Error(error.message || 'Failed to search the documents');
  return data;
};

/** Returns { context, found }: the best passages as text for the prompt. */
const retrieveContext = async (message, tenant) => {
  const query = await embeddingService.generateQueryEmbedding(message);
  const passages = (await search(tenant, query)).filter((p) => p.similarity > MIN_SIMILARITY);
  return {
    context: passages.map((p, i) => `[Context ${i + 1}]\n${p.content}`).join('\n\n'),
    found: passages.length > 0
  };
};

module.exports = { retrieveContext };
