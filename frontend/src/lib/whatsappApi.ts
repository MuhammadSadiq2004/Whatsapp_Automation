/**
 * WhatsApp API Client
 * Handles all WhatsApp-related API calls to the backend
 * 
 * NOTE: This API uses user_uuid instead of chatbot_id.
 * The user_uuid should be obtained from authentication/session context.
 */

import axios from 'axios';
import { getToken, redirectToLogin } from './auth';

// API Base URL - can be configured via NEXT_PUBLIC_API_URL environment variable
const API_BASE_URL = 
  typeof window !== 'undefined' 
    ? (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api')
    : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api');

/**
 * Axios instance for the backend: attaches the login token to every request,
 * and ends the session on a 401 (missing, invalid or expired token).
 */
const api = axios.create();

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      redirectToLogin();
    }
    return Promise.reject(error);
  }
);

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
    const response = await api.get<QRCodeResponse>(
      `${API_BASE_URL}/whatsapp/${userUuid}/qr-code`
    );
    return response.data;
  } catch (error: any) {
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
    const response = await api.post<InitializeResponse>(
      `${API_BASE_URL}/whatsapp/${userUuid}/initialize`,
      {}
    );
    return response.data;
  } catch (error: any) {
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
    const response = await api.get<SessionResponse>(
      `${API_BASE_URL}/whatsapp/${userUuid}/status`
    );
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || 'Failed to get session status'
    );
  }
}

/** Unlink the personal WhatsApp. removed_from_phone is false when WhatsApp couldn't be reached. */
export async function disconnectWhatsApp(userUuid: string): Promise<{ removed_from_phone: boolean }> {
  try {
    const response = await api.delete<{ data: { removed_from_phone: boolean } }>(`${API_BASE_URL}/whatsapp/${encodeURIComponent(userUuid)}`);
    return response.data.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Failed to disconnect');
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
    intent: 'question' | 'order' | 'confirm_order' | 'cancel_order' | 'complaint' | 'human_request' | 'greeting' | 'other';
    sentiment?: 'positive' | 'neutral' | 'negative';
  };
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
    products_imported?: number;
    products_updated?: number;
  };
}

export interface Product {
  id: string;
  user_uuid: string;
  name: string;
  price: number;
  description?: string | null;
  stock_quantity?: number;
  /** @deprecated the API returns stock_quantity */
  stock?: number;
  image_url?: string | null;
  /** Set on products that come from Shopify: only their category is changed here */
  shopify_variant_id?: string | null;
  /** Shopify doesn't count this one, or sells it at 0 as well */
  always_in_stock?: boolean;
  metadata?: { currency?: string; category?: string; [key: string]: unknown } | null;
  created_at: string;
  updated_at?: string;
}

export interface ProductInput {
  name: string;
  price: number;
  description?: string;
  stock_quantity?: number;
  image_url?: string;
  currency?: string;
  category?: string;
}

export interface CategoryGroup {
  name: string;
  ids: string[];
}

export const categoryOf = (p: Product) => (typeof p.metadata?.category === 'string' ? p.metadata.category : '');

/** Categories the AI proposes for products without one. Saves nothing. */
export async function suggestCategories(userUuid: string): Promise<CategoryGroup[]> {
  try {
    const response = await api.post<{ data: CategoryGroup[] }>(`${API_BASE_URL}/products/${encodeURIComponent(userUuid)}/categories/suggest`);
    return response.data.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Failed to sort the products');
  }
}

/** Set the category of the listed products; an empty name removes it. Returns how many changed. */
export async function saveCategories(userUuid: string, categories: CategoryGroup[]): Promise<number> {
  try {
    const response = await api.put<{ data: { changed: number } }>(`${API_BASE_URL}/products/${encodeURIComponent(userUuid)}/categories`, { categories });
    return response.data.data.changed;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Failed to save the categories');
  }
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
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'completed' | 'cancelled';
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
    const response = await api.post<ChatMessageResponse>(
      `${API_BASE_URL}/chat/${userUuid}`,
      { message, to: recipientPhone }
    );
    return response.data;
  } catch (error: any) {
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

    const response = await api.post<UploadResponse>(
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
    const response = await api.get<DocumentListResponse>(
      `${API_BASE_URL}/documents/${userUuid}`
    );
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || 'Failed to get documents'
    );
  }
}

/**
 * Delete a knowledge-base document (the bot stops using it)
 */
export async function deleteDocument(userUuid: string, documentId: string): Promise<void> {
  try {
    await api.delete(`${API_BASE_URL}/documents/${encodeURIComponent(userUuid)}/${documentId}`);
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Failed to delete document');
  }
}

/**
 * Get products for user
 */
export async function getProducts(userUuid: string): Promise<ProductListResponse> {
  try {
    const response = await api.get<ProductListResponse>(
      `${API_BASE_URL}/products/${userUuid}`
    );
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || 'Failed to get products'
    );
  }
}

/**
 * Update one of the user's products
 */
export async function updateProduct(userUuid: string, productId: string, productData: Partial<ProductInput>): Promise<Product> {
  try {
    const response = await api.put<{ success: boolean; data: Product }>(
      `${API_BASE_URL}/products/${encodeURIComponent(userUuid)}/${productId}`,
      productData
    );
    return response.data.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Failed to update product');
  }
}

/**
 * Delete one of the user's products
 */
export async function deleteProduct(userUuid: string, productId: string): Promise<void> {
  try {
    await api.delete(`${API_BASE_URL}/products/${encodeURIComponent(userUuid)}/${productId}`);
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Failed to delete product');
  }
}

/**
 * Create a product for user
 */
export async function createProduct(
  userUuid: string,
  productData: ProductInput
): Promise<{ success: boolean; data: Product }> {
  try {
    const response = await api.post<{ success: boolean; data: Product }>(
      `${API_BASE_URL}/products/${userUuid}`,
      productData
    );
    return response.data;
  } catch (error: any) {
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
    const response = await api.get<OrderListResponse>(
      `${API_BASE_URL}/orders/${userUuid}`
    );
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || 'Failed to get orders'
    );
  }
}


// ---------------------------------------------------------------------------
// WhatsApp Cloud API number (Meta's official API)
// ---------------------------------------------------------------------------

export interface CloudAccount {
  id: string;
  provider: 'cloud_api';
  phone_number_id: string;
  waba_id: string | null;
  display_phone_number: string | null;
  verified_name: string | null;
  status: 'active' | 'disabled';
  created_at: string;
  updated_at: string;
}

export interface CloudSetupStatus {
  webhook_path: string;
  graph_version: string;
  verify_token_configured: boolean;
  app_secret_configured: boolean;
  encryption_configured: boolean;
}

export interface CloudAccountResponse {
  success: boolean;
  data: {
    connected: boolean;
    account: CloudAccount | null;
    setup: CloudSetupStatus;
  };
  message?: string;
}

/** Turn an API error into a readable message (uses `errors[]` when present). */
function apiErrorMessage(error: any, fallback: string): string {
  const data = error?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length) return data.errors.join('. ');
  return data?.message || fallback;
}

export async function getCloudAccount(userUuid: string): Promise<CloudAccountResponse> {
  try {
    const response = await api.get<CloudAccountResponse>(
      `${API_BASE_URL}/whatsapp/${encodeURIComponent(userUuid)}/cloud`
    );
    return response.data;
  } catch (error: any) {
    throw new Error(apiErrorMessage(error, 'Failed to load WhatsApp Cloud API settings'));
  }
}

export async function saveCloudAccount(
  userUuid: string,
  details: { phone_number_id: string; waba_id?: string; access_token: string }
): Promise<CloudAccountResponse> {
  try {
    const response = await api.put<CloudAccountResponse>(
      `${API_BASE_URL}/whatsapp/${encodeURIComponent(userUuid)}/cloud`,
      details
    );
    return response.data;
  } catch (error: any) {
    throw new Error(apiErrorMessage(error, 'Failed to connect WhatsApp number'));
  }
}

export async function deleteCloudAccount(userUuid: string): Promise<{ success: boolean; message: string }> {
  try {
    const response = await api.delete<{ success: boolean; message: string }>(
      `${API_BASE_URL}/whatsapp/${encodeURIComponent(userUuid)}/cloud`
    );
    return response.data;
  } catch (error: any) {
    throw new Error(apiErrorMessage(error, 'Failed to disconnect WhatsApp number'));
  }
}
