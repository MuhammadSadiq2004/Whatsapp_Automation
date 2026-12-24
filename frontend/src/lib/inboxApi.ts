/**
 * Inbox API: customer conversations, complaint tickets and handoff to staff.
 */
import { authFetch } from './auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export type TicketCategory =
  | 'delivery' | 'product_quality' | 'wrong_item' | 'payment_refund' | 'pricing' | 'service' | 'human_request' | 'other'

export interface Ticket {
  id: string
  conversation_id: string
  contact_phone: string
  contact_name: string | null
  category: TicketCategory
  summary: string
  severity: 'low' | 'medium' | 'high'
  status: 'open' | 'in_progress' | 'resolved'
  needs_human: boolean
  escalation_reason: string | null
  escalated_at: string | null
  first_response_at: string | null
  resolved_at: string | null
  resolved_by: 'bot' | 'agent' | null
  resolution_note: string | null
  created_at: string
}

export interface InboxMessage {
  id: string
  direction: 'incoming' | 'outgoing'
  sender: string | null
  body: string
  message_type?: string
  intent: string | null
  sentiment: 'positive' | 'neutral' | 'negative' | null
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | null
  error: string | null
  provider: string | null
  created_at: string
}

export interface ConversationSummary {
  id: string
  contact_phone: string
  contact_name: string | null
  provider: 'cloud_api' | 'baileys' | null
  bot_paused: boolean
  paused_reason: string | null
  last_message_at: string
  last_inbound_at: string | null
  last_message: { body: string; direction: string; sender: string | null; created_at: string } | null
  ticket: Ticket | null
  needs_human: boolean
}

export interface Conversation {
  id: string
  contact_phone: string
  contact_name: string | null
  provider: 'cloud_api' | 'baileys' | null
  bot_paused: boolean
  paused_reason: string | null
  last_inbound_at: string | null
}

export type InboxFilter = 'needs_human' | 'complaints' | 'all'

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
  if (!response.ok || !data?.success) {
    throw new Error(data?.message || `Request failed (${response.status})`)
  }
  return data as T
}

const base = (userUuid: string) => `/inbox/${encodeURIComponent(userUuid)}`

export function listConversations(userUuid: string, filter: InboxFilter) {
  return call<{ success: true; counts: Record<InboxFilter, number>; data: ConversationSummary[] }>(
    `${base(userUuid)}?filter=${filter}`
  )
}

export function getConversation(userUuid: string, conversationId: string) {
  return call<{ success: true; data: { conversation: Conversation; messages: InboxMessage[]; tickets: Ticket[] } }>(
    `${base(userUuid)}/conversations/${conversationId}`
  )
}

export function sendReply(userUuid: string, conversationId: string, text: string) {
  return call<{ success: true }>(`${base(userUuid)}/conversations/${conversationId}/reply`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  })
}

export function setBotPaused(userUuid: string, conversationId: string, paused: boolean) {
  return call<{ success: true }>(`${base(userUuid)}/conversations/${conversationId}/bot`, {
    method: 'POST',
    body: JSON.stringify({ paused }),
  })
}

export function resolveTicket(userUuid: string, ticketId: string, note?: string) {
  return call<{ success: true; data: Ticket }>(`${base(userUuid)}/tickets/${ticketId}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ note: note || null }),
  })
}
