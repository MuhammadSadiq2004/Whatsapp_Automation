const supabase = require('../config/supabase');

/**
 * Create a new chatbot
 */
const createChatbot = async (userId, name) => {
  try {
    const { data, error } = await supabase
      .from('chatbots')
      .insert([
        {
          user_id: userId,
          name: name || 'My Chatbot',
          status: 'inactive'
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('Error creating chatbot:', error);
      throw new Error(error.message || 'Failed to create chatbot');
    }

    return data;
  } catch (error) {
    console.error('Error in createChatbot:', error);
    throw error;
  }
};

/**
 * Get all chatbots for a user
 */
const getChatbotsByUserId = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('chatbots')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching chatbots:', error);
      throw new Error(error.message || 'Failed to fetch chatbots');
    }

    return data || [];
  } catch (error) {
    console.error('Error in getChatbotsByUserId:', error);
    throw error;
  }
};

/**
 * Get chatbot by ID
 */
const getChatbotById = async (chatbotId) => {
  try {
    const { data, error } = await supabase
      .from('chatbots')
      .select('*')
      .eq('id', chatbotId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Error fetching chatbot:', error);
      throw new Error(error.message || 'Failed to fetch chatbot');
    }

    return data;
  } catch (error) {
    console.error('Error in getChatbotById:', error);
    throw error;
  }
};

/**
 * Update chatbot
 */
const updateChatbot = async (chatbotId, updates) => {
  try {
    const { data, error } = await supabase
      .from('chatbots')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', chatbotId)
      .select()
      .single();

    if (error) {
      console.error('Error updating chatbot:', error);
      throw new Error(error.message || 'Failed to update chatbot');
    }

    return data;
  } catch (error) {
    console.error('Error in updateChatbot:', error);
    throw error;
  }
};

/**
 * Link WhatsApp number to chatbot
 */
const linkWhatsAppNumber = async (chatbotId, whatsappNumber, whatsappAccountId = null) => {
  try {
    // Update chatbot with WhatsApp number
    const chatbot = await updateChatbot(chatbotId, {
      whatsapp_number: whatsappNumber,
      status: 'active'
    });

    // Create or update mapping
    const { data: existingMapping } = await supabase
      .from('whatsapp_chatbot_mappings')
      .select('*')
      .eq('whatsapp_number', whatsappNumber)
      .eq('chatbot_id', chatbotId)
      .single();

    if (existingMapping) {
      // Update existing mapping
      const { data, error } = await supabase
        .from('whatsapp_chatbot_mappings')
        .update({
          status: 'active',
          connected_at: new Date().toISOString(),
          whatsapp_account_id: whatsappAccountId
        })
        .eq('id', existingMapping.id)
        .select()
        .single();

      if (error) throw error;
      return { chatbot, mapping: data };
    } else {
      // Create new mapping
      const { data, error } = await supabase
        .from('whatsapp_chatbot_mappings')
        .insert([
          {
            chatbot_id: chatbotId,
            whatsapp_number: whatsappNumber,
            whatsapp_account_id: whatsappAccountId,
            status: 'active'
          }
        ])
        .select()
        .single();

      if (error) throw error;
      return { chatbot, mapping: data };
    }
  } catch (error) {
    console.error('Error in linkWhatsAppNumber:', error);
    throw error;
  }
};

/**
 * Get chatbot by WhatsApp number
 */
const getChatbotByWhatsAppNumber = async (whatsappNumber) => {
  try {
    const { data, error } = await supabase
      .from('whatsapp_chatbot_mappings')
      .select('chatbot_id, chatbots(*)')
      .eq('whatsapp_number', whatsappNumber)
      .eq('status', 'active')
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Error fetching chatbot by WhatsApp number:', error);
      throw new Error(error.message || 'Failed to fetch chatbot');
    }

    return data?.chatbots || null;
  } catch (error) {
    console.error('Error in getChatbotByWhatsAppNumber:', error);
    throw error;
  }
};

/**
 * Delete chatbot
 */
const deleteChatbot = async (chatbotId) => {
  try {
    const { error } = await supabase
      .from('chatbots')
      .delete()
      .eq('id', chatbotId);

    if (error) {
      console.error('Error deleting chatbot:', error);
      throw new Error(error.message || 'Failed to delete chatbot');
    }

    return true;
  } catch (error) {
    console.error('Error in deleteChatbot:', error);
    throw error;
  }
};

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
 * Delete all embeddings and documents for a user
 */
const deleteAllEmbeddings = async (userUuid) => {
  try {
    // Delete embeddings first (due to foreign key constraint)
    const { error: embeddingsError } = await supabase
      .from('embeddings')
      .delete()
      .eq('user_uuid', userUuid);

    if (embeddingsError) {
      console.error('Error deleting embeddings:', embeddingsError);
      throw new Error(embeddingsError.message || 'Failed to delete embeddings');
    }

    // Delete documents
    const { error: documentsError } = await supabase
      .from('documents')
      .delete()
      .eq('user_uuid', userUuid);

    if (documentsError) {
      console.error('Error deleting documents:', documentsError);
      throw new Error(documentsError.message || 'Failed to delete documents');
    }

    console.log(`Deleted all embeddings and documents for user: ${userUuid}`);
    return { success: true, message: 'All embeddings and documents deleted successfully' };
  } catch (error) {
    console.error('Error in deleteAllEmbeddings:', error);
    throw error;
  }
};

module.exports = {
  createChatbot,
  getChatbotsByUserId,
  getChatbotById,
  updateChatbot,
  linkWhatsAppNumber,
  getChatbotByWhatsAppNumber,
  deleteChatbot,
  getDocuments,
  deleteAllEmbeddings
};
