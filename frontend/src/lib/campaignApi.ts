/**
 * Contacts, WhatsApp templates and campaigns API.
 */
import { request } from './request'


export interface Contact {
  id: string
  phone: string
  name: string | null
  tags: string[]
  source: 'whatsapp' | 'import' | 'manual'
  opted_in: boolean
  opted_out_at: string | null
  opt_out_reason: string | null
  last_seen_at: string | null
  created_at: string
}

export type ContactFilter = 'all' | 'subscribed' | 'unsubscribed' | 'no_consent'

export interface ImportSummary {
  added: number
  updated: number
  invalid: number
  duplicates: number
  opted_out_kept: number
  invalid_examples: string[]
}

export interface WhatsAppTemplate {
  id: string
  name: string
  language: string
  category: string | null
  status: string | null
  body_text: string | null
  param_count: number
  synced_at: string
}

export interface CampaignStats {
  total: number
  pending: number
  sent: number
  delivered: number
  read: number
  failed: number
  skipped: number
  delivery_rate: number | null
  read_rate: number | null
  failure_rate: number | null
}

export interface Campaign {
  id: string
  name: string
  template_name: string
  template_language: string
  template_body: string | null
  body_params: string[]
  audience: { tags?: string[]; last_seen_days?: number }
  status: 'sending' | 'paused' | 'completed' | 'cancelled'
  status_reason: string | null
  recipient_count: number
  created_by: string | null
  started_at: string
  completed_at: string | null
  created_at: string
  stats: CampaignStats
  recent_failures?: { phone: string; name: string | null; error: string | null; failed_at: string | null }[]
}

export interface Audience {
  tags?: string[]
  last_seen_days?: number
}


const u = (userUuid: string) => encodeURIComponent(userUuid)

// Contacts
export function listContacts(userUuid: string, filter: ContactFilter, search: string) {
  const params = new URLSearchParams({ filter, search })
  return request<{ counts: Record<ContactFilter, number>; tags: string[]; total: number; data: Contact[] }>(`/contacts/${u(userUuid)}?${params}`)
}

export function importContacts(userUuid: string, file: File, consent: boolean, tags: string) {
  const form = new FormData()
  form.append('file', file)
  form.append('consent', String(consent))
  form.append('tags', tags)
  return request<{ data: ImportSummary }>(`/contacts/${u(userUuid)}/import`, { method: 'POST', body: form, repeatable: true })
}

export function setSubscription(userUuid: string, phone: string, subscribed: boolean) {
  return request<{ data: Contact }>(`/contacts/${u(userUuid)}/${encodeURIComponent(phone)}/subscription`, {
    method: 'POST',
    body: { subscribed },
    repeatable: true,
  })
}

// Templates
export function listTemplates(userUuid: string) {
  return request<{ data: WhatsAppTemplate[] }>(`/templates/${u(userUuid)}`)
}

export function syncTemplates(userUuid: string) {
  return request<{ data: WhatsAppTemplate[] }>(`/templates/${u(userUuid)}/sync`, { method: 'POST', timeout: 90_000, repeatable: true })
}

// Campaigns
export function listCampaigns(userUuid: string) {
  return request<{ data: Campaign[]; send_rate: number }>(`/campaigns/${u(userUuid)}`)
}

export function getCampaign(userUuid: string, id: string) {
  return request<{ data: Campaign }>(`/campaigns/${u(userUuid)}/${id}`)
}

export function previewAudience(userUuid: string, audience: Audience) {
  return request<{ data: { count: number } }>(`/campaigns/${u(userUuid)}/preview`, { method: 'POST', body: { audience }, repeatable: true })
}

export function createCampaign(
  userUuid: string,
  input: { name: string; template_name: string; template_language: string; body_params: string[]; audience: Audience }
) {
  return request<{ data: Campaign }>(`/campaigns/${u(userUuid)}`, { method: 'POST', body: input })
}

export function campaignAction(userUuid: string, id: string, action: 'pause' | 'resume' | 'cancel') {
  return request<{ data: Campaign }>(`/campaigns/${u(userUuid)}/${id}/${action}`, { method: 'POST', repeatable: true })
}
