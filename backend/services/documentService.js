const supabase = require('../config/supabase');

/**
 * Get documents for a user
 */
const getDocuments = async (userUuid) => {
  try {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('user_uuid', userUuid)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching documents:', error);
      throw new Error(error.message || 'Failed to fetch documents');
    }

    return data || [];
  } catch (error) {
    console.error('Error in getDocuments:', error);
    throw error;
  }
};

/**
 * Delete a knowledge-base document and its search chunks (embeddings cascade).
 * Returns false when the document isn't this account's.
 */
const deleteDocument = async (userUuid, documentId) => {
  const { data, error } = await supabase
    .from('documents')
    .delete()
    .eq('id', documentId)
    .eq('user_uuid', userUuid)
    .select('id');
  if (error && error.code !== '22P02') throw new Error(error.message || 'Failed to delete document');
  return !!data?.length;
};

module.exports = { getDocuments, deleteDocument };
