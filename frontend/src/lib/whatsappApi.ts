/**
 * WhatsApp API Client
 * Handles all WhatsApp-related API calls to the backend
 * 
 * NOTE: This API uses user_uuid instead of chatbot_id.
 * The user_uuid should be obtained from authentication/session context.
 */

import axios from 'axios';

// API Base URL - can be configured via NEXT_PUBLIC_API_URL environment variable
const API_BASE_URL = 
  typeof window !== 'undefined' 
    ? (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api')
    : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api');

export interface QRCodeResponse {
  success: boolean;
  alreadyConnected?: boolean;
  data: {
    qr_code?: string;
    whatsapp_number?: string;
    message?: string;
  };
  message?: string;
}

export interface InitializeResponse {
  success: boolean;
  message: string;
}

export interface WhatsAppSession {
  user_uuid: string;
  whatsapp_number?: string;
  status?: 'disconnected' | 'connecting' | 'connected';
  created_at?: string;
}

export interface SessionResponse {
  success: boolean;
  data: WhatsAppSession;
}

/**
 * Get QR code for WhatsApp connection
 */
export async function getQRCode(userUuid: string): Promise<QRCodeResponse> {
  try {
    const response = await axios.get<QRCodeResponse>(
      `${API_BASE_URL}/whatsapp/${userUuid}/qr-code`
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
 * Initialize WhatsApp client for a user
 */
export async function initializeWhatsApp(userUuid: string): Promise<InitializeResponse> {
  try {
    const response = await axios.post<InitializeResponse>(
      `${API_BASE_URL}/whatsapp/${userUuid}/initialize`,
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
 * Get WhatsApp session status
 */
export async function getSessionStatus(userUuid: string): Promise<SessionResponse> {
  try {
    const response = await axios.get<SessionResponse>(
      `${API_BASE_URL}/whatsapp/${userUuid}/status`
    );
    return response.data;
  } catch (error: any) {
    console.error('Error getting session status:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to get session status'
    );
  }
}

/**
 * Poll QR code with automatic retry
 */
export async function pollQRCode(
  userUuid: string,
  onQRCode: (qrCode: string) => void,
  onError: (error: Error) => void,
  interval: number = 3000,
  maxAttempts: number = 100
): Promise<() => void> {
  let attempts = 0;
  let pollInterval: NodeJS.Timeout | null = null;

  const poll = async () => {
    try {
      attempts++;
      const response = await getQRCode(userUuid);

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
    intent: string;  // DSL intent type: order, cancel, track, help, greeting, thanks, genericQuestion, unknown
    action?: string; // DSL action type: CREATE_ORDER, CANCEL_ORDER, TRACK_ORDER, etc.
    dslHandled?: boolean; // Whether DSL handled this (true) or forwarded to Gemini (false)
  };
  message?: string;
}

// =====================================================
// DSL (Little Language) API Types
// =====================================================

export interface DSLToken {
  type: string;
  value: string;
  position: number;
}

export interface DSLParseResponse {
  success: boolean;
  data: {
    input: string;
    tokens: DSLToken[];
    tokensFormatted: string;
    ast: {
      type: string;
      quantity?: number;
      item?: string;
      orderId?: number;
      question?: string;
      raw?: string;
      reason?: string;
      greeting?: string;
    };
    astPretty: string;
    interpretation: {
      action: string;
      needsGemini: boolean;
      replySuggestion: string | null;
      data: Record<string, any>;
    };
  };
  message?: string;
}

export interface DSLBatchParseResponse {
  success: boolean;
  count: number;
  data: Array<{
    input: string;
    intent: string;
    astPretty: string;
    needsGemini: boolean;
  }>;
  message?: string;
}

export interface Document {
  id: string;
  user_uuid: string;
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

export interface Product {
  id: string;
  user_uuid: string;
  name: string;
  price: number;
  description?: string;
  stock?: number;
  created_at: string;
}

export interface ProductListResponse {
  success: boolean;
  count: number;
  data: Product[];
}

export interface Order {
  id: string;
  user_uuid: string;
  contact_phone: string;
  total_amount: number;
  status: 'pending' | 'confirmed' | 'processing' | 'completed' | 'cancelled';
  created_at: string;
  items: OrderItem[];
}

export interface OrderItem {
  id: string;
  product_name: string;
  quantity: number;
  price: number;
}

export interface OrderListResponse {
  success: boolean;
  count: number;
  data: Order[];
}

/**
 * Send message to user via WhatsApp
 */
export async function sendChatMessage(
  userUuid: string,
  message: string,
  recipientPhone: string
): Promise<ChatMessageResponse> {
  try {
    const response = await axios.post<ChatMessageResponse>(
      `${API_BASE_URL}/chat/${userUuid}`,
      { message, to: recipientPhone }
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
 * Upload file to knowledge base
 */
export async function uploadFile(
  userUuid: string,
  file: File,
  onProgress?: (progress: number) => void
): Promise<UploadResponse> {
  try {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('user_uuid', userUuid);

    const response = await axios.post<UploadResponse>(
      `${API_BASE_URL}/upload`,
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
 * Get documents for user
 */
export async function getDocuments(userUuid: string): Promise<DocumentListResponse> {
  try {
    const response = await axios.get<DocumentListResponse>(
      `${API_BASE_URL}/documents/${userUuid}`
    );
    return response.data;
  } catch (error: any) {
    console.error('Error getting documents:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to get documents'
    );
  }
}

/**
 * Delete all embeddings and documents for user
 */
export async function deleteAllEmbeddings(userUuid: string): Promise<{ success: boolean; message: string }> {
  try {
    const response = await axios.delete<{ success: boolean; message: string }>(
      `${API_BASE_URL}/embeddings/${userUuid}`
    );
    return response.data;
  } catch (error: any) {
    console.error('Error deleting embeddings:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to delete embeddings'
    );
  }
}

/**
 * Get products for user
 */
export async function getProducts(userUuid: string): Promise<ProductListResponse> {
  try {
    const response = await axios.get<ProductListResponse>(
      `${API_BASE_URL}/products/${userUuid}`
    );
    return response.data;
  } catch (error: any) {
    console.error('Error getting products:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to get products'
    );
  }
}

/**
 * Create a product for user
 */
export async function createProduct(
  userUuid: string,
  productData: {
    name: string;
    price: number;
    description?: string;
    stock?: number;
  }
): Promise<{ success: boolean; data: Product }> {
  try {
    const response = await axios.post<{ success: boolean; data: Product }>(
      `${API_BASE_URL}/products/${userUuid}`,
      productData
    );
    return response.data;
  } catch (error: any) {
    console.error('Error creating product:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to create product'
    );
  }
}

/**
 * Get orders for user
 */
export async function getOrders(userUuid: string): Promise<OrderListResponse> {
  try {
    const response = await axios.get<OrderListResponse>(
      `${API_BASE_URL}/orders/${userUuid}`
    );
    return response.data;
  } catch (error: any) {
    console.error('Error getting orders:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to get orders'
    );
  }
}

// =====================================================
// DSL (Little Language) API Functions
// =====================================================

/**
 * Parse a single message using the DSL parser
 * Returns tokens, AST, and interpretation
 * 
 * @example
 * const result = await parseDSL("ORDER: 3 x coffee");
 * console.log(result.data.ast); // { type: 'order', quantity: 3, item: 'coffee' }
 */
export async function parseDSL(text: string): Promise<DSLParseResponse> {
  try {
    const response = await axios.post<DSLParseResponse>(
      `${API_BASE_URL}/dsl/parse`,
      { text }
    );
    return response.data;
  } catch (error: any) {
    console.error('Error parsing DSL:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to parse message'
    );
  }
}

/**
 * Parse multiple messages at once
 * Useful for testing many examples quickly
 * 
 * @example
 * const result = await parseDSLBatch(["ORDER: 3 x coffee", "cancel 123", "help"]);
 */
export async function parseDSLBatch(texts: string[]): Promise<DSLBatchParseResponse> {
  try {
    const response = await axios.post<DSLBatchParseResponse>(
      `${API_BASE_URL}/dsl/parse-batch`,
      { texts }
    );
    return response.data;
  } catch (error: any) {
    console.error('Error batch parsing DSL:', error);
    throw new Error(
      error.response?.data?.message || 'Failed to batch parse messages'
    );
  }
}

