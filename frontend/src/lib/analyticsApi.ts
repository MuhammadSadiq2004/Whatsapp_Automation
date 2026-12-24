/**
 * Support analytics API.
 */
import { authFetch } from './auth'
import type { TicketCategory } from './inboxApi'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export interface SupportAnalytics {
  range: { from: string; to: string; days: number; tz_offset: number }
  tiles: {
    total_tickets: number
    complaints: number
    requests_for_person: number
    resolved: number
    resolved_by_bot: number
    resolved_by_agent: number
    still_open: number
    resolution_rate: number | null
    escalated: number
    escalation_rate: number | null
    waiting_for_person_now: number
    median_resolution_minutes: number | null
    median_first_response_minutes: number | null
  }
  queue: {
    ticket_id: string
    conversation_id: string
    contact_phone: string
    contact_name: string | null
    category: TicketCategory
    severity: 'low' | 'medium' | 'high'
    summary: string
    escalation_reason: string | null
    status: 'open' | 'in_progress'
    waiting_since: string
    wait_minutes: number
    replied: boolean
  }[]
  common_issues: {
    category: TicketCategory
    count: number
    share: number
    open: number
    needs_human: number
    top_summaries: { summary: string; count: number }[]
  }[]
  activity: {
    customer_messages: number
    conversations: number
    mood: { positive: number; neutral: number; negative: number; unknown: number }
  }
  trend: { date: string; opened: number; resolved: number }[]
  truncated: boolean
  generated_at: string
}

export async function getSupportAnalytics(userUuid: string, from: string, to: string): Promise<SupportAnalytics> {
  const params = new URLSearchParams({ from, to, tz_offset: String(new Date().getTimezoneOffset()) })
  const response = await authFetch(`${API_BASE_URL}/analytics/${encodeURIComponent(userUuid)}/support?${params}`)
  let data: any = null
  try {
    data = await response.json()
  } catch {
    // non-JSON error
  }
  if (!response.ok || !data?.success) throw new Error(data?.message || `Request failed (${response.status})`)
  return data.data
}
