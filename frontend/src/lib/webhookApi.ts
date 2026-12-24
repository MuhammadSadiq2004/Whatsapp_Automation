/**
 * Outgoing webhooks (events sent to a brand's own systems).
 */
import { authFetch } from './auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export interface WebhookEndpoint {
  id: string
  url: string
  description: string | null
  events: string[]
  active: boolean
  disabled_reason: string | null
  consecutive_failures: number
  last_success_at: string | null
  last_failure_at: string | null
  created_at: string
  secret?: string // only right after creating or rotating
}

export interface WebhookDelivery {
  id: string
  event_id: string
  event: string
  status: 'pending' | 'delivering' | 'succeeded' | 'failed'
  attempts: number
  next_attempt_at: string
  response_code: number | null
  response_body: string | null
  error: string | null
  duration_ms: number | null
  delivered_at: string | null
  created_at: string
  payload: unknown
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await authFetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(init.headers || {}) },
  })
  let data: any = null
  try {
    data = await response.json()
  } catch {
    // non-JSON error
  }
  if (!response.ok || !data?.success) throw new Error(data?.message || `Request failed (${response.status})`)
  return data as T
}

const base = (userUuid: string) => `/webhooks/${encodeURIComponent(userUuid)}`

export function listWebhooks(userUuid: string) {
  return call<{ data: WebhookEndpoint[]; events: string[]; retry_delays_ms: number[] }>(base(userUuid))
}

export function createWebhook(userUuid: string, input: { url: string; events: string[]; description?: string }) {
  return call<{ data: WebhookEndpoint }>(base(userUuid), { method: 'POST', body: JSON.stringify(input) })
}

export function updateWebhook(userUuid: string, id: string, input: Partial<Pick<WebhookEndpoint, 'url' | 'events' | 'description' | 'active'>>) {
  return call<{ data: WebhookEndpoint }>(`${base(userUuid)}/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

export function deleteWebhook(userUuid: string, id: string) {
  return call<{ success: true }>(`${base(userUuid)}/${id}`, { method: 'DELETE' })
}

export function rotateWebhookSecret(userUuid: string, id: string) {
  return call<{ data: WebhookEndpoint }>(`${base(userUuid)}/${id}/rotate-secret`, { method: 'POST' })
}

export function testWebhook(userUuid: string, id: string) {
  return call<{ data: WebhookDelivery }>(`${base(userUuid)}/${id}/test`, { method: 'POST' })
}

export function listDeliveries(userUuid: string, id: string) {
  return call<{ data: WebhookDelivery[] }>(`${base(userUuid)}/${id}/deliveries`)
}

export function retryDelivery(userUuid: string, deliveryId: string) {
  return call<{ data: WebhookDelivery }>(`${base(userUuid)}/deliveries/${deliveryId}/retry`, { method: 'POST' })
}
