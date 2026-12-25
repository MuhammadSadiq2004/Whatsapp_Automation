/**
 * Dashboard home page and menu badges.
 */
import { authFetch } from './auth'
import type { Subscription } from './billingApi'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export interface SetupStep {
  key: string
  label: string
  done: boolean
  href: string
}

export interface ActivityItem {
  type: 'order' | 'ticket' | 'campaign'
  title: string
  detail: string
  status: string
  at: string
  href: string
}

/** Meta's free messages on the shop's number, this month */
export interface MetaUsage { used: number; free: number }

export interface Overview {
  days: number
  whatsapp: { connected: boolean; via: 'cloud_api' | 'baileys' | null; number: string | null }
  /** null without the official WhatsApp connection */
  meta?: MetaUsage | null
  numbers: {
    customers: number
    incoming: number
    replies: number
    orders: number
    pending_orders: number
    payments_to_check?: number
    revenue: number
    currency: string | null
    open_tickets: number
    needs_human: number
    resolved_tickets: number
    contacts: number
    sending_campaigns: number
    products: number
  }
  setup: SetupStep[]
  activity: ActivityItem[]
}

async function get<T>(path: string): Promise<T> {
  const response = await authFetch(`${API_BASE_URL}${path}`)
  let body: any = null
  try {
    body = await response.json()
  } catch {
    // not JSON
  }
  if (!response.ok || !body?.success) throw new Error(body?.message || `Request failed (${response.status})`)
  return body.data as T
}

export function getOverview(userUuid: string) {
  return get<Overview>(`/overview/${encodeURIComponent(userUuid)}`)
}

export function getMetaUsage(userUuid: string) {
  return get<MetaUsage | null>(`/overview/${encodeURIComponent(userUuid)}/meta`)
}

export interface Badges {
  needs_human: number
  whatsapp?: Overview['whatsapp']
  /** null while billing isn't switched on */
  plan?: Subscription | null
  /** Only a number for Karoobaat admins */
  payments_to_approve?: number | null
}

export function getBadges(userUuid: string) {
  return get<Badges>(`/overview/${encodeURIComponent(userUuid)}/badges`)
}
