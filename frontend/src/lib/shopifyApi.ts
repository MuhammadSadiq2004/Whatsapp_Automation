/** The shop's Shopify connection: products come from there, orders go there. */
import { authFetch } from './auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export interface ShopifyStore {
  shop_domain: string
  shop_name: string | null
  status: 'active' | 'needs_reconnect'
  products: number
  syncing: boolean
  live_updates: boolean // false: changes are read every 15 minutes
  last_synced_at: string | null
  sync_error: string | null
}

export interface ShopifyStatus {
  configured: boolean
  redirect_url: string
  store: ShopifyStore | null
}

/** What an order says about Shopify. Empty for orders placed while no shop was connected. */
export interface ShopifyOrderFields {
  shopify_status?: 'waiting' | 'sent' | 'failed' | 'cancelling' | 'cancelled' | 'cancel_failed' | null
  shopify_order_name?: string | null
  shopify_error?: string | null
}

async function call<T>(userUuid: string, method: string, path = '', body?: unknown): Promise<T> {
  const response = await authFetch(`${API_BASE_URL}/shopify/${encodeURIComponent(userUuid)}${path}`, {
    method,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data?.success) throw new Error(data?.message || `Request failed (${response.status})`)
  return data.data
}

export const getShopify = (userUuid: string) => call<ShopifyStatus>(userUuid, 'GET')
/** Resolves to the page in Shopify where the owner approves the connection */
export const connectShopify = (userUuid: string, shop: string) => call<{ url: string }>(userUuid, 'POST', '/connect', { shop })
export const finishShopify = (userUuid: string, query: string) => call<ShopifyStatus>(userUuid, 'POST', '/finish', { query })
export const syncShopify = (userUuid: string) => call<ShopifyStatus>(userUuid, 'POST', '/sync')
export const disconnectShopify = (userUuid: string) => call<ShopifyStatus>(userUuid, 'DELETE')
export const retryShopifyOrder = (userUuid: string, orderId: string) =>
  call<ShopifyOrderFields & { id: string }>(userUuid, 'POST', `/orders/${orderId}/retry`)
