/**
 * Plans, payments and promo codes. The part under "admin" only answers the
 * emails in the backend's ADMIN_EMAILS.
 */
import { authFetch } from './auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export interface Subscription {
  plan: 'trial' | 'starter' | 'growth' | 'professional' | 'enterprise'
  name: string
  /** ended: the time is over. limit: the messages are used up. */
  status: 'active' | 'ended' | 'limit'
  used: number
  limit: number
  period_end: string
  days_left: number
  ended_reason: 'number_used' | null
  running_out: boolean
}

export interface Plan { id: string; name: string; price: number; messages: number }

export interface BillingPayment {
  id: string
  plan: string
  message_limit: number
  currency: string
  price: number
  discount: number
  amount: number
  reference: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  note: string | null
  created_at: string
  decided_at: string | null
}

export type Billing =
  | { enabled: false }
  | { enabled: true; subscription: Subscription; currency: string; plans: Plan[]; payment_details: string; payments: BillingPayment[] }

export interface Quote { price: number; discount: number; amount: number; currency: string; code: string | null }

export interface AdminPayment extends BillingPayment {
  user_uuid: string
  plan_name: string
  code: string | null
  has_proof: boolean
  decided_by: string | null
}

export interface PromoCode {
  id: string
  code: string
  kind: 'percent' | 'amount'
  value: number
  plan: string | null
  max_uses: number | null
  uses_per_account: number
  expires_at: string | null
  active: boolean
  used: number
}

export type AdminBilling =
  | { enabled: false }
  | { enabled: true; pending: AdminPayment[]; recent: AdminPayment[]; codes: PromoCode[]; payment_details: string; plans: Plan[]; currency: string }

export interface AdminAccount { email: string; display_name: string; company: string | null; created_at: string; subscription: Subscription | null }

/** Tells the dashboard's menu and notice that the plan changed. */
export const PLAN_CHANGED = 'plan-changed'

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const form = body instanceof FormData
  const response = await authFetch(`${API_BASE_URL}${path}`, {
    method,
    headers: body && !form ? { 'Content-Type': 'application/json' } : {},
    body: form ? body : body ? JSON.stringify(body) : undefined,
  })
  const answer = await response.json().catch(() => null)
  if (!response.ok || !answer?.success) throw new Error(answer?.message || `Request failed (${response.status})`)
  if (method !== 'GET') window.dispatchEvent(new Event(PLAN_CHANGED))
  return answer.data as T
}

export const money = (amount: number, currency: string) => `${currency} ${amount.toLocaleString('en-US')}`
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

const base = (user: string) => `/billing/${encodeURIComponent(user)}`

export const getBilling = (user: string) => call<Billing>(base(user))
export const getQuote = (user: string, plan: string, code: string) => call<Quote>(`${base(user)}/quote`, 'POST', { plan, code })
export const cancelPayment = (user: string, id: string) => call<null>(`${base(user)}/payments/${id}`, 'DELETE')
export function submitPayment(user: string, input: { plan: string; code: string | null; amount: number; reference: string; proof: File | null }) {
  const form = new FormData()
  form.append('plan', input.plan)
  form.append('code', input.code || '')
  form.append('amount', String(input.amount))
  form.append('reference', input.reference)
  if (input.proof) form.append('proof', input.proof)
  return call<BillingPayment>(`${base(user)}/payments`, 'POST', form)
}

const admin = '/admin/billing'
export const getAdminBilling = () => call<AdminBilling>(admin)
export const getProofLink = (id: string) => call<{ url: string }>(`${admin}/payments/${id}/proof`)
export const approvePayment = (id: string) => call<null>(`${admin}/payments/${id}/approve`, 'POST')
export const rejectPayment = (id: string, note: string) => call<null>(`${admin}/payments/${id}/reject`, 'POST', { note })
export const createPromoCode = (input: Record<string, unknown>) => call<PromoCode>(`${admin}/codes`, 'POST', input)
export const setPromoCodeActive = (id: string, active: boolean) => call<null>(`${admin}/codes/${id}`, 'PATCH', { active })
export const savePaymentDetails = (payment_details: string) => call<{ payment_details: string }>(`${admin}/payment-details`, 'PUT', { payment_details })
export const searchAccounts = (search: string) => call<AdminAccount[]>(`${admin}/accounts?search=${encodeURIComponent(search)}`)
export const setAccountPlan = (email: string, input: { plan: string; messages: number; days: number }) =>
  call<Subscription>(`${admin}/accounts/${encodeURIComponent(email)}`, 'PUT', input)
