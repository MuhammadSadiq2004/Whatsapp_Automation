/**
 * WhatsApp API Client
 * Handles all WhatsApp-related API calls to the backend
 */

import axios from 'axios';

// API Base URL - can be configured via NEXT_PUBLIC_API_URL environment variable
const API_BASE_URL = 
  typeof window !== 'undefined' 
    ? (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api')
    : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api');

export interface QRCodeResponse {
  success: boolean;
  data: {
    qr_code: string;
  };
  message?: string;
}

export interface InitializeResponse {
  success: boolean;
  message: string;
}

export interface Chatbot {
  id: string;
  name: string;
  user_id: number;
  whatsapp_number?: string;
  status?: 'disconnected' | 'connecting' | 'connected';
  created_at?: string;
  updated_at?: string;
}

export interface ChatbotListResponse {
  success: boolean;
  count: number;
  data: Chatbot[];
}

export interface ChatbotResponse {
  success: boolean;
  data: Chatbot;
}

/**
 * Get QR code for WhatsApp connection
 */
export async function getQRCode(chatbotId: string): Promise<QRCodeResponse> {
  try {
    const response = await axios.get<QRCodeResponse>(
      `${API_BASE_URL}/chatbots/${chatbotId}/qr-code`
    );
    return response.data;
  } catch (error: any) {
    console.error('Error getting QR code:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to get QR code'
    );
  }
}

/**
 * Initialize WhatsApp client for a chatbot
 */
export async function initializeWhatsApp(chatbotId: string): Promise<InitializeResponse> {
  try {
    const response = await axios.post<InitializeResponse>(
      `${API_BASE_URL}/chatbots/${chatbotId}/whatsapp/initialize`,
      {}
    );
    return response.data;
  } catch (error: any) {
    console.error('Error initializing WhatsApp:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to initialize WhatsApp client'
    );
  }
}

/**
 * Get chatbot by ID
 */
export async function getChatbot(chatbotId: string): Promise<ChatbotResponse> {
  try {
    const response = await axios.get<ChatbotResponse>(
      `${API_BASE_URL}/chatbots/${chatbotId}`
    );
    return response.data;
  } catch (error: any) {
    console.error('Error getting chatbot:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to get chatbot'
    );
  }
}

/**
 * Get all chatbots for a user
 */
export async function getChatbots(userId?: number): Promise<ChatbotListResponse> {
  try {
    const params = userId ? { user_id: userId } : {};
    const response = await axios.get<ChatbotListResponse>(
      `${API_BASE_URL}/chatbots`,
      { params }
    );
    return response.data;
  } catch (error: any) {
    console.error('Error getting chatbots:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to get chatbots'
    );
  }
}

/**
 * Create a new chatbot
 */
export async function createChatbot(name: string, userId: number): Promise<ChatbotResponse> {
  try {
    const response = await axios.post<ChatbotResponse>(
      `${API_BASE_URL}/chatbots`,
      { name, user_id: userId }
    );
    return response.data;
  } catch (error: any) {
    console.error('Error creating chatbot:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to create chatbot'
    );
  }
}

/**
 * Update chatbot
 */
export async function updateChatbot(
  chatbotId: string,
  updates: Partial<Chatbot>
): Promise<ChatbotResponse> {
  try {
    const response = await axios.put<ChatbotResponse>(
      `${API_BASE_URL}/chatbots/${chatbotId}`,
      updates
    );
    return response.data;
  } catch (error: any) {
    console.error('Error updating chatbot:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to update chatbot'
    );
  }
}

/**
 * Delete chatbot
 */
export async function deleteChatbot(chatbotId: string): Promise<void> {
  try {
    await axios.delete(`${API_BASE_URL}/chatbots/${chatbotId}`);
  } catch (error: any) {
    console.error('Error deleting chatbot:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to delete chatbot'
    );
  }
}

/**
 * Poll QR code with automatic retry
 */
export async function pollQRCode(
  chatbotId: string,
  onQRCode: (qrCode: string) => void,
  onError: (error: Error) => void,
  interval: number = 3000,
  maxAttempts: number = 100
): Promise<void> {
  let attempts = 0;
  let pollInterval: NodeJS.Timeout | null = null;

  const poll = async () => {
    try {
      attempts++;
      const response = await getQRCode(chatbotId);

      if (response.success && response.data?.qr_code) {
        onQRCode(response.data.qr_code);

        // Check if QR code is still valid (not expired)
        // If we get a QR code, continue polling until connection is established
        if (attempts < maxAttempts) {
          pollInterval = setTimeout(poll, interval);
        } else {
          onError(new Error('QR code polling timeout'));
        }
      } else {
        // No QR code yet, continue polling
        if (attempts < maxAttempts) {
          pollInterval = setTimeout(poll, interval);
        } else {
          onError(new Error('QR code not available'));
        }
      }
    } catch (error) {
      // If it's a 404 or connection error, the client might not be initialized yet
      if (attempts < maxAttempts) {
        pollInterval = setTimeout(poll, interval);
      } else {
        onError(error instanceof Error ? error : new Error('Failed to poll QR code'));
      }
    }
  };

  // Start polling
  poll();

  // Return cleanup function
  return () => {
    if (pollInterval) {
      clearTimeout(pollInterval);
    }
  };
}

// RAG and Chat API interfaces
export interface QueryResponse {
  success: boolean;
  data: {
    answer: string;
    context: string | null;
    chunks: Array<{
      content: string;
      similarity: number;
    }>;
  };
  message?: string;
}

export interface ChatMessageResponse {
  success: boolean;
  data: {
    message: string;
    intent: 'question' | 'order' | 'general';
  };
  message?: string;
}

export interface Document {
  id: string;
  chatbot_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  status: 'processing' | 'completed' | 'failed';
  created_at: string;
}

export interface DocumentListResponse {
  success: boolean;
  count: number;
  data: Document[];
}

export interface UploadResponse {
  success: boolean;
  message: string;
  data: {
    document_id: string;
    chunks_count: number;
    embeddings_count: number;
  };
}

/**
 * Query chatbot using RAG
 */
export async function queryChatbot(
  chatbotId: string,
  query: string,
  topK: number = 5
): Promise<QueryResponse> {
  try {
    const response = await axios.post<QueryResponse>(
      `${API_BASE_URL}/chatbots/${chatbotId}/query`,
      { query, top_k: topK }
    );
    return response.data;
  } catch (error: any) {
    console.error('Error querying chatbot:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to query chatbot'
    );
  }
}

/**
 * Send message to chatbot
 */
export async function sendChatMessage(
  chatbotId: string,
  message: string,
  userPhone?: string
): Promise<ChatMessageResponse> {
  try {
    const response = await axios.post<ChatMessageResponse>(
      `${API_BASE_URL}/chatbots/${chatbotId}/chat`,
      { message, user_phone: userPhone }
    );
    return response.data;
  } catch (error: any) {
    console.error('Error sending message:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to send message'
    );
  }
}

/**
 * Upload file to chatbot knowledge base
 */
export async function uploadFile(
  chatbotId: string,
  file: File,
  onProgress?: (progress: number) => void
): Promise<UploadResponse> {
  try {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('chatbot_id', chatbotId);

    const response = await axios.post<UploadResponse>(
      `${API_BASE_URL}/chatbots/${chatbotId}/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            onProgress(progress);
          }
        },
      }
    );
    return response.data;
  } catch (error: any) {
    console.error('Error uploading file:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to upload file'
    );
  }
}

/**
 * Get documents for chatbot
 */
export async function getDocuments(chatbotId: string): Promise<DocumentListResponse> {
  try {
    const response = await axios.get<DocumentListResponse>(
      `${API_BASE_URL}/chatbots/${chatbotId}/documents`
    );
    return response.data;
  } catch (error: any) {
    console.error('Error getting documents:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to get documents'
    );
  }
}
