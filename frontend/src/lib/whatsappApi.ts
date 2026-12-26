/**
 * WhatsApp API Client
 * Handles all WhatsApp-related API calls to the backend
 * 
 * NOTE: This API uses user_uuid instead of chatbot_id.
 * The user_uuid should be obtained from authentication/session context.
 */

import axios from 'axios';
import { getToken, redirectToLogin } from './auth';
import { badAnswer, noAnswer } from './errors';
import { API_BASE_URL, request, requestData } from './request';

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
  return request(`/whatsapp/${encodeURIComponent(userUuid)}/qr-code`);
}

/**
 * Initialize WhatsApp client for a user
 */
export async function initializeWhatsApp(userUuid: string): Promise<InitializeResponse> {
  return request(`/whatsapp/${encodeURIComponent(userUuid)}/initialize`, { method: 'POST', body: {}, repeatable: true });
}

/**
 * Get WhatsApp session status
 */
export async function getSessionStatus(userUuid: string): Promise<SessionResponse> {
  return request(`/whatsapp/${encodeURIComponent(userUuid)}/status`);
}

/** Unlink the personal WhatsApp. removed_from_phone is false when WhatsApp couldn't be reached. */
export async function disconnectWhatsApp(userUuid: string): Promise<{ removed_from_phone: boolean }> {
  return requestData(`/whatsapp/${encodeURIComponent(userUuid)}`, { method: 'DELETE' });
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
  return requestData(`/products/${encodeURIComponent(userUuid)}/categories/suggest`, { method: 'POST', timeout: 120_000, repeatable: true });
}

/** Set the category of the listed products; an empty name removes it. Returns how many changed. */
export async function saveCategories(userUuid: string, categories: CategoryGroup[]): Promise<number> {
  return (await requestData<{ changed: number }>(`/products/${encodeURIComponent(userUuid)}/categories`, { method: 'PUT', body: { categories } })).changed;
}

export interface ProductListResponse {
  success: boolean;
  count: number;
  data: Product[];
}

/**
 * Upload file to knowledge base
 */
export async function uploadFile(
  userUuid: string,
  file: File,
  onProgress?: (progress: number) => void
): Promise<UploadResponse> {
  const form = new FormData();
  form.append('file', file);
  form.append('user_uuid', userUuid);
  try {
    // axios only here: fetch can't tell how much has been sent
    const response = await axios.post<UploadResponse>(`${API_BASE_URL}/upload`, form, {
      headers: { Authorization: `Bearer ${getToken()}` },
      timeout: 5 * 60_000, // reading a big file takes a while after it arrives
      onUploadProgress: ({ loaded, total }) => { if (total) onProgress?.(Math.round((loaded * 100) / total)); },
    });
    return response.data;
  } catch (error: any) {
    if (!error.response) throw noAnswer(error, false);
    if (error.response.status === 401) redirectToLogin(true);
    throw badAnswer(error.response.status, error.response.data);
  }
}

/**
 * Get documents for user
 */
export async function getDocuments(userUuid: string): Promise<DocumentListResponse> {
  return request(`/documents/${encodeURIComponent(userUuid)}`);
}

/**
 * Delete a knowledge-base document (the bot stops using it)
 */
export async function deleteDocument(userUuid: string, documentId: string): Promise<void> {
  await request(`/documents/${encodeURIComponent(userUuid)}/${documentId}`, { method: 'DELETE' });
}

/**
 * Get products for user
 */
export async function getProducts(userUuid: string): Promise<ProductListResponse> {
  return request(`/products/${encodeURIComponent(userUuid)}`);
}

/**
 * Update one of the user's products
 */
export async function updateProduct(userUuid: string, productId: string, productData: Partial<ProductInput>): Promise<Product> {
  return requestData(`/products/${encodeURIComponent(userUuid)}/${productId}`, { method: 'PUT', body: productData });
}

/**
 * Delete one of the user's products
 */
export async function deleteProduct(userUuid: string, productId: string): Promise<void> {
  await request(`/products/${encodeURIComponent(userUuid)}/${productId}`, { method: 'DELETE' });
}

/**
 * Create a product for user
 */
export async function createProduct(
  userUuid: string,
  productData: ProductInput
): Promise<{ success: boolean; data: Product }> {
  return request(`/products/${encodeURIComponent(userUuid)}`, { method: 'POST', body: productData });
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
  /** Connected, but something may keep messages from arriving */
  warning?: string | null;
}

export async function getCloudAccount(userUuid: string): Promise<CloudAccountResponse> {
  return request(`/whatsapp/${encodeURIComponent(userUuid)}/cloud`);
}

export async function saveCloudAccount(
  userUuid: string,
  details: { phone_number_id: string; waba_id?: string; access_token: string }
): Promise<CloudAccountResponse> {
  return request(`/whatsapp/${encodeURIComponent(userUuid)}/cloud`, { method: 'PUT', body: details });
}

export async function deleteCloudAccount(userUuid: string): Promise<{ success: boolean; message: string }> {
  return request(`/whatsapp/${encodeURIComponent(userUuid)}/cloud`, { method: 'DELETE' });
}
