/**
 * Outgoing webhooks (events sent to a brand's own systems).
 */
import { request } from './request'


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


const base = (userUuid: string) => `/webhooks/${encodeURIComponent(userUuid)}`

export function listWebhooks(userUuid: string) {
  return request<{ data: WebhookEndpoint[]; events: string[]; retry_delays_ms: number[] }>(base(userUuid))
}

export function createWebhook(userUuid: string, input: { url: string; events: string[]; description?: string }) {
  return request<{ data: WebhookEndpoint }>(base(userUuid), { method: 'POST', body: input })
}

export function updateWebhook(userUuid: string, id: string, input: Partial<Pick<WebhookEndpoint, 'url' | 'events' | 'description' | 'active'>>) {
  return request<{ data: WebhookEndpoint }>(`${base(userUuid)}/${id}`, { method: 'PATCH', body: input })
}

export function deleteWebhook(userUuid: string, id: string) {
  return request<{ success: true }>(`${base(userUuid)}/${id}`, { method: 'DELETE' })
}

export function rotateWebhookSecret(userUuid: string, id: string) {
  return request<{ data: WebhookEndpoint }>(`${base(userUuid)}/${id}/rotate-secret`, { method: 'POST' })
}

export function testWebhook(userUuid: string, id: string) {
  return request<{ data: WebhookDelivery }>(`${base(userUuid)}/${id}/test`, { method: 'POST' })
}

export function listDeliveries(userUuid: string, id: string) {
  return request<{ data: WebhookDelivery[] }>(`${base(userUuid)}/${id}/deliveries`)
}

export function retryDelivery(userUuid: string, deliveryId: string) {
  return request<{ data: WebhookDelivery }>(`${base(userUuid)}/deliveries/${deliveryId}/retry`, { method: 'POST' })
}
